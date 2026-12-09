/**
 * 联机网桥与 DSH 会话层之间的适配层。
 *
 * 只通过 Host 服务调用（`ctx.get('sessionController')`）：列表、标题投影、事件页、
 * 被动状态、提示词、取消。插件在 Host 进程内调用，没有 Remote 调用上下文，
 * 因此按 owner 处理（见 `principalOf(undefined) === undefined`）。
 *
 * @module dsh-peerlink/lib/sessions
 */
import { randomUUID } from 'node:crypto'
import { normalizeEvents } from './normalize.js'

/** `/sessions` 最多返回的会话行数。 */
const MAX_SESSIONS = 120
/** 标题投影的并发上限。 */
const TITLE_CONCURRENCY = 6
/** 标题缓存有效期；会话活动时间变化时会提前失效。 */
const TITLE_TTL_MS = 10 * 60 * 1000
/** 一次事件页读取的消息预算（其余事件随页返回）。 */
const PAGE_MESSAGES = 80

/**
 * 以有限并发执行异步映射。
 * @param items - 输入数组。
 * @param limit - 并发数。
 * @param worker - 单项处理函数。
 * @returns 与输入等长的结果数组。
 */
async function mapLimit(items, limit, worker) {
  const results = new Array(items.length)
  let cursor = 0
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor
      cursor += 1
      try {
        results[index] = await worker(items[index], index)
      } catch {
        results[index] = undefined
      }
    }
  })
  await Promise.all(runners)
  return results
}

/**
 * 创建会话适配器。
 *
 * @param ctx - Host Cordis 上下文。
 * @param options - `log` 诊断输出。
 * @returns 网桥使用的端口对象。
 */
