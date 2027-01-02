# R1260 原下车/原车后真实步行尾迹不可重放与耐久移交

现役官方 R1260 true entry SHA 50367d898220a616a9f016aa5f6bb1bf1af66e414903c12aa1c1d227b23e8724，真实 session SHA 999851e743676f2434096668991f8e04d6ad48eaacc75ff15594625b64e4dd2a。实际解压函数 adoptNativeTail(anchor) 对旧 native 局部path做 `findIndex(p=>sameNativePoint(p,anchor))`，sameNativePoint 容差1单位；recoverNativeArrival 对任意正式 owner 新seq只要碰旧 path点，就能采用首次命中后的尾迹。当路径重访同点/另一个真实页已到过同一点（甚至更高seq）时，不知道哪个顶点的移动已真实提交却可能重放历史路径。原 adopt 在 `persistDraft()` 后无完整持久回读验证，completeNativeArrival 无条件清 native head及sealed chunks；sessionStorage故障、旧清除失败后刷新可能让旧native记录被再次当新路径或丢本机实际尾迹。

本项只改实际 native 私人本机尾迹移交，不改变原开车、车辆权属、停车CAS、地图/路权、原普通位置保存 owner、`ordinaryOutbox` 或 `persistDraft`（属独立普通owner负责人）。原真实取 owner 的 `verifiedMovementRead` 同 scope/pin/life、`recoverNativeArrival` 原正式 ground/seq/scene 检验、原车位 handoff正式 CAS、原普通步行速度/坐标/碰撞/业务规则全保留。

## 精确处理
- nativeTailPlan：原同未改变ground/base及真正本机原起点、或**本次内存已实际确认原停车**的真实 first seq+1/原门，可从实际 path[0]接续原未发步行尾；否则仅 first possible seq+1且原 owner点在本机路径有唯一exact命中（其它近重合或重复点一律不推断）。较高真实seq、非唯一旧轨迹、overflow、未知原观察不自动重发；真实 owner已在最终点无需发任何步行。旧未标版本的冷记录可能在旧版普通移交清除失败后残留，不自动提升成待发新动作；确实当前新原停车owner确认可继续。保留原已达本机观察和行走显示（原nativeArrivalCanWalk 控制不变），不把未知历史轨迹撞回原点。不虚报是否完成保存。
- 新实际观察标记 transferVersion:1，旧缓存不默默升级；transferShadow仅本机“已移交给普通owner、可能存在尝试”只读标记。先把该只读标记在同scope/life/pin原native head+sealed chunks**耐久写入并读回**，才交原未发真实尾给现有 ordinary owner；原已有尝试/不同draft不能被覆盖。按原persistDraft后，用实际ordinaryOutbox.read核原anchor seq/point/motion/district、完整request points+tail和未发draft，才删除原native head及chunks。若ordinary storage失败但native影子可靠，保持原耐久影子、内存解除native旧状态，普通owner可继续保存已真实走到的尾巴，不暂停人物；若两存储都不可用但无任何旧durable head，可继续内存真实路径；若仍有旧耐久未标head而标记本身无法持久化，保持原实际本机路径、背景重试，不派一个可能令旧档重复的提交。人物本机可行走。
- 冷启动：新shadow从不作为新未发移动。有合法当前同life ordinary已保存请求/尾迹时，原普通owner优先处理，native shadow inactive只保证据；无durable请求则保本机实际可观察路径、只读原owner，不能凭旧地方或某个已接受点重发。外来角色、场景、地图pin/头变化不覆盖。不做任何新真实ID、回执或停放。
- 仅已有真实saved checkpoint（非本机animation）在同owner当前、seq严格晚于shadow原anchor、实际完整坐标exact等于原最新点时，原forward advance的独立hook退休inactive shadow；active shadow走原恢复流程。不新增任何帧轮询、GET或POST。下一独立合法native出行先把仍存在的旧shadow exact raw+sealed chunks归档至原同life私有证据key，原head/readback/foreign均核实；不能用归档作业务路径。外来head不覆盖。原普通储存函数、原request类型、价格、票/车权、正式角色资产、正式时钟均不触。
- 两存储均失败且此前有真实耐久未标head时，不假称新正式保存，先保本机位移与原观察以免出现无法判定的重复旧提交；不是把地形或其他玩法规则当位置拒绝。

源码父 #2659 exact60760a852e36a9e683b49bd837620e4945178ee3 已 source merge543a2a5f1aadf2edd2968a4063f6d4c019493ad2，packed b3abb11063ccbf98849c26ae8c49f8934e1973951c657ae424a95615cf4c9fe8。候选 39c1f158fe54a32645f8aa1198657e48e10227790d09683c91862dd4c352148e, 2919840 B。三叶：
- session: b666c76dfb9e880244cf84561504d76ebef21364713ad6cee9a1d6d5bc7459ad→69d9d3a5b96a2392b60fe54e8f27aa44d40cff5407e9e55a0fcd9a67e5b718a6，194470→202780 B
- game: d03ef71d95ac64b83bb1302a50f43bc1ddeb8458acb7bf427ccf13c8453c9fe8→9687a36b89893aa217b4935cfc9b8fdeb5bec8bf6043c5da7e557358584c155b，61798→61836 B
- city: d0e0c25390f6ec02700be5bd10191b09c3cfa0ed22a87add97b5e7c74f590e13→7c85ad882840ef98332944cef5485f0c9856a33817ac01494f968815d6a9fff4，961766→961842 B
4 syntax、3 leaf cache完整、原整entry逆恢复 exact、2次实际stage逐字相同、原旧版本/篡改父2拒绝。14原提取anchor条件（明确原停车/重访/近重复/实际高seq/唯一精确/旧冷/不明shadow/实际最终点/overflow）；17原提取storage函数纯状态（原完整draft读回、普通存储失败、本机shadow marker失败旧head保留、两者空仍内存、旧attempt不覆盖、外来head不覆盖、原clear失败仍shadow、归档及missing active、冷shadow无outbox/有outbox/实际已到终点/真实partial但未知ACK不重发、旧native+真实ordinary、fresh native冷恢复、legacy冷只读、foreign scene保护）全部通过。本次只原官方source静态与纯条件，不运行任何游戏、生产账号、正式DB、签图或部署；须独立审查，并与独立普通owner及建筑候选按原语义span精确整合。
