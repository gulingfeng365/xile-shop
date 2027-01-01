# R1247 正式街景诊断与现代前缀显示（两个独立源码候选）
实际官网 R1247 Worker version `e543896f-5f4d-46c9-9725-52207fc1250b` 100% 流量，实际 Cloudflare read-only module manifest 72/72 与 #2374 canonical candidate 精确一致。由已验证 R1245 typed source 与 #2374 compact patch 在本地纯源码复原 canonical R1247 SHA `27c81a92346ac0e1d19bd6c493907ca113fe6438c8c5b29b9058f7efee73c156`，36,860,394B。这里只核代码制品，没有查询真实位置或其他身份数据。

## A. 服务器诊断（只改变一个模块）
`tools/compose-r1247-own-viewport-diagnostic-source.mjs` 复用 #2379 独立 source composer，要求完整72 module digests 与 canonical typed source 精确。只替换实际 local-scene runtime, 原 `4f87d45db7478d40ff63fdd1a98f37b870fe8a1e736cdd94b0cebdbf92fa67b2`→ `568f2bc297ed72c471f320a2c0914d1baf818746b04bda90efb41f13267e414a`，71 原模块 body 与72 原 header byte-exact、原 #2374 current owner 和所有 private scope 同一制品，无新增 module/route、权限/位置/业务写入变化。生成完整 typed candidate 36,861,525B SHA `cceff1e5c8e599302ec6b3c274879c2bd92484131fe4c3f8f8f8eb1b0c62a48d`。完整 Node static syntax exit0 与原完整逆向逐字恢复已验证。
真实自身合法 read response 仍原 `own-recent-viewport-unavailable` reason，新增固定类别 `viewportGate:{phase,check}`，无个人位置/CID/回执/时间数据；全值完全等价 avatar JSON 对比仅消除属性顺序差异，保留原状态、角色、实际位置、epoch/life proof、freshness、原 map gate。真实 QA6 具体失败检查仍未知，不能冒称此源码候选已修好或增加实际场景人数。

## B. 可选现代地图前缀 UI（与 A 分离）
实际 R1247 `world63-map296-entry.mjs` 现代 patched map 中有 `city2d.js` 引用原 `city2d-formal-local-scene-overlay.js`，overlay 文件本身只有 prior allowlist，没有 patched entry；原 actual `world63-map296-runtime.mjs` gM/w 资产处理按 modern prefix 先查 patched map，缺失才回落旧 Worker `/world63-assets`。原 fallback overlay raw SHA `1c4537586710e09d1d84b3e531f2ff0a8748efadb1b7e0f1841bf1e0a51ac5af` 的 rejected/label **只消费 reason、不消费 viewportGate**，现代页面因正常 fallback 仍显示 generic。另有 anonymous-current-street-overlay 属只读匿名模型投影，不是此次正式身份证据消费路径。

`tools/compose-r1247-modern-viewport-gate-display.mjs` 精确限定实际 R1247 Worker main 与 modern map entry digest，从既有真实 legacy fallback overlay 源制作一份 **仅 modern prefix** 的 patched asset override，原 Worker/旧入口/旧资产未改、原 prior allowlist 与签名 map bundle/pin 不改、不增加 fetch 或请求参数。现有 owner response 必须满足原固定 reason/source、writes=0、available false、entities/modelPlans 空，phase 仅 initial/final、check 只在固定白名单内。中文显示如“初次核验：近期街景定位样本暂未核验”“复核：角色连续性回执暂未核验”。拒绝任意原始错误文本、非枚举、身份/坐标/时间/证明及其他私有字段，不向用户展示任何额外业务权限。无新授予或本地位置锁定。
- modern entry SHA `f48e90d64d898927a56792f3eb9cbcddac342ec4261a5c84042b813e018cd655`→ `5c2af7cc92080daf15ba7967adad98f69e84b2447b0223192022d3f8642f82ed`，新 overlay raw SHA `65f84c999eccd8844593d368f2ba01e74cb6f822a8e7b2a1089481fbf4a414ce`，gzip SHA `30fa0813c36d673086c81cda25f997e82a60a7b1a7d2a9e31c17eb3f6fbddd74`。单独 client 候选完整 SHA `da52ba873177600efd1aca7abda626cafc7161aebc262484937ce0a50660c800`，36,870,881B；无 A 时仍通用错误文案。现代新 overlay 和完整 entry 均 Node static syntax exit0，exact inverse，旧 Worker byte-identical。
- 若统一发布者选择 A+B 两处不相交源码修改，完整 canonical candidate SHA `88df0c4c543f8dc6b41856d9e6a6184586d682ce880cbf042fa7517203b202ea`、36,872,012B，精确逆向逐字恢复 R1247。此时只 server scene 与 modern entry 两个模块改变；另外70 原模块原样保留。A 本身只有一个目标模块变更，B 不自动应用。

此源码已复核实际模块/全包哈希、完整静态语法与可逆性，未部署、占槽、操作 QA6、运行游戏或读实际个人记录。不变更 signed map 权限、角色、生产 D1 或 #2374 original current owner。官方验收仍由统一发布者在原真实 normal role scene 读取自身 fixed coarse diagnostic，定位第一失败，之后修真正原因；不得把 diagnostic 或 anonymous model 意向当作实际人物/已到岗。 

为避免与其他 modern entry 组覆盖，B 的 composer 单独返回 original-entry UTF16 edit `{start:671964,end:671975,before,after,beforeSha256,afterSha256}`（只替换 `"patched":{`），原 SHA `388030ef15cfda80991dced8fd63f87bd24dfd41deee59f92f868c6ebb957259`、替换 SHA `c6fdd5072c9bb62775e09aea6a10dcd64864f4f935b69c7fe270507f37961949`。由统一集成者与其他原坐标 edits 核实不相交后重新组装，不直接对改过的 entry 套旧 exact hash。A 的原 scene module UTF16 三处 `[1207575,1208094)`、`[1222554,1222651)`、`[1225151,1225249)`。

独立复审修正文案：无自身定位样本时，`street-foot-required` 不断言角色不在街面，显示“街面徒步状态暂未核验”；`presence-not-recent` 表述为“近期街景定位样本暂未核验”，不与位置保存混同。仅此两处中文变化，A 服务器候选未改。
