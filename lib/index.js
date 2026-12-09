/**
 * dsh-peerlink 的 Host 半边。
 *
 * 起两样东西：
 * 1. 跨机器的联机网桥（默认 0.0.0.0:9477）——对面 DSH 的「联机区」用它读会话、发提示词；
 * 2. 同源路由 `/api/dsh-peerlink.self` 与 `/api/dsh-peerlink.relay`——本机浏览器用它
 *    拿到自己的联机地址/令牌，并把请求转发给对面（浏览器不直接跨域，省掉 CORS 与混合内容问题）。
 *
 * @module dsh-peerlink
 */
import { networkInterfaces } from 'node:os'
import { API_PREFIX, WIRE_VERSION, startBridge } from './bridge.js'
import { createSessionPort } from './sessions.js'
import { loadState } from './state.js'

/** 插件名（与 package.json 的 name 一致）。 */
export const name = 'dsh-peerlink'
/** 插件自述版本。 */
const VERSION = '0.2.0'
/** 转发用同源路由。 */
const SELF_ROUTE = '/api/dsh-peerlink.self'
const RELAY_ROUTE = '/api/dsh-peerlink.relay'
const DIAGNOSE_ROUTE = '/api/dsh-peerlink.diagnose'

/**
 * 判断一条连接是不是本机回环。
 * @param address - `req.socket.remoteAddress`。
 * @returns 是回环时为 true。
 */
function isLoopback(address) {
  if (typeof address !== 'string') return false
  const normalized = address.toLowerCase()
  return normalized === '::1'
    || normalized === '127.0.0.1'
    || normalized.startsWith('127.')
    || normalized === '::ffff:127.0.0.1'
}

/**
 * 列出本机可用于联机的地址。
 * @returns `{ address, family, interface, scope }[]`。
 */
function localAddresses() {
  const out = []
  const interfaces = networkInterfaces()
  for (const [name, entries] of Object.entries(interfaces)) {
    for (const entry of entries ?? []) {
      if (entry.internal) continue
      if (entry.family !== 'IPv4' && entry.family !== 4) continue
      const lowered = name.toLowerCase()
      const scope = lowered.includes('zerotier')
        ? 'zerotier'
        : (lowered.includes('tailscale') ? 'tailscale' : (lowered.startsWith('wl') || lowered.includes('wi-fi') ? 'wifi' : 'lan'))
      out.push({ address: entry.address, family: 'IPv4', interface: name, scope })
    }
  }
  out.sort((a, b) => {
    const rank = { zerotier: 0, tailscale: 1, lan: 2, wifi: 3 }
    return (rank[a.scope] ?? 9) - (rank[b.scope] ?? 9)
  })
  return out
}

/**
 * 写一个 JSON 响应。
 * @param res - node 响应。
 * @param status - 状态码。
 * @param payload - 响应体。
 */
function sendJson(res, status, payload) {
  const body = Buffer.from(`${JSON.stringify(payload)}\n`, 'utf8')
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': String(body.length),
    'cache-control': 'no-store',
  })
  res.end(body)
}

/**
 * 读 JSON 请求体。
 * @param req - node 请求。
 * @returns 解析结果，空体为 undefined。
 */
async function readJson(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > 512 * 1024) throw new Error('请求体过大')
    chunks.push(chunk)
  }
  if (chunks.length === 0) return undefined
  const text = Buffer.concat(chunks).toString('utf8').trim()
  if (text.length === 0) return undefined
  return JSON.parse(text)
}

/**
 * 安装 Host 插件。
 * @param ctx - Host Cordis 上下文。
 * @param config - 插件 config。
 */
