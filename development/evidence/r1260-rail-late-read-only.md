# R1260 铁路/高铁/已捕获旧行程原出站迟回执自动只读恢复

现行官方 R1260 真实 entry SHA 50367d898220a616a9f016aa5f6bb1bf1af66e414903c12aa1c1d227b23e8724，真实 session SHA 999851e743676f2434096668991f8e04d6ad48eaacc75ff15594625b64e4dd2a。现行实际 source `readLinkLandingReceipt` 在正确 rail/HSR/legacy 两次原 same outside/seq/ground 仍抛普通 Error（而普通公交/有轨/渡轮抛 OrdinaryLandingPending）；`travel` catch 仅在普通pending或HTTP传输故障才保存原只读恢复标记。原ACK慢并迟真实提交时，铁路原地面实际已结算，但页面没有可自动恢复的同原owner候选。此问题不代表原票失效，不改变路线或旧档。

原服务 source owner-scene.mjs 0d43662ebbd8e3f7d58d3557ef687670fb8ae773 的 explicit noncommit **明确仅** bus/tram/ferry/相应民航特例，不包含普铁、高铁、legacy；原 links/host.mjs ae875545b62de4784e31fdf9ae3609e27005dfed ACK仅原 outside/实际signed clear gate，trip=null、settled=true；原 legacy-step.mjs Git blob1186e1c5319bad98edfc040c15ed954fbb6fa906 仅在原已认证旧已上车、已到达原班次的真实 captured exit 同原出口 clearance 后 `trip:null,land:[...end],reply:{settled:true}`，无新票。原D1 scope/revision/seq/原完整state_json及ground CAS不变。本项保留原服务真实证据，不产生第二个owner或新费用。

仅捕获原正式已付费/免付铁路和高铁的 exact receipt id/mode/run/金额/line、原始leg origin/destination street & siteId、实际 entered/boarded/alighted/exitMs及非取消，或原已有 capturedLegacyExit + sameCapturedLegacyExit/Visit（包括原已到达的旧地铁/铁路），同真实 ground district/motion/seq/point。先保留本次原ACK的只读恢复标记（无 originalAck、notCommitted:false、continuationUsed:true、railReadOnly:true）。初次正常 ACK 仍立即只读原 owner，不增加人为 heartbeat 等待；若隐藏或网络迟/同原未提交，原标记留待现有 foreground 自动恢复。两个原 same outside 实读及合法单调原clock/nowMs后允许内部 OrdinaryLandingPending，**不携带 originalPaidOutside**；即使假/异类证明混入，railReadOnly 也禁止任何自动再POST。真实已提交的原 link seq+1、ground seq+1、原准确门点、同签图role、无 locationPending 及有效 motionMs才确认实际原回执；与原地面/镜像在 #2643 的共享 `restore` 可选同步callback同一段安装。外来故障、角色/地面/镜像变化、背景、错误门/票/clock不覆盖。原 rail/legacy 未提交若永不产生真实回执，仍只读保原状态，不假称成功、不补发，不改权属。

母版本 #2649 V2 exact afb235d5432004764d1e6134b555357422937e2c 已 source merge 968887d1a7c789de6cd534475489a451b328bac8，packed 7733a6e1db662f14540e09f32528425764e758a8d6ba08aee0ea0020fff60082。本独立三叶候选 fbeecbbef4cb1368e0244de7beb54f8eb6165a92643df91d7924043cd7d3d714，2915148 B：
- session: 8ac1421d9b8e08b18f37b2c26332e0e1c837a9ccdb1647a3ee48daa088df5ad7→1db758ecb134f577d02da72950bff172eeca04176c9898918dc73bfa978fad06, 181376→186595B
- game: 43113ff7025aad5080ff1cc48e35370681b9bf685d2a637fef929b578c49a82c→c00d9de9bd83b9dddf58fcc73f4b5771a1ae765808845c2cc70d9ea6579b37e7, 61728→61762B
- city: a1b421427e79a38bf02500d2c6c267775886d75694397c6b79d5632d6473e7f3→c82c5c0c7473066cda77537ecb19be6af21fb03866266d5c58525d997e886b13, 961626→961694B
实际原源逆可恢复；2次stage结果完全相同，原R1260非父/篡改父2拒绝，4 syntax、3 leaf完整cache通过。24纯抽取原判定（普铁/高铁/legacy rail,hsr,metro仅read-only pending；bus/tram/ferry保原negative proof；无票/票变/门变/legacy phase/time/ground/seq/clock/now变/首读 transient/取消/held不授；暂停只读仍可；真实settled可恢复）通过。12初次ACK marker/即时只读守卫分支（正常立即settled、未知/hidden/转background、foreign/map临时保持、换地面/其他scene/错误request/unreviewed/非rail不改）通过。7只读恢复（late-settled正常，pending/伪negative proof/foreign/background/rewound ground/历史pending不写不宣成功）通过。本次是原现役源的静态条件与压缩字节核验，未运行任何游戏/实乘/签图/生产数据/部署。与 #2646 建筑独立源按原同 seam 叠加，不覆盖其原成果。

## V2 原已提交铁路回执目的地区窗口瞬时被替换

仅本人本次 railReadOnly 原候选、same scope/current() 仍真时，原 restore 的精确 `actor map window superseded` 不退休标记，保留只读等待真实同门回执；旧其它mode不扩、foreign不清、损坏签图不宽免。四纯分支（同rail窗口保留/其它mode退休/foreign不碰/损坏退休）实过。V2 packed fbeecbbef4cb1368e0244de7beb54f8eb6165a92643df91d7924043cd7d3d714 2915148B，4 syntax/3 leaf cache完整/逆原字节、2相同结果/2错误父拒绝；无实际游戏运行。
