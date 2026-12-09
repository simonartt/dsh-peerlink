# dsh-peerlink

DSH 联机插件：把 ZeroTier / 局域网上的其它 DSH 加进本机左侧的「联机区」，
同步对面的会话列表，并在本机继续那些会话。

- 左侧栏新增「联机」面板（`sidebar.panellist` + `main`）。
- Host 半边起一个最小 HTTP 网桥（默认 `0.0.0.0:9477`，令牌鉴权），只暴露
  hello / sessions / transcript / prompt / cancel 五个端点。
- 浏览器只访问同源路由 `/api/dsh-peerlink.relay`，由本机 Host 转发给对面，
  因此没有 CORS、没有混合内容问题。
- 面板里自带「本机联机信息」，复制地址 + 令牌即可在另一台机器添加。

## 安装

插件管理器里「添加插件」，填 GitHub 规格：

```
github:simonartt/dsh-peerlink#v0.1.1
```

装完刷新页面；Host 半边通过 HMR 重新组合生效，不用重启。

**网络前提**：插件管理器在安装前会对 `github.com` 做一次 5 秒连通性探测，这一步走 DSH 自己的
`fetch`，只认**启动环境**里的标准代理变量（`dsh-http-proxy` 在进程启动时解析一次）。所以需要代理才能
访问 GitHub 的机器，请在**启动 DSH 之前**设置：

```powershell
$env:HTTPS_PROXY = "http://127.0.0.1:7890"
```

再打开 DSH。git 自身的抓取另外需要（本机已配置）：

```
git config --global http.https://github.com.proxy "http://127.0.0.1:7890"
```

两条都不方便时的兜底：把本仓库 zip 下来解压，用「添加插件 → 本地目录」安装同一个目录。

## 更新

仓库是 git 依赖，装的时候按 commit 锁定，所以推送新代码后另一端**不会**自己变：

1. 插件页卸载 `dsh-peerlink`；
2. 用新 tag 再装一次，例如 `github:simonartt/dsh-peerlink#v0.1.2`；
3. 刷新页面。

只想跟 `main`（每次都取最新提交）就用 `github:simonartt/dsh-peerlink#main`，更新步骤同上。

## 使用

1. 家里那台：左侧栏点 **联机** → 左下「本机联机信息」→ 复制 ZeroTier 地址（`http://<IP>:9477`）与令牌。
2. 办公室那台：左侧栏点 **联机** → `+` → 填名称 / 地址 / 令牌 → 保存。
3. 绿点亮起后点开任意会话，即可读完整对话并继续聊天；消息真的在对面的机器上执行。

详细说明与限制见 [docs/DETAIL.md](docs/DETAIL.md)，两步上手见 [docs/QUICKSTART.md](docs/QUICKSTART.md)。

## 自测（不需要 DSH 进程）

```bash
node scripts/test-bridge.mjs
```

覆盖令牌鉴权、会话过滤、增量 transcript、prompt/cancel、同源 relay 回环、诊断与释放清理。

## 发版流程（维护者）

```bash
# 1. 改代码；同步改 package.json 的 version 与 lib/index.js 里的 VERSION
node --check client.js; node --check lib/index.js
node scripts/test-bridge.mjs
# 2. 提交并打标签
git add -A; git commit -m "dsh-peerlink X.Y.Z: <改动摘要>"
git tag -a vX.Y.Z -m "<说明>"; git push origin main; git push origin vX.Y.Z
```

另一端按上面的「更新」三步即可升到新 tag。
