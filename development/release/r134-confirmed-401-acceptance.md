# R134：同一正式地图主 GET 的明确 401

只认可正式地图主公开读接口 `GET /api/world/society`（nation-63 模式）的明确 401。下一次地图帧检查撤回旧街景、停原导航，并提示重新打开地图。同页随后重新认证也不恢复旧场景。主 POST、装备前台读以及 403/超时不是新门禁触发源；这些路径原有拒绝照旧。不增加 API、轮询、账号动作或存档删除。

## 分步上线边界

这仍是成套的两个前端资源。只更新其中一个时，旧 provider 没有新内部 getter，或旧 map 不读新 getter，均不应白屏，但**没有新版 401 撤屏保证**。四种原/新组合在源码隔离复验中同 scope 均可画；只有新 map + 新 society 在主 GET 401 后撤屏，不是所有资源强原子。旧打开页亦不能算新版。

## 本地可逆构建

```sh
python development/release/prepare-r134-confirmed-401.py R134-worker.mjs
python development/release/prepare-r134-confirmed-401.py R134-worker.mjs --out candidate.mjs
python development/release/prepare-r134-confirmed-401.py R134-worker.mjs --rollback-from candidate.mjs --out restored-r134.mjs
cmp R134-worker.mjs restored-r134.mjs
```

完整 Worker 只认固定 R134 SHA-256。作用域只有 `/city2d.js` 和 `/city2d-society.js`，原压缩资源逐字回退。现有证据是正式 Git / R132 发布源码的锚命中、逆向相等，以及合成 Worker 的配方往返；没有完整原 Worker 时不声称已打包。

## 官网自然验收先决条件

- 只使用已经合法打开并绘出普通地图的 QA 会话。会话没有自然过期或明确收到**主 GET 401**，就保留待验。不要人为退出登录、清会话、改权限、短改 TTL 或构造正式拒绝。
- 选择普通 QA 本来就可走的位置；尽量避免正在当班、任职动作、车上和打开城市面板，以使既有 GET 轮询有机会发生。不重登或发付费操作；只观察既有读请求。
- 记录同一地图实例和两个已加载的候选资源、发生的真实只读 401（仅状态，勿记 Cookie、会话标识、UID/CID），之后观察下一可画帧：旧画面被加载遮罩盖回，原导航停止，提示重新打开地图。若此前未画、遇 403/超时、或只从旧混配页看到没有撤屏，不算通过。若用户自行重新登录，另验证同一旧页面不恢复原画面；该验证不是主动要求登出/登录。
