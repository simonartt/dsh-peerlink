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
github:simonartt/dsh-peerlink
```

或固定版本（推荐，便于回滚）：

```
github:simonartt/dsh-peerlink#v0.1.0
```

装完刷新页面；Host 半边通过 HMR 重新组合生效，不用重启。

## 更新

仓库推送新代码后，另一端按「固定 commit 安装」的语义**不会自动跟着变**，需要：

1. 插件页把 `dsh-peerlink` 卸载；
2. 再用 `github:simonartt/dsh-peerlink#<新 tag 或新 commit>` 装一次；
3. 刷新页面。

想一直跟 `main`，就用 `github:simonartt/dsh-peerlink#main` 安装，但每次更新仍要重复上面两步。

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
