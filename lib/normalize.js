/**
 * 把 DSH 的持久 Session 事件折成「联机区」能直接渲染的扁平条目。
 *
 * 这里只做展示归一化，不参与授权、不做内容改写：能认的事件转成条目，认不出的
 * 一律丢弃（`SessionWireEvent` 是合并可扩展的协议，未来新增的事件名不该让面板报错）。
 *
 * @module dsh-peerlink/lib/normalize
 */

/** 单条展示条目的最大文本长度，超出部分截断并加省略标记。 */
const TEXT_LIMIT = 24000
/** 工具参数的最大展示长度。 */
const ARGS_LIMIT = 600
/** 工具结果的最大展示长度。 */
const RESULT_LIMIT = 1600

/**
 * 截断一段文本。
 * @param value - 任意输入。
 * @param limit - 最多保留的字符数。
 * @returns 截断后的字符串。
 */
export function clip(value, limit) {
  const text = typeof value === 'string' ? value : String(value ?? '')
  if (text.length <= limit) return text
  return `${text.slice(0, limit)}\n…（已截断，共 ${text.length} 字符）`
}

/**
 * 从一组 ContentBlock 里取出可读文本。
 * @param blocks - 模型可见内容块。
 * @returns 拼接后的纯文本。
 */
export function textOfBlocks(blocks) {
  if (!Array.isArray(blocks)) return ''
  const parts = []
  for (const block of blocks) {
    if (block === null || typeof block !== 'object') continue
    switch (block.type) {
      case 'text':
      case 'reasoning':
        if (typeof block.text === 'string' && block.text.length > 0) parts.push(block.text)
        break
      case 'image':
        parts.push('[图片]')
        break
      case 'file': {
        const name = block.attachment?.name ?? block.attachment?.mediaType ?? '文件'
        parts.push(`[文件 ${name}]`)
        break
      }
      default:
        break
    }
  }
  return parts.join('\n\n')
}

/**
 * 判断一条 user 消息是不是「人」发的提示词（而不是 agent 注入的上下文）。
 * @param source - 事件里的 source 字段。
 * @returns 真人输入时为 true。
 */
export function isHumanPrompt(source) {
  if (source === null || typeof source !== 'object') return false
  if (typeof source.rpcId === 'string' && source.rpcId.length > 0) return true
  return source.kind === 'user' || source.kind === 'retry' || source.kind === 'human'
}

/**
 * 归一化一条 Session 事件。
 *
 * @param event - `{ type, seq, time, data }` 形态的持久事件。
 * @returns 零条或多条展示条目；返回空数组表示该事件不需要展示。
 */