export function apply(ctx, config = {}) {
  const log = (message) => {
    try {
      // 走 Host 普通 stdout；DSH 日志面板会带上插件输出的原文。
      console.log(message)
    } catch {
      // ignore
    }
  }

  const state = loadState(config)
  const port = createSessionPort(ctx, { log })

  /**
   * 对面「嵌入完整界面」用的地址：本机 Web GUI 的已鉴权 URL。
   * 只有本机 Web 监听不在回环上时，别的机器才访问得到。
   * @returns `{ url, origin, reachable, reason }`。
   */
  const uiView = () => {
    const webServer = ctx.get('webServer')
    const connection = ctx.get('connection')
    if (webServer === undefined || webServer === null || typeof webServer.getOrigin !== 'function') {
      return { reachable: false, url: null, reason: 'no-webserver' }
    }
    if (connection === undefined || connection === null || typeof connection.authenticatedUrl !== 'function') {
      return { reachable: false, url: null, reason: 'no-connection' }
    }
    const origin = webServer.getOrigin()
    const url = connection.authenticatedUrl(origin)
    const loopback = /^https?:\/\/(127\.\d|localhost|\[::1\])/i.test(origin)
    return {
      origin,
      url,
      reachable: !loopback,
      reason: loopback ? 'loopback-only' : null,
    }
  }

  /** @type {{ port: number, listening: boolean, close: () => Promise<void> } | null} */
  let bridge = null
  let bridgeError = null

  ctx.effect(() => {
    if (state.enabled) {
      try {
        bridge = startBridge({ state, port, ui: uiView, log })
        log(`[peerlink] 联机网桥已启动于 ${state.host}:${state.port}（节点 ${state.displayName}）`)
      } catch (error) {
        bridgeError = error
        log(`[peerlink] 联机网桥启动失败: ${error?.message ?? error}`)
      }
    } else {
      log('[peerlink] 联机网桥已按配置关闭')
    }

    return () => {
      port.dispose()
      const current = bridge
      bridge = null
      if (current !== null) void current.close()
    }
  }, 'peerlink: bridge')

  const webServer = ctx.get('webServer')
  if (webServer === undefined || webServer === null) {
    log('[peerlink] 没有 webServer，本机浏览器路由未注册（Headless 模式下只提供网桥）')
    return
  }

  ctx.effect(() => {
    const disposers = []

    disposers.push(webServer.register({
      kind: 'exact',
      path: SELF_ROUTE,
      handler: (req, res) => {
        if (!isLoopback(req.socket?.remoteAddress)) {
          sendJson(res, 403, { ok: false, error: { code: 'loopback-only', message: '本机联机信息只在 127.0.0.1 打开的页面提供' } })
          return
        }
        const listenPort = bridge !== null ? bridge.port : state.port
        sendJson(res, 200, {
          ok: true,
          wire: WIRE_VERSION,
          version: VERSION,
          peer: {
            id: state.peerId,
            name: state.displayName,
            machine: state.machine,
            host: state.host,
            port: listenPort,
          },
          bridge: {
            enabled: state.enabled,
            listening: bridge !== null && bridge.listening === true,
            error: bridgeError === null ? null : String(bridgeError?.message ?? bridgeError),
            prefix: API_PREFIX,
          },
          addresses: localAddresses(),
          token: state.token,
          tokenSource: state.tokenSource,
        })
      },
    }))

    disposers.push(webServer.register({
      kind: 'exact',
      path: RELAY_ROUTE,
      handler: async (req, res) => {
        if (req.method !== 'POST') {
          sendJson(res, 405, { ok: false, error: { code: 'method-not-allowed', message: '只用 POST' } })
          return
        }
        let body
        try {
          body = await readJson(req)
        } catch (error) {
          sendJson(res, 400, { ok: false, error: { code: 'bad-json', message: String(error?.message ?? error) } })
          return
        }
        const target = typeof body?.url === 'string' ? body.url.replace(/\/+$/, '') : ''
        const path = typeof body?.path === 'string' ? body.path : ''
        const token = typeof body?.token === 'string' ? body.token : ''
        const method = body?.method === 'POST' ? 'POST' : 'GET'

        if (!/^https?:\/\//i.test(target)) {
          sendJson(res, 400, { ok: false, error: { code: 'bad-target', message: '目标地址必须是 http(s)://' } })
          return
        }
        if (!path.startsWith(API_PREFIX)) {
          sendJson(res, 400, { ok: false, error: { code: 'bad-path', message: `路径必须以 ${API_PREFIX} 开头` } })
          return
        }

        try {
          const response = await fetch(`${target}${path}`, {
            method,
            headers: {
              'x-peerlink-token': token,
              ...(method === 'POST' ? { 'content-type': 'application/json' } : {}),
            },
            body: method === 'POST' ? JSON.stringify(body?.body ?? {}) : undefined,
            signal: AbortSignal.timeout(30000),
          })
          const text = await response.text()
          let payload
          try {
            payload = JSON.parse(text)
          } catch {
            payload = { ok: false, error: { code: 'bad-peer-response', message: text.slice(0, 400) } }
          }
          sendJson(res, 200, { ok: true, status: response.status, payload })
        } catch (error) {
          sendJson(res, 200, {
            ok: false,
            error: { code: 'relay-failed', message: String(error?.message ?? error) },
          })
        }
      },
    }))

    disposers.push(webServer.register({
      kind: 'exact',
      path: DIAGNOSE_ROUTE,
      handler: async (req, res) => {
        if (!isLoopback(req.socket?.remoteAddress)) {
          sendJson(res, 403, { ok: false, error: { code: 'loopback-only', message: '诊断路由只接受本机访问' } })
          return
        }
        const report = { ok: true, version: VERSION, bridge: null, sessions: null, tail: null }
        report.bridge = {
          enabled: state.enabled,
          listening: bridge !== null && bridge.listening === true,
          port: bridge !== null ? bridge.port : state.port,
        }
        try {
          const listed = await port.sessions()
          report.sessions = { count: listed.sessions.length, first: listed.sessions[0] ?? null }
          const first = listed.sessions[0]
          if (first !== undefined) {
            const tail = await port.tail(first.id, 0)
            report.tail = { sessionId: first.id, items: tail.items.length, lastSeq: tail.lastSeq, running: tail.running }
          }
        } catch (error) {
          report.ok = false
          report.error = { code: error?.code ?? 'diagnose-failed', message: String(error?.message ?? error) }
        }
        sendJson(res, 200, report)
      },
    }))

    return () => {
      for (const dispose of disposers.reverse()) {
        try {
          dispose()
        } catch {
          // ignore
        }
      }
    }
  }, 'peerlink: routes')
}
