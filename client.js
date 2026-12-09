window.__ModuleLoader__.load({
	id: 'dsh-peerlink',
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });

		const react = require("react");
		const h = react.createElement;
		const { useCallback, useEffect, useMemo, useRef, useState } = react;

		const name = "dsh-peerlink";
		const inject = ["slots", "locale", "layout"];
		const NS = "dsh-peerlink";
		const PANEL_ID = "peerlink";
		const API_PREFIX = "/peerlink/v1";
		const RELAY_ROUTE = "api/dsh-peerlink.relay";
		const SELF_ROUTE = "api/dsh-peerlink.self";
		const STORE_KEY = "dsh-peerlink:peers";
		const SELECT_KEY = "dsh-peerlink:selected";
		const MAX_ITEMS = 400;

		/* ------------------------------------------------------------ 文案 */

		const zh = {
			"panel.title": "联机",
			"panel.tip": "联机区：读写 ZeroTier/局域网上的其它 DSH",
			"title": "联机区",
			"refresh": "刷新",
			"add": "添加",
			"cancel": "取消",
			"save": "保存",
			"remove": "移除",
			"close": "关闭会话",
			"empty.title": "还没有添加任何 DSH",
			"empty.body": "在另一台机器打开同一个面板，复制那边的「联机地址」和「令牌」，填到这里即可。",
			"form.name": "名称",
			"form.name.ph": "家里的电脑",
			"form.url": "联机地址",
			"form.url.ph": "http://10.147.20.5:9477",
			"form.token": "令牌",
			"form.token.ph": "对面面板里显示的令牌",
			"form.hint": "地址形如 http://<对面IP>:9477；ZeroTier 下用对方的 ZeroTier IP。",
			"self.title": "本机联机信息",
			"self.name": "本机名称",
			"self.port": "端口",
			"self.address": "联机地址",
			"self.token": "令牌",
			"self.showToken": "显示",
			"self.hideToken": "隐藏",
			"self.copy": "复制",
			"self.copied": "已复制",
			"self.off": "网桥未启动",
			"self.offHint": "本机网桥没有监听：检查插件 config 的 enabled / port，或端口是否被占用。",
			"self.loopback": "本机信息只在用 127.0.0.1 打开页面时显示。",
			"self.noAddress": "没有检测到可用网卡地址，请手动填写本机 ZeroTier IP。",
			"peer.online": "在线",
			"peer.offline": "离线",
			"peer.checking": "连接中…",
			"peer.tasks": "个任务",
			"peer.noTasks": "没有可继续的会话",
			"peer.loading": "读取任务列表…",
			"welcome.title": "选择左边的任务继续",
			"welcome.body": "点开对面任意一个会话，就能看到完整对话并接着聊；消息真的会跑在那台机器上。",
			"chat.running": "运行中",
			"chat.idle": "空闲",
			"chat.stop": "停止本轮",
			"chat.sending": "发送中…",
			"chat.placeholder": "接着这个任务说点什么…（Enter 发送，Shift+Enter 换行）",
			"chat.send": "发送",
			"chat.loading": "读取对话…",
			"chat.empty": "这个会话还没有消息",
			"chat.truncated": "只显示最近的对话，更早的内容请在那台机器上查看。",
			"chat.notRunning": "对面这个会话当前没有在跑",
			"role.you": "你",
			"role.peer": "对方",
			"role.context": "上下文",
			"tool.call": "调用",
			"tool.result": "结果",
			"tool.failed": "失败",
			"error.prefix": "出错",
			"confirm.remove": "从联机区移除这个 DSH？",
			"never": "从未",
			"just.now": "刚刚",
			"minutes": "分钟前",
			"hours": "小时前",
			"days": "天前",
		};

		const en = {
			"panel.title": "Peer link",
			"panel.tip": "Peer link: drive DSH sessions on other machines",
			"title": "Peer link",
			"refresh": "Refresh",
			"add": "Add",
			"cancel": "Cancel",
			"save": "Save",
			"remove": "Remove",
			"close": "Close session",
			"empty.title": "No DSH added yet",
			"empty.body": "Open this panel on the other machine, copy its address and token, then paste them here.",
			"form.name": "Name",
			"form.name.ph": "Home desktop",
			"form.url": "Address",
			"form.url.ph": "http://10.147.20.5:9477",
			"form.token": "Token",
			"form.token.ph": "Token shown on the other machine",
			"form.hint": "Use http://<peer-ip>:9477 — over ZeroTier, the peer's ZeroTier IP.",
			"self.title": "This machine",
			"self.name": "Name",
			"self.port": "Port",
			"self.address": "Address",
			"self.token": "Token",
			"self.showToken": "Show",
			"self.hideToken": "Hide",
			"self.copy": "Copy",
			"self.copied": "Copied",
			"self.off": "Bridge is not listening",
			"self.offHint": "Check the plugin config (enabled / port) or whether the port is taken.",
			"self.loopback": "Local details appear only when the page is served from 127.0.0.1.",
			"self.noAddress": "No usable interface address found; enter this machine's ZeroTier IP manually.",
			"peer.online": "Online",
			"peer.offline": "Offline",
			"peer.checking": "Connecting…",
			"peer.tasks": "tasks",
			"peer.noTasks": "No continuable session",
			"peer.loading": "Loading tasks…",
			"welcome.title": "Pick a task on the left",
			"welcome.body": "Open any remote session to read the transcript and continue it — work runs on that machine.",
			"chat.running": "Running",
			"chat.idle": "Idle",
			"chat.stop": "Stop turn",
			"chat.sending": "Sending…",
			"chat.placeholder": "Continue this task… (Enter to send, Shift+Enter for a newline)",
			"chat.send": "Send",
			"chat.loading": "Loading transcript…",
			"chat.empty": "No messages yet",
			"chat.truncated": "Showing the latest part of the conversation only.",
			"chat.notRunning": "This session is not running",
			"role.you": "You",
			"role.peer": "Peer",
			"role.context": "Context",
			"tool.call": "call",
			"tool.result": "result",
			"tool.failed": "failed",
			"error.prefix": "Error",
			"confirm.remove": "Remove this DSH from the peer list?",
			"never": "never",
			"just.now": "just now",
			"minutes": "min ago",
			"hours": "h ago",
			"days": "d ago",
		};

		let translate = (key) => zh[key] ?? key;

		/* ------------------------------------------------------------ 状态 */

		function readJson(key, fallback) {
			try {
				const raw = window.localStorage.getItem(key);
				if (!raw) return fallback;
				const parsed = JSON.parse(raw);
				return parsed ?? fallback;
			} catch {
				return fallback;
			}
		}

		function writeJson(key, value) {
			try {
				window.localStorage.setItem(key, JSON.stringify(value));
			} catch {
				/* 隐私模式下写不进去，忽略 */
			}
		}

		const store = {
			self: null,
			selfError: null,
			selfLoaded: false,
			active: false,
			peers: (readJson(STORE_KEY, []) || []).filter((peer) => peer && typeof peer.url === "string" && typeof peer.token === "string"),
			peerState: {},
			selected: readJson(SELECT_KEY, null),
			transcript: null,
			adding: false,
			draft: "",
			sending: false,
			hot: 0,
			note: null,
			showToken: false,
		};

		const listeners = new Set();

		function emit() {
			for (const listener of listeners) {
				try {
					listener();
				} catch {
					/* ignore */
				}
			}
		}

		function patch(next) {
			Object.assign(store, next);
			emit();
		}

		function persistPeers() {
			writeJson(STORE_KEY, store.peers);
		}

		function persistSelected() {
			writeJson(SELECT_KEY, store.selected);
		}

		/** 订阅 store，并在卸载时退订。 */
		function useStore() {
			const [, force] = useState(0);
			useEffect(() => {
				const listener = () => force((n) => n + 1);
				listeners.add(listener);
				return () => {
					listeners.delete(listener);
				};
			}, []);
			return store;
		}

		/* ------------------------------------------------------------ 网络 */

		function joinUrl(base, path) {
			const trimmed = String(base || "").replace(/\/+$/, "");
			return `${trimmed}${path}`;
		}

		function peersUrl(peer) {
			return joinUrl(peer.url, API_PREFIX);
		}

		/** 通过本机 Host 转发一次联机请求（浏览器不直接跨域）。 */
		async function peerApi(peer, path, method, body) {
			const response = await fetch(RELAY_ROUTE, {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({
					url: peer.url,
					token: peer.token,
					path: `${API_PREFIX}${path}`,
					method: method || "GET",
					body,
				}),
			});
			if (!response.ok) {
				throw new Error(`本机网桥返回 HTTP ${response.status}`);
			}
			const envelope = await response.json();
			if (envelope.ok !== true) {
				throw new Error(envelope.error?.message || "转发失败");
			}
			const payload = envelope.payload;
			if (!payload || payload.ok !== true) {
				throw new Error(payload?.error?.message || `对面返回 HTTP ${envelope.status}`);
			}
			return payload;
		}

		async function loadSelf() {
			try {
				const response = await fetch(SELF_ROUTE, { headers: { accept: "application/json" } });
				if (!response.ok) {
					const text = await response.text();
					let message = `HTTP ${response.status}`;
					try {
						message = JSON.parse(text).error?.message || message;
					} catch {
						/* ignore */
					}
					patch({ self: null, selfError: message, selfLoaded: true });
					return;
				}
				const payload = await response.json();
				patch({ self: payload, selfError: null, selfLoaded: true });
			} catch (error) {
				patch({ self: null, selfError: String(error?.message || error), selfLoaded: true });
			}
		}

		function setPeerState(peerId, next) {
			const merged = { ...(store.peerState[peerId] || {}), ...next };
			patch({ peerState: { ...store.peerState, [peerId]: merged } });
		}

		async function refreshPeer(peer, options) {
			const quiet = options && options.quiet;
			if (!quiet) setPeerState(peer.id, { phase: "loading", error: null });
			try {
				const payload = await peerApi(peer, "/sessions");
				setPeerState(peer.id, {
					phase: "online",
					error: null,
					at: Date.now(),
					sessions: Array.isArray(payload.sessions) ? payload.sessions : [],
					remoteName: payload.peer?.name || peer.name,
					machine: payload.peer?.machine || "",
				});
			} catch (error) {
				setPeerState(peer.id, { phase: "offline", error: String(error?.message || error), at: Date.now() });
			}
		}

		function selectedKey() {
			const selected = store.selected;
			if (!selected || !selected.peerId || !selected.sessionId) return null;
			return `${selected.peerId}::${selected.sessionId}`;
		}

		function findPeer(peerId) {
			return store.peers.find((peer) => peer.id === peerId) || null;
		}

		function setTranscript(next) {
			patch({ transcript: next });
		}

		async function openSession(peer, sessionId) {
			const known = (store.peerState[peer.id]?.sessions || []).find((item) => item.id === sessionId);
			patch({
				selected: { peerId: peer.id, sessionId },
				transcript: {
					key: `${peer.id}::${sessionId}`,
					phase: "loading",
					items: [],
					lastSeq: 0,
					running: known?.running === true,
					title: known?.title || "",
					error: null,
				},
				note: null,
			});
			persistSelected();
			await pullTranscript(true);
		}

		async function pullTranscript(force) {
			const selected = store.selected;
			const key = selectedKey();
			if (!selected || !key) return;
			const peer = findPeer(selected.peerId);
			if (!peer) return;
			const current = store.transcript && store.transcript.key === key ? store.transcript : null;
			if (current && current.phase === "pulling" && !force) return;

			const since = current ? current.lastSeq || 0 : 0;
			setTranscript({
				...(current || { key, items: [], lastSeq: 0, running: false, title: "" }),
				phase: "pulling",
			});
			try {
				const payload = await peerApi(
					peer,
					`/sessions/${encodeURIComponent(selected.sessionId)}/transcript?since=${since}`,
				);
				if (store.transcript?.key !== key) return;
				const fresh = Array.isArray(payload.items) ? payload.items : [];
				const previous = current && current.key === key ? current : null;
				let items = previous ? mergeItems(previous.items, fresh) : fresh;
				if (items.length > MAX_ITEMS) items = items.slice(items.length - MAX_ITEMS);
				setTranscript({
					key,
					phase: "ready",
					items,
					lastSeq: Math.max(payload.lastSeq || 0, previous ? previous.lastSeq || 0 : 0),
					running: payload.running === true,
					title: payload.title || (previous ? previous.title : "") || "",
					truncated: payload.truncated === true || (previous ? previous.truncated : false),
					error: null,
					at: Date.now(),
				});
			} catch (error) {
				if (store.transcript?.key !== key) return;
				const previous = current && current.key === key ? current : null;
				setTranscript({
					...(previous || { key, items: [], lastSeq: 0, running: false, title: "" }),
					phase: "error",
					error: String(error?.message || error),
					at: Date.now(),
				});
			}
		}

		/** 合并增量条目：同 seq 覆盖，新 seq 追加，保持 seq 升序。 */
		function mergeItems(previous, fresh) {
			if (fresh.length === 0) return previous;
			const map = new Map();
			for (const item of previous) map.set(item.seq, item);
			for (const item of fresh) {
				const existing = map.get(item.seq);
				map.set(item.seq, existing ? { ...existing, ...item } : item);
			}
			return Array.from(map.values()).sort((a, b) => a.seq - b.seq);
		}

		async function sendPrompt() {
			const text = store.draft.trim();
			const selected = store.selected;
			if (!selected || text.length === 0 || store.sending) return;
			const peer = findPeer(selected.peerId);
			if (!peer) return;
			patch({ sending: true, note: null });
			try {
				await peerApi(peer, `/sessions/${encodeURIComponent(selected.sessionId)}/prompt`, "POST", { text });
				patch({ draft: "", sending: false, hot: Date.now() });
				await pullTranscript(true);
			} catch (error) {
				patch({ sending: false, note: String(error?.message || error) });
			}
		}

		async function cancelTurn() {
			const selected = store.selected;
			if (!selected) return;
			const peer = findPeer(selected.peerId);
			if (!peer) return;
			try {
				await peerApi(peer, `/sessions/${encodeURIComponent(selected.sessionId)}/cancel`, "POST", {});
				patch({ note: null });
				await pullTranscript(true);
			} catch (error) {
				patch({ note: String(error?.message || error) });
			}
		}

		/* ------------------------------------------------------------ 轮询 */

		function usePolling(active) {
			const clock = useRef({ peers: 0, transcript: 0 });
			useEffect(() => {
				if (!active) return undefined;
				const tick = () => {
					if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
					const now = Date.now();
					if (now - clock.current.peers > 12000) {
						clock.current.peers = now;
						for (const peer of store.peers) {
							void refreshPeer(peer, { quiet: true });
						}
					}
					const transcript = store.transcript;
					const hot = store.hot && now - store.hot < 20000;
					const interval = transcript && transcript.running ? 1500 : hot ? 1500 : 6000;
					if (store.selected && now - clock.current.transcript > interval) {
						clock.current.transcript = now;
						void pullTranscript(false);
					}
				};
				const timer = setInterval(tick, 1000);
				return () => clearInterval(timer);
			}, [active]);
		}

		/* ------------------------------------------------------------ 小工具 */

		function relativeTime(value) {
			const ms = Number(value) || 0;
			if (ms <= 0) return translate("never");
			const diff = Date.now() - ms;
			if (diff < 60000) return translate("just.now");
			if (diff < 3600000) return `${Math.floor(diff / 60000)} ${translate("minutes")}`;
			if (diff < 86400000) return `${Math.floor(diff / 3600000)} ${translate("hours")}`;
			return `${Math.floor(diff / 86400000)} ${translate("days")}`;
		}

		function sessionLabel(session) {
			const title = (session.title || "").trim();
			if (title.length > 0) return title;
			return `#${shortId(session.id)}`;
		}

		function shortId(id) {
			return String(id || "").replace(/^session-/, "").slice(0, 8);
		}

		function copyText(text) {
			try {
				if (navigator.clipboard && navigator.clipboard.writeText) {
					void navigator.clipboard.writeText(text);
					return true;
				}
			} catch {
				/* fallthrough */
			}
			try {
				const area = document.createElement("textarea");
				area.value = text;
				area.style.position = "fixed";
				area.style.opacity = "0";
				document.body.appendChild(area);
				area.select();
				document.execCommand("copy");
				document.body.removeChild(area);
				return true;
			} catch {
				return false;
			}
		}

		/* ------------------------------------------------------------ 样式 */

		function installStyles() {
			if (typeof document === "undefined") return () => {};
			if (document.getElementById("dsh-peerlink-style")) return () => {};
			const style = document.createElement("style");
			style.id = "dsh-peerlink-style";
			style.textContent = `
.dshl-root{display:flex;flex:1;height:100%;min-height:0;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-size:13px}
.dshl-side{display:flex;flex-direction:column;width:280px;min-width:220px;border-right:1px solid var(--dsw-alias-border-l1);background:var(--dsw-specific-sidebar-fill,var(--dsw-alias-bg-layer-1));min-height:0}
.dshl-side-head{display:flex;align-items:center;gap:6px;padding:10px 12px 8px}
.dshl-side-title{font-weight:600;font-size:13px;flex:1}
.dshl-icon-btn{appearance:none;border:1px solid transparent;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;border-radius:6px;padding:3px 6px;font-size:13px;line-height:1}
.dshl-icon-btn:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.dshl-scroll{overflow:auto;flex:1;min-height:0;padding:0 8px 16px}
.dshl-peer{margin-bottom:10px}
.dshl-peer-head{display:flex;align-items:center;gap:6px;padding:6px 4px;border-radius:6px;cursor:default}
.dshl-peer-name{font-weight:600;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dshl-dot{width:7px;height:7px;border-radius:50%;flex:none;background:var(--dsw-alias-state-idle-primary)}
.dshl-dot.on{background:var(--dsw-alias-state-success-primary)}
.dshl-dot.busy{background:var(--dsw-alias-state-warn-primary)}
.dshl-dot.err{background:var(--dsw-alias-state-error-primary)}
.dshl-meta{color:var(--dsw-alias-label-secondary);font-size:11px}
.dshl-sessions{display:flex;flex-direction:column;gap:1px}
.dshl-session{display:flex;align-items:center;gap:6px;padding:5px 6px;border-radius:6px;cursor:pointer;border:1px solid transparent}
.dshl-session:hover{background:var(--dsw-alias-bg-layer-2)}
.dshl-session.active{background:var(--dsw-alias-bg-layer-2);border-color:var(--dsw-alias-border-l2)}
.dshl-session-title{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px}
.dshl-session-time{font-size:11px;color:var(--dsw-alias-label-secondary);flex:none}
.dshl-main{flex:1;display:flex;flex-direction:column;min-width:0;min-height:0}
.dshl-chat-head{display:flex;align-items:center;gap:8px;padding:10px 16px;border-bottom:1px solid var(--dsw-alias-border-l1);min-height:44px}
.dshl-chat-title{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dshl-chat-sub{color:var(--dsw-alias-label-secondary);font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dshl-grow{flex:1}
.dshl-btn{appearance:none;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);border-radius:6px;padding:4px 10px;font-size:12px;cursor:pointer}
.dshl-btn:hover{background:var(--dsw-alias-bg-layer-2)}
.dshl-btn[disabled]{opacity:.5;cursor:default}
.dshl-btn.primary{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);color:#fff}
.dshl-btn.danger{color:var(--dsw-alias-state-error-primary);border-color:var(--dsw-alias-border-l2)}
.dshl-scroll-body{flex:1;overflow:auto;min-height:0;padding:16px}
.dshl-flow{display:flex;flex-direction:column;gap:8px;max-width:900px;margin:0 auto}
.dshl-user{align-self:flex-end;max-width:78%;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);border-radius:10px;padding:8px 11px;white-space:pre-wrap;word-break:break-word}
.dshl-assistant{white-space:pre-wrap;word-break:break-word;line-height:1.6}
.dshl-context{white-space:pre-wrap;word-break:break-word;color:var(--dsw-alias-label-secondary);font-size:12px;border-left:2px solid var(--dsw-alias-border-l2);padding:2px 0 2px 8px}
.dshl-note{color:var(--dsw-alias-label-secondary);font-size:11px}
.dshl-note.warn{color:var(--dsw-alias-state-warn-primary)}
.dshl-note.error{color:var(--dsw-alias-state-error-primary)}
.dshl-tool{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11.5px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:6px;padding:4px 8px;color:var(--dsw-alias-label-secondary)}
.dshl-tool summary{cursor:pointer;list-style:none;display:flex;gap:6px;align-items:baseline;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dshl-tool summary::-webkit-details-marker{display:none}
.dshl-tool-name{color:var(--dsw-alias-label-primary);font-weight:600}
.dshl-tool pre{margin:6px 0 0;white-space:pre-wrap;word-break:break-word;color:var(--dsw-alias-label-primary);font-size:11.5px;max-height:320px;overflow:auto}
.dshl-tool.bad{border-color:var(--dsw-alias-state-error-primary)}
.dshl-error{border:1px solid var(--dsw-alias-state-error-primary);color:var(--dsw-alias-state-error-primary);border-radius:6px;padding:6px 10px;font-size:12px;white-space:pre-wrap}
.dshl-composer{border-top:1px solid var(--dsw-alias-border-l1);padding:10px 16px 14px}
.dshl-composer-inner{max-width:900px;margin:0 auto;display:flex;gap:8px;align-items:flex-end}
.dshl-input{flex:1;resize:none;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);border-radius:8px;padding:8px 10px;font:inherit;font-size:13px;line-height:1.5;min-height:38px;max-height:180px;outline:none}
.dshl-input:focus{border-color:var(--dsw-alias-brand-primary)}
.dshl-welcome{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;color:var(--dsw-alias-label-secondary);padding:32px;text-align:center}
.dshl-welcome b{color:var(--dsw-alias-label-primary);font-size:15px}
.dshl-form{display:flex;flex-direction:column;gap:8px;padding:8px;margin:0 0 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1)}
.dshl-field{display:flex;flex-direction:column;gap:3px}
.dshl-field label{font-size:11px;color:var(--dsw-alias-label-secondary)}
.dshl-input-text{border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);border-radius:6px;padding:5px 8px;font:inherit;font-size:12px}
.dshl-row{display:flex;gap:6px;align-items:center}
.dshl-self{margin-top:8px;padding:8px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1);display:flex;flex-direction:column;gap:5px}
.dshl-self-title{font-size:11px;font-weight:600;color:var(--dsw-alias-label-secondary)}
.dshl-self-row{display:flex;gap:6px;align-items:center;font-size:11.5px}
.dshl-self-row code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;background:var(--dsw-alias-bg-base);border:1px solid var(--dsw-alias-border-l1);border-radius:4px;padding:1px 5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1}
.dshl-badge{font-size:10.5px;border-radius:999px;padding:1px 7px;border:1px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-secondary)}
.dshl-badge.busy{color:var(--dsw-alias-state-warn-primary);border-color:var(--dsw-alias-state-warn-primary)}
`;
			document.head.appendChild(style);
			return () => {
				try {
					document.head.removeChild(style);
				} catch {
					/* ignore */
				}
			};
		}

		/* ------------------------------------------------------------ 组件 */

		function PanelIcon(props) {
			const size = props && props.size ? props.size : 16;
			const active = props && props.active;
			return h(
				"svg",
				{
					width: size,
					height: size,
					viewBox: "0 0 24 24",
					fill: "none",
					stroke: "currentColor",
					strokeWidth: active ? 2 : 1.7,
					strokeLinecap: "round",
					"aria-hidden": true,
					style: { display: "block", opacity: active ? 1 : 0.75 },
				},
				h("circle", { cx: "5.5", cy: "12", r: "2.6" }),
				h("circle", { cx: "18.5", cy: "6", r: "2.6" }),
				h("circle", { cx: "18.5", cy: "18", r: "2.6" }),
				h("path", { d: "M7.9 10.9 16.1 7.1" }),
				h("path", { d: "M7.9 13.1 16.1 16.9" }),
			);
		}

		function SessionRow(props) {
			const { session, active, onOpen } = props;
			return h(
				"div",
				{
					className: `dshl-session${active ? " active" : ""}`,
					onClick: onOpen,
					role: "button",
					tabIndex: 0,
					onKeyDown: (event) => {
						if (event.key === "Enter" || event.key === " ") {
							event.preventDefault();
							onOpen();
						}
					},
					title: session.cwd || session.id,
				},
				h("span", { className: `dshl-dot${session.running ? " busy" : " on"}` }),
				h("span", { className: "dshl-session-title" }, sessionLabel(session)),
				h("span", { className: "dshl-session-time" }, relativeTime(session.updatedAt)),
			);
		}

		function PeerGroup(props) {
			const { peer, state, selected, onOpen, onRemove } = props;
			const phase = state?.phase || "idle";
			const sessions = Array.isArray(state?.sessions) ? state.sessions : [];
			const dotClass = phase === "online" ? (sessions.some((item) => item.running) ? "busy" : "on") : phase === "offline" ? "err" : "";
			return h(
				"div",
				{ className: "dshl-peer" },
				h(
					"div",
					{ className: "dshl-peer-head", title: peer.url },
					h("span", { className: `dshl-dot ${dotClass}` }),
					h("span", { className: "dshl-peer-name" }, peer.name || state?.remoteName || peer.url),
					h("span", { className: "dshl-meta" }, phase === "online" ? `${sessions.length}` : phase === "loading" || phase === "idle" ? "…" : "×"),
					h(
						"button",
						{
							type: "button",
							className: "dshl-icon-btn",
							title: translate("remove"),
							onClick: (event) => {
								event.stopPropagation();
								onRemove();
							},
						},
						"✕",
					),
				),
				phase === "offline"
					? h("div", { className: "dshl-meta", style: { padding: "2px 6px" } }, `${translate("peer.offline")} · ${state.error || ""}`)
					: null,
				phase === "loading" || phase === "idle"
					? h("div", { className: "dshl-meta", style: { padding: "2px 6px" } }, translate("peer.loading"))
					: null,
				phase === "online" && sessions.length === 0
					? h("div", { className: "dshl-meta", style: { padding: "2px 6px" } }, translate("peer.noTasks"))
					: null,
				h(
					"div",
					{ className: "dshl-sessions" },
					sessions.map((session) =>
						h(SessionRow, {
							key: session.id,
							session,
							active: selected && selected.peerId === peer.id && selected.sessionId === session.id,
							onOpen: () => onOpen(session.id),
						}),
					),
				),
			);
		}

		function AddPeerForm(props) {
			const { onCancel, onSubmit } = props;
			const [draft, setDraft] = useState({ name: "", url: "", token: "" });
			const submit = () => {
				const url = draft.url.trim();
				const token = draft.token.trim();
				if (url.length === 0 || token.length === 0) return;
				onSubmit({
					name: draft.name.trim() || url.replace(/^https?:\/\//, ""),
					url: url.replace(/\/+$/, ""),
					token,
				});
			};
			const field = (key, label, placeholder) =>
				h(
					"div",
					{ className: "dshl-field" },
					h("label", null, label),
					h("input", {
						className: "dshl-input-text",
						value: draft[key],
						placeholder,
						onChange: (event) => setDraft({ ...draft, [key]: event.target.value }),
					}),
				);
			return h(
				"div",
				{ className: "dshl-form" },
				field("name", translate("form.name"), translate("form.name.ph")),
				field("url", translate("form.url"), translate("form.url.ph")),
				field("token", translate("form.token"), translate("form.token.ph")),
				h("div", { className: "dshl-meta" }, translate("form.hint")),
				h(
					"div",
					{ className: "dshl-row", style: { justifyContent: "flex-end" } },
					h("button", { type: "button", className: "dshl-btn", onClick: onCancel }, translate("cancel")),
					h("button", { type: "button", className: "dshl-btn primary", onClick: submit }, translate("save")),
				),
			);
		}

		function SelfCard(props) {
			const { self, error, loaded, showToken, onToggleToken } = props;
			const [copied, setCopied] = useState("");
			const copy = (label, value) => {
				if (copyText(value)) {
					setCopied(label);
					setTimeout(() => setCopied(""), 1200);
				}
			};
			if (!loaded) return h("div", { className: "dshl-self" }, h("div", { className: "dshl-meta" }, "…"));
			if (!self) {
				return h(
					"div",
					{ className: "dshl-self" },
					h("div", { className: "dshl-self-title" }, translate("self.title")),
					h("div", { className: "dshl-meta" }, error || translate("self.loopback")),
				);
			}
			const addresses = Array.isArray(self.addresses) ? self.addresses : [];
			const port = self.peer?.port || self.bridge?.port;
			const token = self.token || "";
			return h(
				"div",
				{ className: "dshl-self" },
				h("div", { className: "dshl-self-title" }, translate("self.title")),
				self.bridge && self.bridge.listening === false
					? h("div", { className: "dshl-meta" }, `${translate("self.off")} · ${self.bridge.error || translate("self.offHint")}`)
					: null,
				h(
					"div",
					{ className: "dshl-self-row" },
					h("span", { className: "dshl-meta" }, translate("self.name")),
					h("code", null, self.peer?.name || ""),
				),
				addresses.length === 0
					? h("div", { className: "dshl-meta" }, translate("self.noAddress"))
					: addresses.slice(0, 4).map((entry, index) => {
						const url = `http://${entry.address}:${port}`;
						return h(
							"div",
							{ className: "dshl-self-row", key: `${entry.address}-${index}` },
							entry.scope === "zerotier" ? h("span", { className: "dshl-badge" }, "ZeroTier") : null,
							h("code", { title: entry.interface }, url),
							h("button", { type: "button", className: "dshl-icon-btn", title: translate("self.copy"), onClick: () => copy(url, url) },
								copied === url ? "✓" : "⧉"),
						);
					}),
				h(
					"div",
					{ className: "dshl-self-row" },
					h("span", { className: "dshl-meta" }, translate("self.token")),
					h("code", { title: token }, showToken ? token : `${token.slice(0, 6)}••••••${token.slice(-4)}`),
					h(
						"button",
						{ type: "button", className: "dshl-icon-btn", onClick: onToggleToken },
						showToken ? translate("self.hideToken") : translate("self.showToken"),
					),
					h(
						"button",
						{ type: "button", className: "dshl-icon-btn", title: translate("self.copy"), onClick: () => copy("token", token) },
						copied === "token" ? "✓" : "⧉",
					),
				),
			);
		}

		function TranscriptItem(props) {
			const { item } = props;
			switch (item.kind) {
				case "user":
					return h("div", { className: "dshl-user" }, item.text);
				case "assistant":
					return h("div", { className: "dshl-assistant" }, item.text);
				case "context":
					return h("div", { className: "dshl-context" }, `${translate("role.context")} · ${item.text}`);
				case "note":
					return h("div", { className: `dshl-note ${item.tone || ""}` }, item.text);
				case "error":
					return h("div", { className: "dshl-error" }, item.text);
				case "title":
					return h("div", { className: "dshl-note" }, `— ${item.text} —`);
				case "tool-call":
					return h(
						"details",
						{ className: "dshl-tool" },
						h(
							"summary",
							null,
							h("span", { className: "dshl-meta" }, "▸"),
							h("span", { className: "dshl-tool-name" }, item.name),
							h("span", { className: "dshl-meta" }, item.args ? item.args.replace(/\s+/g, " ").slice(0, 90) : translate("tool.call")),
						),
						h("pre", null, item.args || ""),
					);
				case "tool-result":
					return h(
						"details",
						{ className: `dshl-tool${item.ok ? "" : " bad"}` },
						h(
							"summary",
							null,
							h("span", { className: "dshl-meta" }, "↳"),
							h("span", { className: "dshl-tool-name" }, item.ok ? translate("tool.result") : translate("tool.failed")),
							h("span", { className: "dshl-meta" }, (item.text || "").replace(/\s+/g, " ").slice(0, 110)),
						),
						h("pre", null, item.text || ""),
					);
				default:
					return null;
			}
		}

		function ChatPane(props) {
			const { peer, selected, transcript, draft, sending, note, onDraft, onSend, onCancel, onClose, onRefresh } = props;
			const flowRef = useRef(null);
			const stickRef = useRef(true);
			const items = transcript?.items || [];

			useEffect(() => {
				const node = flowRef.current;
				if (!node) return;
				if (stickRef.current) node.scrollTop = node.scrollHeight;
			}, [items.length, transcript?.running]);

			useEffect(() => {
				stickRef.current = true;
			}, [selected?.sessionId]);

			const onScroll = (event) => {
				const node = event.currentTarget;
				stickRef.current = node.scrollHeight - node.scrollTop - node.clientHeight < 48;
			};

			const title = transcript?.title || (transcript?.key ? `#${shortId(selected.sessionId)}` : "");
			const running = transcript?.running === true;

			return h(
				"div",
				{ className: "dshl-main" },
				h(
					"div",
					{ className: "dshl-chat-head" },
					h(
						"div",
						{ style: { minWidth: 0 } },
						h("div", { className: "dshl-chat-title" }, title),
						h(
							"div",
							{ className: "dshl-chat-sub" },
							`${peer?.name || ""} · ${running ? translate("chat.running") : translate("chat.idle")}${selected?.sessionId ? ` · ${shortId(selected.sessionId)}` : ""}`,
						),
					),
					h("div", { className: "dshl-grow" }),
					running
						? h("button", { type: "button", className: "dshl-btn danger", onClick: onCancel }, translate("chat.stop"))
						: null,
					h("button", { type: "button", className: "dshl-btn", onClick: onRefresh }, translate("refresh")),
					h("button", { type: "button", className: "dshl-btn", onClick: onClose }, translate("close")),
				),
				h(
					"div",
					{ className: "dshl-scroll-body", onScroll, ref: flowRef },
					h(
						"div",
						{ className: "dshl-flow" },
						transcript?.truncated ? h("div", { className: "dshl-note" }, translate("chat.truncated")) : null,
						transcript?.phase === "loading" && items.length === 0
							? h("div", { className: "dshl-note" }, translate("chat.loading"))
							: null,
						transcript?.phase === "error"
							? h("div", { className: "dshl-error" }, `${translate("error.prefix")}: ${transcript.error}`)
							: null,
						items.length === 0 && transcript?.phase === "ready"
							? h("div", { className: "dshl-note" }, translate("chat.empty"))
							: null,
						items.filter((item) => item.kind !== "title").map((item) => h(TranscriptItem, { key: `${item.kind}-${item.seq}`, item })),
						running ? h("div", { className: "dshl-note" }, `${translate("chat.running")}…`) : null,
						note ? h("div", { className: "dshl-error", style: { marginTop: 8 } }, note) : null,
					),
				),
				h(
					"div",
					{ className: "dshl-composer" },
					h(
						"div",
						{ className: "dshl-composer-inner" },
						h("textarea", {
							className: "dshl-input",
							rows: 1,
							value: draft,
							placeholder: translate("chat.placeholder"),
							onChange: (event) => onDraft(event.target.value),
							onKeyDown: (event) => {
								if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent?.isComposing) {
									event.preventDefault();
									onSend();
								}
							},
						}),
						h(
							"button",
							{
								type: "button",
								className: "dshl-btn primary",
								disabled: sending || draft.trim().length === 0,
								onClick: onSend,
							},
							sending ? translate("chat.sending") : translate("chat.send"),
						),
					),
				),
			);
		}

		function PeerLinkPage() {
			const state = useStore();
			usePolling(state.active === true);

			const [booted, setBooted] = useState(false);

			useEffect(() => {
				if (booted) return;
				setBooted(true);
				void loadSelf();
				for (const peer of store.peers) void refreshPeer(peer, { quiet: false });
				if (store.selected && findPeer(store.selected.peerId)) void pullTranscript(true);
			}, [booted]);

			useEffect(() => {
				const onVisible = () => {
					if (document.visibilityState === "visible") {
						for (const peer of store.peers) void refreshPeer(peer, { quiet: true });
					}
				};
				document.addEventListener("visibilitychange", onVisible);
				return () => document.removeEventListener("visibilitychange", onVisible);
			}, []);

			const onAdd = (peer) => {
				const entry = { id: `peer-${Math.random().toString(36).slice(2, 9)}`, ...peer };
				const peers = [...store.peers, entry];
				store.peers = peers;
				persistPeers();
				patch({ adding: false, peers });
				void refreshPeer(entry, { quiet: false });
			};

			const onRemove = (peer) => {
				if (typeof window.confirm === "function" && !window.confirm(translate("confirm.remove"))) return;
				const peers = store.peers.filter((item) => item.id !== peer.id);
				store.peers = peers;
				persistPeers();
				const selected = store.selected && store.selected.peerId === peer.id ? null : store.selected;
				patch({ peers, selected, transcript: selected ? store.transcript : null });
				persistSelected();
			};

			const onOpen = (peer, sessionId) => {
				void openSession(peer, sessionId);
			};

			const closeSession = () => {
				patch({ selected: null, transcript: null });
				persistSelected();
			};

			const selectedPeer = state.selected ? findPeer(state.selected.peerId) : null;

			return h(
				"div",
				{ className: "dshl-root" },
				h(
					"div",
					{ className: "dshl-side" },
					h(
						"div",
						{ className: "dshl-side-head" },
						h("span", { className: "dshl-side-title" }, translate("title")),
						h(
							"button",
							{
								type: "button",
								className: "dshl-icon-btn",
								title: translate("refresh"),
								onClick: () => {
									void loadSelf();
									for (const peer of store.peers) void refreshPeer(peer, { quiet: false });
								},
							},
							"⟳",
						),
						h(
							"button",
							{
								type: "button",
								className: "dshl-icon-btn",
								title: translate("add"),
								onClick: () => patch({ adding: !store.adding }),
							},
							"+",
						),
					),
					h(
						"div",
						{ className: "dshl-scroll" },
						state.adding
							? h(AddPeerForm, { onCancel: () => patch({ adding: false }), onSubmit: onAdd })
							: null,
						state.peers.length === 0
							? h(
									"div",
									{ style: { padding: "6px 4px" } },
									h("div", { className: "dshl-peer-name" }, translate("empty.title")),
									h("div", { className: "dshl-meta", style: { marginTop: 4, lineHeight: 1.6 } }, translate("empty.body")),
								)
							: state.peers.map((peer) =>
									h(PeerGroup, {
										key: peer.id,
										peer,
										state: state.peerState[peer.id],
										selected: state.selected,
										onOpen: (sessionId) => onOpen(peer, sessionId),
										onRemove: () => onRemove(peer),
									}),
								),
						h(SelfCard, {
							self: state.self,
							error: state.selfError,
							loaded: state.selfLoaded,
							showToken: state.showToken,
							onToggleToken: () => patch({ showToken: !store.showToken }),
						}),
					),
				),
				state.selected && selectedPeer
					? h(ChatPane, {
							peer: selectedPeer,
							selected: state.selected,
							transcript: state.transcript,
							draft: state.draft,
							sending: state.sending,
							note: state.note,
							onDraft: (value) => patch({ draft: value }),
							onSend: () => void sendPrompt(),
							onCancel: () => void cancelTurn(),
							onClose: closeSession,
							onRefresh: () => void pullTranscript(true),
						})
					: h(
							"div",
							{ className: "dshl-welcome" },
							h("b", null, translate("welcome.title")),
							h("div", null, translate("welcome.body")),
						),
			);
		}

		/* ------------------------------------------------------------ 接线 */

		function apply(ctx) {
			translate = ctx.locale.bind(NS);
			ctx.effect(() => ctx.locale.register(NS, { zh, en }), "dsh-peerlink: dictionaries");
			ctx.effect(installStyles, "dsh-peerlink: styles");

			ctx.slots.inject("sidebar.panellist", () =>
				ctx.slots.register(
					{
						name: "sidebar.panellist",
						id: PANEL_ID,
						order: 20,
						locale: NS,
						label: () => translate("panel.title"),
					},
					PanelIcon,
				),
			);

			ctx.slots.inject("main", () =>
				ctx.slots.register(
					{
						name: "main",
						key: PANEL_ID,
						locale: NS,
					},
					PeerLinkPage,
				),
			);

			// 面板可见性：只在联机区被选中时轮询。
			ctx.effect(() => {
				const layout = ctx.layout;
				if (!layout || !layout.panelInfo) return () => {};
				const sync = () => {
					const snapshot = layout.panelInfo.getSnapshot ? layout.panelInfo.getSnapshot() : null;
					const next = snapshot?.activePanelId === PANEL_ID;
					if (next !== store.active) {
						store.active = next;
						emit();
					}
				};
				sync();
				const unsubscribe = layout.panelInfo.subscribe ? layout.panelInfo.subscribe(sync) : () => {};
				return () => {
					try {
						unsubscribe();
					} catch {
						/* ignore */
					}
				};
			}, "dsh-peerlink: panel visibility");
		}

		exports.name = name;
		exports.inject = inject;
		exports.apply = apply;
		exports.__internals = { store, peerApi, peersUrl };
		return module.exports;
	},
});
