# dsh-peerlink

DSH 联机插件：把 ZeroTier / 局域网上的其它 DSH 拉进本机左侧的「联机区」，
按对面自己的**工作区（文件夹）**分组展示会话，并在本机继续那些会话。

## 它长什么样

- 左侧栏新增「联机」入口（`sidebar.panellist`），和「插件 / 自动化任务 / Purge」同级；
  选中后左边整列变成对面那台机器：标题直接是机器名（例如「家里的电脑」）。
- 列结构与本地工作区浏览一致：**工作区（文件夹）→ 会话**，带数量、可折叠，
  默认按对面的手动顺序；草稿会话、subagent 子会话、**归档会话都不展示**。
- 右侧是会话本体：标题、`provider · model · 推理强度 · 运行状态`、停止本轮、刷新、关闭，
  Markdown（标题/列表/表格/围栏代码/行内代码）、工具调用与结果就地折叠，输入框 Enter 发送。
- 「嵌入对面界面」按钮：把对面真正的 DSH 界面整块嵌进右侧，功能与本地完全一致
  （需要对面把 Web 监听改到 ZeroTier 地址，见下）。

## 安装

```
github:simonartt/dsh-peerlink#v0.2.0
```

装完刷新页面；Host 半边通过 HMR 重新组合生效，不用重启。

**网络前提**：插件管理器在安装前会对 `github.com` 做一次 5 秒连通性探测，这一步走 DSH 自己的
`fetch`，只认**启动环境**里的标准代理变量（`dsh-http-proxy` 在进程启动时解析一次）。所以需要代理才能
访问 GitHub 的机器，请在**启动 DSH 之前**设置：

```powershell
$env:HTTPS_PROXY = "http://127.0.0.1:7890"
```

git 自身抓取另需：

```
git config --global http.https://github.com.proxy "http://127.0.0.1:7890"
```

都不方便的兜底：下载 release 的 Source code (zip) 解压，用「添加插件 → 本地目录」安装同一目录。

## 更新

仓库是 git 依赖，安装时按 commit 锁定，推送新代码后另一端**不会**自己变：

1. 插件页卸载 `dsh-peerlink`；
2. 用新 tag 再装一次，例如 `github:simonartt/dsh-peerlink#v0.2.1`；
3. 刷新页面。

## 使用

1. 家里那台：左侧栏点 **联机** → 左下「本机联机信息」→ 复制 ZeroTier 地址（`http://<IP>:9477`）与令牌。
2. 办公室那台：左侧栏点 **联机** → `+` → 填名称 / 地址 / 令牌 → 保存。标题就变成那台机器的名字。
3. 展开文件夹、点开会话，即可读完整对话并继续；消息真的在对面的机器上执行。

## 完整界面（可选）

「嵌入对面界面」要求对面 Web GUI 不在回环上：

```yaml
- id: webserver
  name: '@deepseek-ai/dsh-host-webserver'
  config:
    host: 10.147.20.5     # 对面的 ZeroTier IP
    port: 9256
```

改完重启对面 DSH；联机区会从 `/peerlink/v1/ui` 拿到带令牌的地址并在右侧 iframe 里加载。
注意这等于把对面整个 Web 界面暴露在 ZeroTier 网段上（有启动令牌与 Cookie 保护），只在可信网络下开。

## 平台限制（为什么不是塞进「工作区」里）

`sidebar.workspaces` 是单占位席位，由 DSH 自己的 workspace 浏览器独占，插件侧没有「在它下面再加一段」
的可加席位（`sidebar.workspaces.directoryFlow` 是「添加工作区」的目录选择器洞）。要真的把段落插进那块，
只能整块替换 ui-workspace，会连带丢掉本地的工作区列表与全部对话框——所以本插件做成同级入口 +
一整列镜像，视觉与操作与工作区浏览一致。

## 自测（不需要 DSH 进程）

```bash
node scripts/test-bridge.mjs
```

覆盖令牌鉴权、空白/子会话/归档过滤、工作区分组、增量 transcript、prompt/cancel、
同源 relay 回环、`/ui` 可达性判定、诊断与释放清理。

## 发版流程（维护者）

```bash
# 同步改 package.json 的 version 与 lib/index.js 里的 VERSION
node --check client.js; node --check lib/index.js; node scripts/test-bridge.mjs
git add -A; git commit -m "dsh-peerlink X.Y.Z: <改动摘要>"
git tag -a vX.Y.Z -m "<说明>"; git push origin main; git push origin vX.Y.Z
```
