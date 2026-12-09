/**
 * 联机网桥：一个只服务 dsh-peerlink 协议的最小 HTTP 服务。
 *
 * 设计约束：
 * - 不依赖任何 DSH 包，只依赖 node 内置模块，便于单独跑单元测试；
 * - 除必须的读操作外不缓存会话内容，会话状态永远从 Host 实时读；
 * - 令牌比较用定长时间比较，且 CORS 只放行本协议需要的头。
 *
 * @module dsh-peerlink/lib/bridge
 */
import { createServer } from 'node:http'
import { timingSafeEqual } from 'node:crypto'

/** 协议前缀；两端共用同一个常量。 */
export const API_PREFIX = '/peerlink/v1'
/** 协议版本，方便以后做兼容判断。 */
export const WIRE_VERSION = 1
/** 单个请求体的上限。 */
const BODY_LIMIT = 256 * 1024

/**
 * 定长时间比较两个令牌。
 * @param given - 请求带来的令牌。
 * @param expected - 本机期望的令牌。
 * @returns 相等时为 true。
 */
function sameToken(given, expected) {
  if (typeof given !== 'string' || typeof expected !== 'string') return false
  const a = Buffer.from(given, 'utf8')
  const b = Buffer.from(expected, 'utf8')
  if (a.length !== b.length || a.length === 0) return false
  return timingSafeEqual(a, b)
}

/**
 * 从请求里取令牌：优先 `x-peerlink-token`，其次 `Authorization: Bearer`。
 * @param headers - 请求头。
 * @returns 令牌字符串，缺失时为 undefined。
 */
function tokenOf(headers) {
  const direct = headers['x-peerlink-token']
  if (typeof direct === 'string' && direct.length > 0) return direct
  const authorization = headers.authorization
  if (typeof authorization === 'string' && authorization.toLowerCase().startsWith('bearer ')) {
    return authorization.slice(7).trim()
  }
  return undefined
}

/**
 * 写一个 JSON 响应。
 * @param res - node 响应对象。
 * @param status - HTTP 状态码。
 * @param payload - 响应体。
 */
function sendJson(res, status, payload) {
  const body = Buffer.from(`${JSON.stringify(payload)}\n`, 'utf8')
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': String(body.length),
    'cache-control': 'no-store',
    'access-control-allow-origin': '*',
    'access-control-allow-headers': 'content-type, x-peerlink-token, authorization',
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'access-control-max-age': '600',
  })
  res.end(body)
}

/**
 * 读取并解析 JSON 请求体。
 * @param req - node 请求对象。
 * @returns 解析后的值，空体时为 undefined。
 */
async function readJsonBody(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > BODY_LIMIT) {
      throw Object.assign(new Error('请求体过大'), { status: 413, code: 'body-too-large' })
    }
    chunks.push(chunk)
  }
  if (chunks.length === 0) return undefined
  const text = Buffer.concat(chunks).toString('utf8').trim()
  if (text.length === 0) return undefined
  try {
    return JSON.parse(text)
  } catch {
    throw Object.assign(new Error('请求体不是合法 JSON'), { status: 400, code: 'bad-json' })
  }
}

/**
 * 启动联机网桥。
 *
 * @param options - `state`（loadState 结果）、`port`（会话端口）、`log`。
 * @returns `{ close, address, url }`。
 */