export function normalizeEvent(event) {
  if (event === null || typeof event !== 'object') return []
  const seq = Number(event.seq)
  if (!Number.isFinite(seq)) return []
  const time = Number(event.time) || 0
  const type = typeof event.type === 'string' ? event.type : ''
  const data = event.data ?? {}
  const base = { seq, time }

  switch (type) {
    case 'user/message': {
      const text = textOfBlocks(data.content)
      if (text.trim().length === 0) return []
      const human = isHumanPrompt(data.source)
      return [{ ...base, kind: human ? 'user' : 'context', text: clip(text, TEXT_LIMIT) }]
    }
    case 'assistant/message': {
      const message = data.message ?? {}
      const text = textOfBlocks(message.content)
      const items = []
      if (text.trim().length > 0) {
        items.push({ ...base, kind: 'assistant', text: clip(text, TEXT_LIMIT) })
      }
      if (data.interrupted === true) {
        items.push({ ...base, kind: 'note', text: '本轮被中断，以上为已产出的内容。', tone: 'warn' })
      }
      return items
    }
    case 'assistant/attempt':
      return [{ ...base, kind: 'note', text: '模型这次尝试没有产出可见内容（失败或重试）。', tone: 'warn' }]
    case 'tool/call': {
      const name = typeof data.name === 'string' ? data.name : 'tool'
      return [{
        ...base,
        kind: 'tool-call',
        callId: typeof data.callId === 'string' ? data.callId : `seq-${seq}`,
        name,
        args: clip(typeof data.arguments === 'string' ? data.arguments : '', ARGS_LIMIT),
      }]
    }
    case 'tool/result': {
      const message = data.message ?? {}
      const text = textOfBlocks(message.content)
      const ok = message.isError !== true
      const reason = data.error?.reason ?? data.error?.name
      return [{
        ...base,
        kind: 'tool-result',
        callId: typeof message.toolCallId === 'string' ? message.toolCallId : `seq-${seq}`,
        ok,
        text: clip(text.length > 0 ? text : (reason ?? (ok ? '（无输出）' : '失败')), RESULT_LIMIT),
      }]
    }
    case 'turn/end': {
      const kind = data.reason?.kind ?? 'completed'
      if (kind === 'completed' || kind === 'forked') return []
      if (kind === 'aborted') {
        return [{ ...base, kind: 'note', text: '本轮已取消。', tone: 'warn' }]
      }
      if (kind === 'max-tokens') {
        return [{ ...base, kind: 'note', text: '本轮达到输出上限后结束。', tone: 'warn' }]
      }
      if (kind === 'blocked') {
        return [{ ...base, kind: 'note', text: '本轮被拒绝执行（会话已归档或被策略阻止）。', tone: 'error' }]
      }
      if (kind === 'error') {
        const failure = data.reason?.error ?? {}
        const detail = failure.message ?? failure.reason ?? failure.code ?? JSON.stringify(failure)
        return [{ ...base, kind: 'error', text: `本轮失败：${clip(String(detail), 800)}` }]
      }
      if (kind === 'interrupted') {
        return [{ ...base, kind: 'note', text: '本轮被中断。', tone: 'warn' }]
      }
      return []
    }
    case 'llm/retry':
      return [{ ...base, kind: 'note', text: '模型请求重试中…', tone: 'muted' }]
    case 'approval/asked':
      return [{ ...base, kind: 'note', text: '等待你在本机批准一个操作。', tone: 'warn' }]
    case 'question/asked':
      return [{ ...base, kind: 'note', text: '本机有一个待回答的提问。', tone: 'warn' }]
    case 'compaction/start':
      return [{ ...base, kind: 'note', text: '正在压缩上下文…', tone: 'muted' }]
    case 'compaction/end':
      return [{ ...base, kind: 'note', text: '上下文压缩完成。', tone: 'muted' }]
    case 'session/title': {
      const title = typeof data.title === 'string' ? data.title : ''
      return title.length > 0 ? [{ ...base, kind: 'title', text: title }] : []
    }
    case 'request/header': {
      const config = data.header?.config ?? {}
      const provider = typeof config.provider === 'string' ? config.provider : ''
      const model = typeof config.model === 'string' ? config.model : ''
      const effort = typeof config.reasoningEffort === 'string' ? config.reasoningEffort : ''
      const label = [provider, model].filter(part => part.length > 0).join(' · ')
      if (label.length === 0) return []
      return [{ ...base, kind: 'model', text: effort.length > 0 ? `${label} · ${effort}` : label }]
    }
    default:
      return []
  }
}

/**
 * 归一化一批事件。
 * @param events - 持久事件数组，按 seq 升序。
 * @param since - 只保留 seq 大于该值的事件。
 * @returns `{ items, lastSeq }`。
 */
export function normalizeEvents(events, since = 0) {
  const items = []
  let lastSeq = Number(since) || 0
  for (const event of Array.isArray(events) ? events : []) {
    const seq = Number(event?.seq)
    if (!Number.isFinite(seq) || seq <= lastSeq) continue
    lastSeq = seq
    for (const item of normalizeEvent(event)) items.push(item)
  }
  return { items, lastSeq }
}
