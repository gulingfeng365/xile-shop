# R1260 建筑转场已提交后地图下载失败：原位 read-only 恢复（源码）
实际官网部署 028236cb… / 8403e42f… 100% 所有三浏览器 gzip 原叶从正式 Worker entry 读回解压核 SHA，未登录、未执行游戏、未写数据库。
 
## 首次实际源码失败
`write(enter/exit/level)` 唯一原 POST 可能已经完成。其 `restore(reply)` 需要原签图目标 lot 和 exterior world window；后续原 `linkLandingRead.transient` 只识别原owner GET fetch，不识别目标地图传输失败或已验证窗口被 supersede。初次 catch 亦只在 building 已成功加载且 owner GET失败/原 pending时保存 buildingFault。于是即使原同一角色合法进门、退门、换层已提交，地图下载异常仍会丢恢复候选，或者后续恢复直接 retire。主站已有 `city2d.js reviewedSceneReader/holdRebuildFrame`（实际原leaf acf96f51…）调用 recoverBuildingFault，绑定真 society visual scope / frame 可见 / 原 session，400ms→8s自动退避。game context.halt 已接入。问题是**候选丢失**，不是没有已有轮询。不新增第二个 scheduler，不触共享 host 的 native arrival/metro/普通行走机制。
 
## 最小改动
- 唯一 POST 后保存原 request + same object 原 saved/seq、真实本机物理位置、原 floor/lot/door/level（含原 floor 本地 pose 精确等同）、原已选建筑和授权展示集合。若 enter 的原目标 shard 下载短暂失败，保留已发送 request.door，不猜楼；之后仅按原签 pin 重读同一已选门，不重新提交或改选建筑。
- 原 signed map 传输 408/429/500/502/503/504 或已核窗口 superseded 可保候选；同一原真实 owner GET 继续由既有 `readBuildingSceneReceipt` 核原单 seq+1、exact enter/exit/level 物理落点、同 life/scene、无在途/停车权。旧原 head 未变仍是 pending，不构造任何失败或成功回执。
- 每一 await 后及 `restore` 最终 commit 之前守原本地状态指针/坐标/scene/楼层/lot/pin、原 foreground 和当前候选；实际原 GET 使用原 verifiedMovementRead。旧异步响应不能越过角色/场景/新 map pin，current false 保留原记录不替换。无效 digest、真实权限/角色变化、未核原楼或其他业务状态不作临时重试；按原身份/权限守卫结束。普通 move/save/已确认定位、车场/地铁/公交与现有原事务不改。
- 真实未知建筑转场仍保留原已知画面，等待原 owner 和签图，不制造新场景，也不允许在其上伪造正式移动/访问；这不改变普通同场景位置同步的现有本地物理走动。旧建筑记录未被清空或移到出生点。待恢复仅原自动后台 GET，不要求手动重核/重载。
 
## 可复核结果
R1260 原 session leaf `999851e743676f2434096668991f8e04d6ad48eaacc75ff15594625b64e4dd2a` → 独立候选 `0f9f0f13410a13179b8db26373162b19e9facc0885795a4f9d1ce10d9a4f0a2f`，3个唯一 exact anchor、全叶逆回、实际 Node 语法通过。源 Git exact 完整 Node 语法亦通过（140483B sha71a9d7c1…）。静态源码 seam/异步 mock 测试10/10（地图读取异常、冷门不丢、晚原door查询与新life、晚原receipt与新场景、错life、目标签图异常、superseded、真实digest拒绝、晚恢复与新pin、同一候选重复GET成功、室内实际floor/point守卫），没有运行游戏。 
独立 cache链仅 query suffix：game 1处 session import / city2d原 normal+retry 2处 game import，候选 game `9490e4df038d34ad013ec7acb1b247c86be102aaa387942e0cdf0eb5c0b465a2` / city2d `50245267a7cce99e2889ec2f5916c4e813e026ffa14dc09a169d1a64d92a0ddd`，actual Node 源检查及逆回均通过。根统一合并共享叶时按最终语义哈希更新缓存，不使用重复独立源或覆盖其他候选。此 PR 只改 semantic session Git source，独立 cache chain 与真实 packed spans 在 JSON 供发布持有人组合。未构建完整 Worker entry、未部署、未官网接受；实际地图权威与数据保持不变。
