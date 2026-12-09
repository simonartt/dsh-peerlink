/**
 * 持久化本机联机身份：共享令牌、节点 id、显示名。
 *
 * 令牌不写进 profile 的 patch 时自动生成，并保存在
 * `$DSH_HOME/dsh-peerlink/state.json`，这样重启后对面已经填好的配置继续有效。
 *
 * @module dsh-peerlink/lib/state
 */
import { randomBytes, randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir, hostname } from 'node:os'
import { dirname, join } from 'node:path'

/** DSH 主目录：优先环境变量，其次 `~/.dsh`。 */
export function dshHome(env = process.env) {
  const configured = typeof env.DSH_HOME === 'string' ? env.DSH_HOME.trim() : ''
  if (configured.length > 0) return configured
  return join(homedir(), '.dsh')
}

/** 状态文件默认位置。 */
export function defaultStateFile(env = process.env) {
  return join(dshHome(env), 'dsh-peerlink', 'state.json')
}

/**
 * 生成一个可直接念给对面听的令牌。
 * @returns 32 字节随机值的十六进制串。
 */
export function mintToken() {
  return randomBytes(32).toString('hex')
}

/**
 * 读取（必要时创建）本机联机状态。
 *
 * @param config - 插件 config，字段缺失全部回退默认值。
 * @returns 解析后的运行配置，含 `token`、`peerId`、`stateFile`。
 */
export function loadState(config = {}, env = process.env) {
  const stateFile = typeof config.stateFile === 'string' && config.stateFile.trim().length > 0
    ? config.stateFile
    : defaultStateFile(env)

  let stored = {}
  try {
    if (existsSync(stateFile)) {
      const raw = readFileSync(stateFile, 'utf8')
      const parsed = JSON.parse(raw)
      if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)) stored = parsed
    }
  } catch {
    // 损坏的状态文件不阻塞启动：当成空状态，下面重新生成令牌。
    stored = {}
  }

  const configuredToken = typeof config.token === 'string' ? config.token.trim() : ''
  const token = configuredToken.length > 0
    ? configuredToken
    : (typeof stored.token === 'string' && stored.token.length > 0 ? stored.token : mintToken())

  const peerId = typeof stored.peerId === 'string' && stored.peerId.length > 0
    ? stored.peerId
    : randomUUID()

  const machine = hostname()
  const configuredName = typeof config.displayName === 'string' ? config.displayName.trim() : ''
  const displayName = configuredName.length > 0
    ? configuredName
    : (typeof stored.displayName === 'string' && stored.displayName.length > 0 ? stored.displayName : machine)

  const next = { version: 1, token, peerId, displayName, machine, updatedAt: Date.now() }
  const changed = stored.token !== next.token
    || stored.peerId !== next.peerId
    || stored.displayName !== next.displayName
    || stored.version !== next.version

  if (changed) {
    try {
      mkdirSync(dirname(stateFile), { recursive: true })
      writeFileSync(stateFile, `${JSON.stringify(next, null, 2)}\n`, 'utf8')
    } catch {
      // 只读环境（例如沙箱）下继续用内存身份；日志由调用方给出。
    }
  }

  const port = Number.isFinite(Number(config.port)) && Number(config.port) > 0
    ? Math.floor(Number(config.port))
    : 9477
  const host = typeof config.host === 'string' && config.host.trim().length > 0
    ? config.host.trim()
    : '0.0.0.0'

  return {
    enabled: config.enabled !== false,
    host,
    port,
    token,
    tokenSource: configuredToken.length > 0 ? 'config' : 'state',
    peerId,
    displayName,
    machine,
    stateFile,
  }
}
