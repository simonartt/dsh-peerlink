/**
 * 联机插件的自测：不需要 DSH 进程，用假 ctx 直接把 Host 半边跑起来。
 *
 *   node scripts/test-bridge.mjs
 *
 * 覆盖：令牌鉴权、会话列表归一化、增量 transcript、prompt/cancel 转发、
 * 同源 relay 回环、self 路由的回环限制、释放后的清理。
 */
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as plugin from '../lib/index.js'

const PORT = 19477
const sessions = [
  {
    sessionId: 'sess-alpha',
    updatedAt: 1_700_000_200_000,
    running: false,
    blank: false,
    agentAvailable: true,
    cwd: 'C:\\work\\alpha',
    projections: { kind: 'sequenced', asOfSeq: 9, values: { title: '把构建脚本修好' } },
  },
  {
    sessionId: 'sess-beta',
    updatedAt: 1_700_000_100_000,
    running: true,
    blank: false,
    agentAvailable: true,
    cwd: 'C:\\work\\beta',
    projections: { kind: 'cached', asOfSeq: 3, values: {} },
  },
  {
    sessionId: 'sess-blank',
    updatedAt: 1_700_000_300_000,
    running: false,
    blank: true,
    agentAvailable: false,
  },
  {
    sessionId: 'sess-child',
    updatedAt: 1_700_000_400_000,
    running: false,
    blank: false,
    agentAvailable: true,
    origin: 'subagent',
    parentSessionId: 'sess-alpha',
  },
  {
    sessionId: 'sess-archived',
    updatedAt: 1_700_000_500_000,
    running: false,
    blank: false,
    agentAvailable: false,
    cwd: 'C:\\work\\alpha',
  },
]

const workspaces = [
  { id: 'ws-alpha', title: 'alpha 项目', path: 'C:\\work\\alpha', sessionIds: ['sess-archived', 'sess-alpha'] },
  { id: 'ws-beta', title: 'beta 项目', path: 'C:\\work\\beta', sessionIds: ['sess-beta'] },
]

const alphaEvents = [
  { type: 'turn/start', seq: 1, time: 1, data: { turn: 1 } },
  { type: 'user/message', seq: 2, time: 2, data: { role: 'user', id: 'm1', content: [{ type: 'text', text: '修一下构建脚本' }], source: { kind: 'user', rpcId: 'r1' } } },
  { type: 'tool/call', seq: 3, time: 3, data: { turn: 1, step: 1, callId: 'c1', name: 'bash', arguments: '{"command":"pnpm build"}' } },
  { type: 'tool/result', seq: 4, time: 4, data: { turn: 1, step: 1, message: { role: 'tool', toolCallId: 'c1', content: [{ type: 'text', text: 'build ok' }] } } },
  { type: 'assistant/message', seq: 5, time: 5, data: { turn: 1, step: 1, message: { role: 'assistant', content: [{ type: 'text', text: '已经修好了。' }] }, stream: [] } },
  { type: 'session/title', seq: 6, time: 6, data: { title: '把构建脚本修好', messageSeqs: [2], source: { kind: 'fallback' } } },
  { type: 'agent/inbox/spliced', seq: 7, time: 7, data: {} },
  { type: 'turn/end', seq: 8, time: 8, data: { turn: 1, reason: { kind: 'completed' } } },
]

const calls = { prompt: [], cancel: [], projections: [] }

const controller = {
  async list() {
    return { items: sessions }
  },
  async projections(request) {
    calls.projections.push(request.sessionId)
    if (request.sessionId === 'sess-beta') {
      return { kind: 'sequenced', asOfSeq: 3, values: { title: '旧会话：日志排查' } }
    }
    return { kind: 'sequenced', asOfSeq: 9, values: { title: null } }
  },
  async events(request, signal) {
    if (signal?.aborted) throw new Error('aborted')
    return {
      records: alphaEvents.map(event => ({ type: 'event', event })),
      cursor: 8,
      hasMore: true,
    }
  },
  async state(request) {
    return { cursor: 8, active: true, running: request.sessionId === 'sess-beta', queue: [], pendingInput: [] }
  },
  async prompt(request) {
    calls.prompt.push(request)
    return { accepted: true }
  },
  async cancel(request) {
    calls.cancel.push(request)
    return { accepted: true }
  },
}