export function createSessionPort(ctx, options = {}) {
  const log = typeof options.log === 'function' ? options.log : () => {}
  /** @type {Map<string, { title: string, updatedAt: number, at: number }>} */
  const titleCache = new Map()

  /**
   * 取会话控制器；未装配时抛出可读错误。
   * @returns sessionController 服务。
   */
  function controller() {
    const service = ctx.get('sessionController')
    if (service === undefined || service === null) {
      throw Object.assign(new Error('本机没有装配 sessionController，联机服务不可用'), { code: 'no-session-controller' })
    }
    return service
  }

  /**
   * 读一个会话的标题（带缓存）。
   * @param sessionId - 会话 id。
   * @param updatedAt - 列表行给出的活动时间。
   * @returns 标题；未知时为 undefined。
   */
  async function titleOf(sessionId, updatedAt, hint) {
    if (typeof hint === 'string' && hint.length > 0) {
      titleCache.set(sessionId, { title: hint, updatedAt, at: Date.now() })
      return hint
    }
    const cached = titleCache.get(sessionId)
    const now = Date.now()
    if (cached !== undefined && now - cached.at < TITLE_TTL_MS && updatedAt <= cached.updatedAt) {
      return cached.title
    }
    try {
      const value = await controller().projections({ sessionId }, AbortSignal.timeout(15000))
      const title = value !== null && typeof value === 'object' && value.values !== null
        && typeof value.values === 'object' && typeof value.values.title === 'string'
        ? value.values.title
        : ''
      titleCache.set(sessionId, { title, updatedAt, at: now })
      return title
    } catch (error) {
      log(`[peerlink] 读取会话标题失败 ${sessionId}: ${error?.message ?? error}`)
      return cached?.title
    }
  }

  /**
   * 读工作区分组与归档集合：镜像本地侧边栏的「工作区 → 会话」结构。
   * @returns `{ workspaces, archived }`；注册表缺席时返回空集合。
   */
  function workspaceView() {
    const registry = ctx.get('workspaceRegistry')
    if (registry === undefined || registry === null) return { workspaces: [], archived: [] }
    let workspaces = []
    let archived = []
    try {
      const listed = typeof registry.list === 'function' ? registry.list() : []
      workspaces = (Array.isArray(listed) ? listed : [])
        .filter(item => item !== null && typeof item === 'object' && typeof item.id === 'string')
        .map(item => ({
          id: item.id,
          title: typeof item.title === 'string' ? item.title : '',
          path: typeof item.path === 'string' ? item.path : '',
          sessionIds: Array.isArray(item.sessionIds) ? [...item.sessionIds] : [],
        }))
    } catch (error) {
      log(`[peerlink] 读取工作区失败: ${error?.message ?? error}`)
    }
    try {
      const ids = registry.archivedSessionIds
      archived = Array.isArray(ids) ? [...ids] : []
    } catch (error) {
      log(`[peerlink] 读取归档集合失败: ${error?.message ?? error}`)
    }
    return { workspaces, archived }
  }

  return {
    /**
     * 列出本机会话（不含空白、归档、subagent 会话），附带标题、运行状态与工作区分组。
     * @returns `{ sessions, workspaces, archived }`。
     */
    async sessions() {
      const service = controller()
      const { workspaces, archived } = workspaceView()
      const archivedSet = new Set(archived)
      const value = await service.list({}, AbortSignal.timeout(20000))
      const rows = Array.isArray(value?.items) ? value.items : []
      const visible = rows
        .filter(row => row !== null && typeof row === 'object' && typeof row.sessionId === 'string')
        .filter(row => row.blank !== true)
        .filter(row => row.origin !== 'subagent')
        .filter(row => !archivedSet.has(row.sessionId))
        .sort((a, b) => (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0))
        .slice(0, MAX_SESSIONS)

      const titles = await mapLimit(visible, TITLE_CONCURRENCY, (row) => {
        // 列表行本身就带 `title` 投影时直接用，省掉一次冷读。
        const hint = row.projections?.values?.title
        return titleOf(row.sessionId, Number(row.updatedAt) || 0, typeof hint === 'string' ? hint : '')
      })

      return {
        sessions: visible.map((row, index) => ({
          id: row.sessionId,
          title: titles[index] || '',
          cwd: typeof row.cwd === 'string' ? row.cwd : '',
          updatedAt: Number(row.updatedAt) || 0,
          running: row.running === true,
          agentAvailable: row.agentAvailable === true,
          formatStatus: row.formatStatus ?? 'current',
        })),
        workspaces,
        archived,
      }
    },

    /**
     * 读取一个会话在 `since` 之后的事件，并顺手给出运行状态。
     *
     * @param sessionId - 会话 id。
     * @param since - 已渲染到的最大 seq；首次传 0。
     * @returns `{ items, lastSeq, running, title, truncated }`。
     */
    async tail(sessionId, since) {
      const service = controller()
      const address = { kind: 'session', sessionId }
      const page = await service.events({ address, maxMessages: PAGE_MESSAGES }, AbortSignal.timeout(25000))
      const records = Array.isArray(page?.records) ? page.records : []
      const events = records
        .map(record => record?.event)
        .filter(event => event !== undefined && event !== null)

      const from = Number(since) > 0 ? Number(since) : 0
      const { items, lastSeq } = normalizeEvents(events, from)
      const cursor = Number(page?.cursor) || 0
      const titleItem = items.findLast?.(item => item.kind === 'title')
      const modelItem = items.findLast?.(item => item.kind === 'model')

      let running = false
      try {
        const state = await service.state({ sessionId }, AbortSignal.timeout(10000))
        running = state?.running === true
      } catch {
        running = false
      }

      return {
        items,
        lastSeq,
        cursor,
        running,
        title: titleItem?.text,
        model: modelItem?.text,
        truncated: from === 0 && page?.hasMore === true,
      }
    },

    /**
     * 向会话投递一条用户文本提示词。
     *
     * 冷会话会被 Host 自动解析/恢复；`mode: 'queue'` 表示排队进入下一轮。
     *
     * @param sessionId - 会话 id。
     * @param text - 用户输入。
     * @returns `{ requestId }`。
     */
    async prompt(sessionId, text) {
      const service = controller()
      const requestId = `peerlink-${randomUUID()}`
      const body = {
        requestId,
        sessionId,
        mode: 'queue',
        content: [{ type: 'text', text }],
        clientTimeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      }
      await service.prompt(body, AbortSignal.timeout(120000))
      return { requestId }
    },

    /**
     * 取消会话当前正在跑的轮次（不清空排队输入）。
     * @param sessionId - 会话 id。
     * @returns `{ cancelled: true }`。
     */
    async cancel(sessionId) {
      const service = controller()
      const value = await service.cancel({ sessionId })
      return { cancelled: value !== false }
    },

    /** 释放内部缓存。 */
    dispose() {
      titleCache.clear()
    },
  }
}
