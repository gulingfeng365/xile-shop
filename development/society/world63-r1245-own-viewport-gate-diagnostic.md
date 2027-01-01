# R1245 正式街景 own-viewport 拒绝诊断（源码候选）
实际官网 R1245 QA6 观察：legacy `/world63-assets/city2d.js` 正常公交下车、刷新位置已验证，但 HUD 持续“近期街景定位未确认”。本次只依据该公开观察和实际原 R1245 源码，未读取任何真实玩家位置/存档/身份记录，不断言是哪一个条件失败。

实际 canonical R1245 source `6d56801f19cd7260de98075cb9a7a325dfad60edcce9d1d111d3a5ad0f100a98`。实际 legacy city2d.js 本已加载 `city2d-formal-local-scene-overlay.js`，在 world63OwnerPlay、national、角色已绘制、正常 live、户外徒步等条件下读 `/api/world/world63/society?feed=formal-local-scene`。该 HUD 精确对应 server `own-recent-viewport-unavailable`。实际 packed `pop-formal-local-scene-runtime.mjs` `a6` 初次/末次均调用 `n6`/ `r6`，同一失败代码混淆多种情况：
- 原真实、自身认证的 presence/outfits 联读必须是 street、vehicle=0、安全整数地图坐标、seen≤8秒、非死亡； 
- 原 role CID/正整数 generation、非 suspended/custody、实际当前 frame/epoch；
- 原服务器 `onlineSince` 必须在当前 epoch 与当前 world cursor 范围，generation>1 须有实际 life.succeeded 事件 ≤onlineSince；
- 原 presence writer `cc` 通过真实服务器 avatar resolver 写入 outfit (非客户提供外形)，reader 以同源算法反核当前实际角色外形。原读核用了 JSON.stringify 顺序敏感比对，即使字段/值完全相同也可能因 JSON 字段顺序被错误拒绝。

这里没有要求 signed-modern 页面作为先决条件。原 `e6` 读取合法 own presence、n6/r6通过后才调用 j2 的既有实际 static map 验证。因此不能因 legacy 页面或成功位置回执就跳过任何 gate/伪造 map、scene、CID 或 life receipt；实际 `legacy` 已有原 heartbeat 路径。当前 QA 能确认有前述 generic 拒绝，但不能仅凭其确定失败在 seen、室内/车辆、角色、epoch、onlineSince、avatar 或 generation receipt 中哪项。特别是 bus 到站/刷新位置正确不证明另一个新鲜 street presence 数据已被核验。原角色/epoch/继承/权限严格保留。

## 候选
源 `world63-pop-formal-local-scene-feed.mjs` 对已存在的自有 scene 请求失败，仅增加粗粒度 `viewportGate:{phase:'initial'|'final',check:...}`，全部值为固定 enum，不含 UID/CID、地点、时间、状态、proof receipt、他人或私密数据；旧 `reason` 和 HUD 显示不改，旧 client 可忽略新增字段。粗类别为 street-foot-required/presence-not-recent/coordinate-unavailable/identity-unavailable/role-unavailable/world-frame-changed/presence-interval-invalid/avatar-unavailable/avatar-mismatch/life-receipt-unavailable。仅对自身原授权读响应返回，用于 root 正常官网实际 QA 识别第一失败步。缺证明依旧禁止场景，不伪造 presence，不增加新 endpoint/查询/权限。
同时将顺序敏感的 avatar JSON 比较改为**精确序列化键和值集合相同**的比较（不是外观年龄容差、不忽略字段、不跨代际），旧拒绝中仅 JSON 属性顺序不同的情况可正常通过；若实际值变化，仍拒绝。未推断 QA6 原错误就是字段顺序问题。其他角色、freshness、epoch、life proof、map 校验与最终复核保持原语义。

实际官方原完整 packed SHA `b9f1594e29a85f1250cc05cbc19d861c6fd66d14dcfe1ed52b79259768c7b395` → 独立候选 `a4c94877d16b6215aaf7d12cd621f54456526228a4e2dabcf977f5690eee94d7`；兼容 #2370 原 duty candidate `4f87d45db7478d40ff63fdd1a98f37b870fe8a1e736cdd94b0cebdbf92fa67b2` → 合并候选 `568f2bc297ed72c471f320a2c0914d1baf818746b04bda90efb41f13267e414a`。三处 exact marker 修改，正反逐字相同，两完整 packed 版本和 unminified feed Node 静态语法检查 exit0；未运行任何游戏或官网测试。#2374 已组装的 local scene module 可用第二路径独立源码复核，但正式统一发布须重新验全包 hash/候选/队列，不直接部署。真实修复完成与否取决于下一轮官网自身 `viewportGate` 证据；不得把候选预检当成实际人群可见。 
