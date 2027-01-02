# R1260 地铁下车原列车 waiting 恢复（源码候选，未发布）

## 实际现役错误

2027-01-02 官方 Cloudflare active R1260 Worker version `8403e42f-dbdc-4eb3-81d8-2af93ff4113c`，原签图 `xl-map-02-05f56dbbb7a3b6f9ac5af2f9`。通过原官方内容读取、解压实际 `world63-map296-entry.mjs` 内 `city2d-rebuild-session.js`，本机现役原始 entry 与官方 GET SHA 完全一致。

- 原 entry SHA `50367d898220a616a9f016aa5f6bb1bf1af66e414903c12aa1c1d227b23e8724`。
- 现役 session SHA `999851e743676f2434096668991f8e04d6ad48eaacc75ff15594625b64e4dd2a`，166,028 bytes。
- 现役实码在下车 POST 未确认、原 owner 两次只读仍为相同 ride/seq 时设置 `metroAlightFault` 和全局 `fault`；自动恢复又明确 `if(!current()||state==='waiting')return false`，所以本次 POST 根本没有提交时，玩家无法再次正常点击下车。
- 现役实际 server runtime SHA `bfe1c8b48906de58c6fb66ba8af9b4d4e0bc6a7b6fe08406b57113b202609562`，2212509 bytes。原 server 包含同一 metro 序列不符 `if(M.seq!==v.seq)return o4("out-of-date")`，及原 D1 journey `seq=seq+1`、原 scope/revision/seq CAS。此候选完全不改原 server、票价、票卡、账户、收款或任何原位置 CAS。

## 最小修复

1. 只接受原 `metroAlightReceiptState` 已通过的同角色、签图、ground seq/point、原列车/站点/原完整 trip 与 ticket-seat proof 的合并 owner GET。原 still-waiting 是原列车仍合法的证明，不是下车成功或对迟 ACK 的否定。
2. 准备同一原列车镜像，并在 await 后核同 saved、owner、原 seq、其他 fault/候选、镜像原 active ground guard。若原镜像已经前进到更高 seq，不用旧 waiting 覆盖它。仅清理这次已核实的下车未知状态，**不调用 restore、不改地面坐标、不自动 POST、不称已下车**。恢复器返回 true 意味着原状态已核实并解除 overlay；触发动作则仍返回 false（未确认下车）。
3. 若迟 ACK 真实提交，原 passive active same-ground owner 校验观察到新 seq；若用户正常在目的站门开启时再次实际点击且旧 ACK 先提交，原 D1 CAS 拒旧 seq，新增的只读 out-of-date 确认会在原完整 proof 验真后接续平台。不会自动重发或产生重复收费。明确的业务拒绝仍保留原行程；对于可核实的迟提交真实 arrived 可安装原平台。
4. 与其他角色、其他在途行程、身份失效或不相符的 ground/ride proof 不得混合。没有对位置保存、普通步行、车辆、铁路/飞机或其他游戏功能新增任何门槛。

## 精确静态预检

| 叶文件 | 现役 SHA256 | 候选 SHA256 |
|---|---|---|
| session | `999851e743676f2434096668991f8e04d6ad48eaacc75ff15594625b64e4dd2a` | `910d9d3061ee09669a2135c744b3ca47f7fad5da135de93a4444052f89bcd8d2` |
| game | `8d21bc55d8717b7514c4202f2e4bfbaf771ae2ee0ac0a5bc25fe0021f6f5b6c7` | `ba41a7d1b22b3225dc3f5fa89a9ca150b60f351100d9fa2e21c78978a0ca6ee3` |
| city | `acf96f511108d7930749ecdf7174daaee00ee0c14e60213e3665917e0109e156` | `668a08c9888b1087fc940a92a48d8c816724b596a32a5d26bb6cd794c7dd83ae` |

- 1 个原 session 精确区块编辑，game 1 个缓存 pin，city 2 个缓存 pins；原完整 entry 可逆恢复逐字一致。
- 4 项 Node module syntax 检查通过（entry/session/game/city）；未执行游戏模块。
- 原三个压缩资源 deterministic repack，实际候选 entry SHA `c7013709b097c5240b89818a83a8798f481b7ce3dee41cce90d56f9985df9b3c`，2910032 bytes。原 entry 及叶 SHA 漂移和非唯一源锚均拒；实际 tampered base 负例拒绝。
- 同一原 entry 仅三个对应压缩 asset 槽被修改；其他所有原 module、原用户、定位、票款、世界状态均未写。
- 原正式 QA 后续：在既有专用正式角色完成原真实地铁候车、上车、正常下车与出站；若实际出现未知下车响应，核实相同原 ride/seq 的 GET 恢复正常乘车控制，不自动 POST、不跳原点、不假称下车。实际到站才接受原平台，出站位置仍走原 ground 双 CAS。尚未进行官网实操或发布，不能标为已验收。

源码工具：`tools/stage-r1260-metro-alight-waiting-owner.mjs`。没有另建或运行任何游戏环境。

## V2 独审整改

真实 `prepareMetro` 里的 `onGroundOwnerChange` 会在后台请求期间赋值“原地铁行程已在其他页面改变，请重新连接核对当前位置。”。V2 在 recover 开始**立即捕获原 fault**，current 判定在每次 awaited GET 前、返回后以及 prepare 后的安装均要求该 fault 仍是原值；异 fault、其他 recovery candidate、ground、owner 或失去前景均拒。提取实际源的 current 纯谓词及真实 foreign fault 文本的 6 项 source-only checks 通过（初始准入、foreign fault、candidate、ground、owner、后台均正确）。旧回执不能清除新的故障。候选重新对现役 entry 逐字组成，4 syntax、deterministic gzip、inverse、tampered base 拒绝均再次通过。
