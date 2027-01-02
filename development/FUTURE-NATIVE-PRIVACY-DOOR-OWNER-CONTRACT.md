# Future 卫生隔间隐私门：实际签图和当前原生owner前置合同（未启用）

适用于 #2680 原学校卫生间、#2673 原办公候选与后续实际卫生隔间，不是建门、赋权、记录儿童私有信息、正式设施运营或真实隐私安全验收。对应现役R1260原签图 `xl-map-02-05f56dbbb7a3b6f9ac5af2f9`（manifest `306a19c7…`）。真实原entry `50367d89…` 及其原map contract、services、interior、floor、session五个原叶SHA逐一核实；296/296原district真实raw字节和map manifest摘要实际核对，均无隐私隔间 `privacyDoors` 注册，原serviceFloor fixture只有kind/room/rect、原interior开口从结构墙推导、原floor native stops只有原exit/stairs/unit/room等，无实际隐私门stop。**当前可证正式签图privacy fixture门记录为0，实际native owner未绑定。** 不能在浏览器把未签候选绘制为正式门并开锁、关锁、占用/收费，或把原结构门和未签隔间关联成实际权限。

## Future 只读 review 架构

`tools/future-native-privacy-door-owner-contract.mjs` 是无writer、无DB/route/游戏挂载的未来原生owner对接合同。即使未来真实依赖均具备、源结构匹配，返回也始终 `formalWriteAuthorized=false`、`mayActivate=false`、`actualDoorOperation=null`。生产授权及原原子操作仍必须由未现存的正式原owner实现与授权验收。

### 必要真实来源与几何

1. 未来真正再签的全国map manifest必须含明确的 `xl-signed-privacy-stall-door-v1` schema；实际当前官方签图owner返回真实head、map pin、release digest、geometry epoch及registry revision。原manifest与district raw exact SHA/bytes必须匹配。未来district注册每扇唯一、稳定且经原签图实际核实的门ID、fixture ID、隔间ID、原楼栋/district/层/room ID，不接受客户端临时ID或用户提供的“已签”标签。当前没有上述schema和记录。
2. 物理记录绑定相同原楼层真实geometry digest及原owner实测geometry proof，原room/stall rect、唯一实际opening、closed leaf真实封闭位、open leaf真实保留位、bounded sweep、内外门前真实点同原room/原层。纯shape guard拒门跨墙/跨室、关闭形状不等开口、开启叶占据开口、sweep越界、多叶重叠/堵内外门前、虚拟ID或伪造room位置；真实现有map楼层owner还必须对closed/open/egress实际路径重新认证（不从几何标签推断）。
3. 原有actor合法楼层权限由真实当前认证motion/scene owner证明：同真实用户/CID/代际、epoch、当前位置源receipt/revision、scope revision、同原map/建筑及原楼层。只从实际服务端current snapshot取得位置/身份，禁止request提供actor、floor point或权限，不改变原房门floor admission。普通操作须原物理门前附近（1.5m）且原真实当前actor接近证明，多个屋/层不能用缓存scope替代。异步read后原身份、位置与实际release/registry再次相同才返回review。

### 隐私/应急及不冻结

- 外部普通open仅原门实际closed且unlocked、真实安全owner对同门revision及实际geometry提供vacant与sweepClear证明，且原楼层许可/门前证据均仍有效；外部不能锁门、不能凭庞大公共楼层scope开有人占用的隔间。inside close/lock必须真实已确认人在同原隔间内部、真实own-only和安全扫掠均通过，旧版本、未知、其他人在内等统一成不可用，不返回占用者是谁或任何私人活动细节。
- 内原真实合法角色在异步floor proof之后必须重新读取当前认证身份及实际signed head；若明确可读为不同UID/CID/代际/epoch/scene/原访问权限/scope、不同map head或已离开该隔间，拒绝给旧角色current advisory。若仍同一当前身份/层/头且真实较新motion仍在内部，open/unlock/egress可得到未来原owner“应急出门必须可用”的advisory。若读取暂缺、部分、抛错、较旧motion/同revision不同receipt或最多750ms短读gap，只可返回 conditional local-continuity advisory，标current身份/head未齐、不是当前权限。两种advisory均不调用他人占用或门状态读取，不以弱网/未知锁状态阻塞逃离。它不是锁释放、传送、位置改动或授权；未来实际owner必须保障当前本地合法身份连续、不因门或同步冻结普通角色移动、不要求手动重新核对位置。当前不存在实际门因此不虚称已经能出入。应急通路不能替代实际儿童安全、门锁应急硬件/政策或真实官网验收。
- 私有安全owner返回严格最小粗粒度proof（own-only/vacant、sweepClear、实际门/geometry/receipt/registry/revision摘要），任何多余私有字段即拒，在测试里额外getter从未读取。内部opaque one-use review capsule仅暂存自身context hash与门/安全CAS版本，不记录其他角色身份、轨迹、私人活动、使用时长或出入数据。无任何持久化journal。拒绝响应不含具体占用者、活动或内部状态。
- 真正未来原子事务必须重新确认原景/身份、签图几何、门当前revision及状态、实时安全proof，CAS 幂等，不能把review capsule或过期安全回执直接变成授权。无实际写入函数，consume只返回review-consumed-no-mutation。地图只读immutable几何索引最多缓存4个区，当前head变化即新键，明确上限（单区最多32,768条，超限须未来有证分片，而非静默跳过）；只用于明确门操作，不在移动/帧循环扫描，无新定时器。

## 实际证据及验收边界

8/8静态（1项真实当前R1260源/296个原district缺schema审核，7项明确schema-only占位输入，不使用实际玩家/儿童，不是假称future签图/实际owner）。原真实source absence、无绑定default、禁止客户端身份/位置、拒错误开口/ID/sweep，schema结构匹配仍无授权、一次性opaque capsule不可重用；外锁、占用不明、旧景、旧门revision、额外私有字段、篡改district均拒；内部应急advisory验证不读占用/门状态，定向验证async floor后真实可读身份/头变化拒绝，临时partial/timeout仅conditional，同身份新motion内部可继续，普通移动不冻结。所有正式门操作、实际开锁、儿童安全、实际现场无障碍等仍null，实际当前0正式新门。未来需实际签图schema、原生真实fixture/room/scene/motion owner、门碰撞与隐私门状态owner、原原子CAS实现、真正官网授权与安全验收，才能进入实际使用；本合同本身不能自动激活。

可复验：`XILE_R1260_ENTRY_FILE=<actual raw entry> XILE_ORIGINAL_MAP_ROOT=<actual original signed artifact root> node --test tools/future-native-privacy-door-owner-contract.test.mjs`；缺原真实输入则该项明确skip，不能冒充执行。证据 `development/evidence/r1260-future-privacy-door-owner-static.json`。无正式数据写、无签图、不运行隔离游戏、无部署。