export function startBridge(options) {
  const { state, port, ui, log = () => {} } = options

  /**
   * 分发一次请求。
   * @param req - node 请求。
   * @param res - node 响应。
   */
  async function handle(req, res) {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'access-control-allow-origin': '*',
        'access-control-allow-headers': 'content-type, x-peerlink-token, authorization',
        'access-control-allow-methods': 'GET, POST, OPTIONS',
        'access-control-max-age': '600',
      })
      res.end()
      return
    }

    const url = new URL(req.url ?? '/', 'http://peerlink.local')
    const pathname = url.pathname
    if (!pathname.startsWith(API_PREFIX)) {
      sendJson(res, 404, { ok: false, error: { code: 'not-found', message: '未知路径' } })
      return
    }

    if (!sameToken(tokenOf(req.headers), state.token)) {
      sendJson(res, 401, { ok: false, error: { code: 'bad-token', message: '联机令牌不匹配' } })
      return
    }

    const rest = pathname.slice(API_PREFIX.length) || '/'

    try {
      if (req.method === 'GET' && rest === '/hello') {
        sendJson(res, 200, {
          ok: true,
          wire: WIRE_VERSION,
          peer: {
            id: state.peerId,
            name: state.displayName,
            machine: state.machine,
            port: state.port,
          },
          node: process.version,
          time: Date.now(),
        })
        return
      }

      if (req.method === 'GET' && rest === '/sessions') {
        const { sessions, workspaces, archived } = await port.sessions()
        sendJson(res, 200, {
          ok: true,
          wire: WIRE_VERSION,
          peer: { id: state.peerId, name: state.displayName, machine: state.machine },
          sessions,
          workspaces,
          archived,
          time: Date.now(),
        })
        return
      }

      const transcript = /^\/sessions\/([^/]+)\/transcript$/.exec(rest)
      if (req.method === 'GET' && transcript !== null) {
        const sessionId = decodeURIComponent(transcript[1])
        const since = Number(url.searchParams.get('since') ?? '0')
        const tail = await port.tail(sessionId, Number.isFinite(since) ? since : 0)
        sendJson(res, 200, { ok: true, sessionId, ...tail, time: Date.now() })
        return
      }

      const prompt = /^\/sessions\/([^/]+)\/prompt$/.exec(rest)
      if (req.method === 'POST' && prompt !== null) {
        const sessionId = decodeURIComponent(prompt[1])
        const body = await readJsonBody(req)
        const text = typeof body?.text === 'string' ? body.text : ''
        if (text.trim().length === 0) {
          sendJson(res, 400, { ok: false, error: { code: 'empty-prompt', message: '提示词为空' } })
          return
        }
        const receipt = await port.prompt(sessionId, text)
        sendJson(res, 200, { ok: true, sessionId, ...receipt })
        return
      }

      const cancel = /^\/sessions\/([^/]+)\/cancel$/.exec(rest)
      if (req.method === 'POST' && cancel !== null) {
        const sessionId = decodeURIComponent(cancel[1])
        const result = await port.cancel(sessionId)
        sendJson(res, 200, { ok: true, sessionId, ...result })
        return
      }

      if (req.method === 'GET' && rest === '/ui') {
        let view = { reachable: false, url: null, reason: 'ui-unavailable' }
        if (typeof ui === 'function') {
          try {
            view = await ui()
          } catch (error) {
            view = { reachable: false, url: null, reason: String(error?.message ?? error) }
          }
        }
        sendJson(res, 200, { ok: true, ...view })
        return
      }

      sendJson(res, 404, { ok: false, error: { code: 'not-found', message: `未知端点 ${req.method} ${rest}` } })
    } catch (error) {
      const code = typeof error?.code === 'string' ? error.code : 'peer-failed'
      const mapped = {
        'session/not-found': 404,
        'session/writer-held': 409,
        'session/agent-busy': 409,
        'session/invalid-time-zone': 400,
        'gateway/bad-request': 400,
        'no-session-controller': 503,
      }[code]
      const status = Number(error?.status) || mapped || 500
      log(`[peerlink] ${req.method} ${rest} 失败: ${code} ${error?.message ?? error}`)
      sendJson(res, status, { ok: false, error: { code, message: String(error?.message ?? error) } })
    }
  }

  const server = createServer((req, res) => {
    handle(req, res).catch((error) => {
      try {
        sendJson(res, 500, { ok: false, error: { code: 'internal', message: String(error?.message ?? error) } })
      } catch {
        // 响应头已经发出：直接断开。
        res.destroy()
      }
    })
  })

  server.on('clientError', (error, socket) => {
    log(`[peerlink] 客户端错误: ${error?.message ?? error}`)
    try {
      socket.destroy()
    } catch {
      // ignore
    }
  })

  const listenHost = state.host
  server.listen(state.port, listenHost)

  return {
    /** 正在监听的端口（`port: 0` 时由系统分配）。 */
    get port() {
      const address = server.address()
      return address !== null && typeof address === 'object' ? address.port : state.port
    },
    /** 监听状态摘要。 */
    get listening() {
      return server.listening
    },
    /**
     * 关闭监听并断开所有连接。
     * @returns 关闭完成的 Promise。
     */
    close() {
      return new Promise((resolve) => {
        if (!server.listening) {
          resolve()
          return
        }
        try {
          server.closeAllConnections?.()
        } catch {
          // ignore
        }
        server.close(() => resolve())
      })
    },
    /** 便于诊断的地址描述。 */
    describe() {
      return `${listenHost}:${this.port}`
    },
  }
}