const routes = new Map()
const cleanups = []

const ctx = {
  get(name) {
    if (name === 'sessionController') return controller
    if (name === 'workspaceRegistry') {
      return {
        list: () => workspaces,
        get archivedSessionIds() {
          return ['sess-archived']
        },
      }
    }
    if (name === 'webServer') {
      return {
        getOrigin: () => 'http://127.0.0.1:9256',
        register(spec) {
          const key = `${spec.kind}:${spec.path}`
          if (routes.has(key)) throw new Error(`duplicate route ${key}`)
          routes.set(key, spec.handler)
          return () => routes.delete(key)
        },
      }
    }
    if (name === 'connection') {
      return { authenticatedUrl: (base) => `${base}/?token=TEST` }
    }
    return undefined
  },
  effect(fn) {
    const disposer = fn()
    cleanups.push(disposer)
    return disposer
  },
}

function makeReq(pathname, method = 'GET', body = null, remoteAddress = '127.0.0.1') {
  const chunks = body === null ? [] : [Buffer.from(JSON.stringify(body))]
  return {
    method,
    url: pathname,
    headers: { host: '127.0.0.1:9256', origin: 'http://127.0.0.1:9256' },
    socket: { remoteAddress },
    async *[Symbol.asyncIterator]() {
      for (const chunk of chunks) yield chunk
    },
  }
}

function makeRes() {
  const out = { status: 0, headers: null, body: '' }
  return {
    out,
    writeHead(status, headers) {
      out.status = status
      out.headers = headers
    },
    end(body) {
      out.body = body === undefined ? '' : String(body)
    },
    destroy() {},
  }
}

async function callRoute(path, method, body, remoteAddress) {
  const handler = routes.get(`exact:${path}`)
  if (handler === undefined) throw new Error(`route missing: ${path}`)
  const res = makeRes()
  await handler(makeReq(path, method, body, remoteAddress), res)
  let json = null
  try {
    json = JSON.parse(res.out.body)
  } catch {
    json = res.out.body
  }
  return { status: res.out.status, json }
}

let failures = 0
function check(label, condition, detail) {
  if (condition) {
    console.log(`  ok   ${label}`)
  } else {
    failures += 1
    console.log(`  FAIL ${label}${detail === undefined ? '' : ` → ${JSON.stringify(detail)}`}`)
  }
}

const stateFile = join(mkdtempSync(join(tmpdir(), 'dsh-peerlink-')), 'state.json')
plugin.apply(ctx, {
  enabled: true,
  host: '127.0.0.1',
  port: PORT,
  displayName: '测试机',
  stateFile,
})

await new Promise(resolve => setTimeout(resolve, 150))

console.log('== 本机信息 ==')
const self = await callRoute('/api/dsh-peerlink.self', 'GET')
check('self 返回 200', self.status === 200, self.status)
check('self 带令牌', typeof self.json?.token === 'string' && self.json.token.length === 64, self.json?.token?.length)
check('self 报告网桥在监听', self.json?.bridge?.listening === true, self.json?.bridge)
check('self 名称来自 config', self.json?.peer?.name === '测试机', self.json?.peer)
const token = self.json.token

const selfBlocked = await callRoute('/api/dsh-peerlink.self', 'GET', null, '10.1.2.3')
check('非回环请求被拒', selfBlocked.status === 403, selfBlocked.status)

console.log('== 网桥鉴权 ==')
const base = `http://127.0.0.1:${PORT}/peerlink/v1`
const noToken = await fetch(`${base}/hello`)
check('缺令牌 401', noToken.status === 401, noToken.status)
const badToken = await fetch(`${base}/hello`, { headers: { 'x-peerlink-token': 'nope' } })
check('错令牌 401', badToken.status === 401, badToken.status)
const hello = await fetch(`${base}/hello`, { headers: { 'x-peerlink-token': token } })
const helloJson = await hello.json()
check('正确令牌 200', hello.status === 200 && helloJson.ok === true, hello.status)
check('hello 带节点名', helloJson.peer?.name === '测试机', helloJson.peer)

console.log('== 会话列表 ==')
const listResponse = await fetch(`${base}/sessions`, { headers: { 'x-peerlink-token': token } })
const listJson = await listResponse.json()
const ids = (listJson.sessions || []).map(row => row.id)
check('过滤草稿会话', !ids.includes('sess-blank'), ids)
check('过滤 subagent 子会话', !ids.includes('sess-child'), ids)
check('过滤归档会话', !ids.includes('sess-archived'), ids)
check('按更新时间倒序', ids[0] === 'sess-alpha', ids)
check('带回工作区分组', Array.isArray(listJson.workspaces) && listJson.workspaces.length === 2, listJson.workspaces)
check('工作区保留手动顺序（含归档 id，由前端按可见集合过滤）', listJson.workspaces?.[0]?.sessionIds?.[1] === 'sess-alpha', listJson.workspaces?.[0])
check('带回归档集合', Array.isArray(listJson.archived) && listJson.archived[0] === 'sess-archived', listJson.archived)
const alpha = (listJson.sessions || []).find(row => row.id === 'sess-alpha')
const beta = (listJson.sessions || []).find(row => row.id === 'sess-beta')
check('列表行标题来自投影提示', alpha?.title === '把构建脚本修好', alpha?.title)
check('缺标题时回退到 projections()', beta?.title === '旧会话：日志排查', beta?.title)
check('只对缺标题的行调 projections()', calls.projections.length === 1 && calls.projections[0] === 'sess-beta', calls.projections)

console.log('== transcript ==')
const transcriptResponse = await fetch(`${base}/sessions/sess-alpha/transcript?since=0`, {
  headers: { 'x-peerlink-token': token },
})
const transcript = await transcriptResponse.json()
const kinds = (transcript.items || []).map(item => item.kind)
check('返回条目', transcript.ok === true && kinds.length > 0, transcript)
check('包含用户消息', kinds.includes('user'), kinds)
check('包含助手文本', kinds.includes('assistant'), kinds)
check('包含工具调用与结果', kinds.includes('tool-call') && kinds.includes('tool-result'), kinds)
check('忽略未知事件与 turn/start', transcript.items.length === 5, transcript.items.map(item => item.kind))
check('lastSeq 推进到末事件', transcript.lastSeq === 8, transcript.lastSeq)
check('首屏标记被截断', transcript.truncated === true, transcript.truncated)

const incrementalResponse = await fetch(`${base}/sessions/sess-alpha/transcript?since=5`, {
  headers: { 'x-peerlink-token': token },
})
const incremental = await incrementalResponse.json()
check('增量只给新条目', incremental.items.every(item => item.seq > 5), incremental.items.map(item => item.seq))
check('增量含标题事件', incremental.items.some(item => item.kind === 'title'), incremental.items)

console.log('== prompt / cancel ==')
const promptResponse = await fetch(`${base}/sessions/sess-alpha/prompt`, {
  method: 'POST',
  headers: { 'x-peerlink-token': token, 'content-type': 'application/json' },
  body: JSON.stringify({ text: '再跑一次测试 · 中文也要完整' }),
})
const promptJson = await promptResponse.json()
check('prompt 被接受', promptResponse.status === 200 && promptJson.ok === true, promptJson)
check('prompt 转发成 queue 模式文本', calls.prompt.length === 1
  && calls.prompt[0].mode === 'queue'
  && calls.prompt[0].content[0].text === '再跑一次测试 · 中文也要完整'
  && calls.prompt[0].sessionId === 'sess-alpha', calls.prompt[0])
check('prompt 带 requestId', typeof calls.prompt[0]?.requestId === 'string' && calls.prompt[0].requestId.startsWith('peerlink-'), calls.prompt[0]?.requestId)

const emptyPrompt = await fetch(`${base}/sessions/sess-alpha/prompt`, {
  method: 'POST',
  headers: { 'x-peerlink-token': token, 'content-type': 'application/json' },
  body: JSON.stringify({ text: '   ' }),
})
check('空提示词 400', emptyPrompt.status === 400, emptyPrompt.status)

const cancelResponse = await fetch(`${base}/sessions/sess-alpha/cancel`, {
  method: 'POST',
  headers: { 'x-peerlink-token': token, 'content-type': 'application/json' },
  body: '{}',
})
check('cancel 被接受', cancelResponse.status === 200 && calls.cancel[0]?.sessionId === 'sess-alpha', calls.cancel)

const unknown = await fetch(`${base}/nope`, { headers: { 'x-peerlink-token': token } })
check('未知端点 404', unknown.status === 404, unknown.status)

console.log('== 同源 relay ==')
const relay = await callRoute('/api/dsh-peerlink.relay', 'POST', {
  url: base.replace('/peerlink/v1', ''),
  token,
  path: '/peerlink/v1/sessions',
  method: 'GET',
})
check('relay 转发成功', relay.status === 200 && relay.json?.ok === true, relay.json)
check('relay 带回会话列表', Array.isArray(relay.json?.payload?.sessions), relay.json?.payload?.sessions?.length)

const relayBadTarget = await callRoute('/api/dsh-peerlink.relay', 'POST', {
  url: 'file:///etc/passwd',
  token,
  path: '/peerlink/v1/sessions',
})
check('relay 拒绝非 http 目标', relayBadTarget.status === 400, relayBadTarget.status)

const relayBadPath = await callRoute('/api/dsh-peerlink.relay', 'POST', {
  url: base.replace('/peerlink/v1', ''),
  token,
  path: '/api/session.list',
})
check('relay 拒绝协议外路径', relayBadPath.status === 400, relayBadPath.status)

const relayDeadPeer = await callRoute('/api/dsh-peerlink.relay', 'POST', {
  url: 'http://127.0.0.1:1',
  token,
  path: '/peerlink/v1/sessions',
})
check('relay 对不可达目标返回错误', relayDeadPeer.status === 200 && relayDeadPeer.json?.ok === false, relayDeadPeer.json)

console.log('== 嵌入界面地址 ==')
const ui = await fetch(`${base}/ui`, { headers: { 'x-peerlink-token': token } })
const uiJson = await ui.json()
check('ui 端点可达', ui.status === 200 && uiJson.ok === true, uiJson)
check('回环监听时标记不可达', uiJson.reachable === false && uiJson.reason === 'loopback-only', uiJson)
check('带鉴权 URL', typeof uiJson.url === 'string' && uiJson.url.includes('token=TEST'), uiJson.url)

console.log('== 诊断 ==')
const diagnose = await callRoute('/api/dsh-peerlink.diagnose', 'GET')
check('诊断报告成功', diagnose.status === 200 && diagnose.json?.ok === true, diagnose.json)
check('诊断读到会话', diagnose.json?.sessions?.count === 2, diagnose.json?.sessions)

console.log('== 释放 ==')
for (const disposer of cleanups.reverse()) {
  try {
    if (typeof disposer === 'function') await disposer()
  } catch (error) {
    console.log('  dispose error:', error?.message ?? error)
  }
}
await new Promise(resolve => setTimeout(resolve, 200))
check('路由已注销', routes.size === 0, [...routes.keys()])
const afterClose = await fetch(`${base}/hello`, { headers: { 'x-peerlink-token': token } }).then(() => 'open', () => 'closed')
check('端口已关闭', afterClose === 'closed', afterClose)

if (failures > 0) {
  console.log(`\n${failures} 项失败`)
  process.exit(1)
}
console.log('\n全部通过')
