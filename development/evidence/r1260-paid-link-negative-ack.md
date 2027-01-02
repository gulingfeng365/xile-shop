# R1260 原公交、有轨电车、渡轮已付费出站明确未提交后的单次原请求继续

现行官方 R1260 entry SHA 50367d898220a616a9f016aa5f6bb1bf1af66e414903c12aa1c1d227b23e8724；其真实解压 session 原字节 999851e743676f2434096668991f8e04d6ad48eaacc75ff15594625b64e4dd2a。原 `travel(link,ack)` 实际验证同 owner scope/pin/seq 的 409 `landing-not-committed`，并将 notCommitted 真值保存到 linkLandingFault；原 recoverLinkLandingFault 永远只读，不消费此明确未提交的原证明。两次 GET 均确证同原出口未提交时原有效行程不能出站。

原 owner-scene.mjs Git blob 0d43662ebbd8e3f7d58d3557ef687670fb8ae773：`ordinaryLandingProof` 原服务只准确已付费公交、有轨、渡轮（非legacy、非取消、同 receipt/run、原outdoor、无人被错误占用、非暂停）且真实原 link/ground CAS 返回 false 后，服务内部一次重开、再次 false 才返回原 JSON scope/pin/seq 的 `landing-not-committed`；未知结果不授予。原 links/host.mjs Git blob ae875545b62de4784e31fdf9ae3609e27005dfed 的 ACK 对同真实 outside/clear gate/seq 核验，原 trip=null、settled=true，车票付款在独立 board，不是 ACK。原正式 server runtime SHA bfe1c8b48906de58c6fb66ba8af9b4d4e0bc6a7b6fe08406b57113b202609562 的原 D1 scope/revision/seq/state_json CAS 不变。本次无服务器修改。

仅明确原 notCommitted 409 及完全两字段 {id:'ack',seq:同原} 在同原角色/ground/镜像/故障时标记本次单次继续（unknown/legacy/rail/HSR/取消、其他动作完全无此权）。等待原前景自动恢复；先两次真实原合并owner GET，都核同原地面 district/motion/point/seq、原外部门、原 before/after同票/金额/run/mode/site/路线/原时间，未暂停单调原clock、当前实读 link nowMs；原同签图 destination window 到位后再两次真实新读，任何已经真实提交的 dual receipt 只安装真实完成、绝不发第二次 ACK。若两轮均精确未提交，只有本次候选一次原同seq ACK；消费标记先于 POST，任何返回/拒绝/未知后均只读真实 owner ground+link seq+1 同门。无原明确证明、外来故障、换scene/life、背景或地图无效均不写。恢复时原地面及镜像在原 restore 的同期 callback 中一并完成；无真实双回执不成功。其他调用不改原 restore；普通玩家移动/存档、铁路、高铁、飞机、原车票、世界时钟、权限均不扩大，不确认任何测试号已乘。

源父必须为 #2643 V4 d4cb8c18b9f50d0dbdfc58983100f16e84cd85f6 的精确候选 4764b302a1596ecf19c058a8fe7131a44df37707af40934445c2a186ed2ff0b3，并依赖 #2636 V2 源已合。候选 7733a6e1db662f14540e09f32528425764e758a8d6ba08aee0ea0020fff60082 / 2913828B。叶：
- session: 34574e81f4f2ba59d0710f6e50e18047573084d22ae178f4eded5774a0b2ce0a → 8ac1421d9b8e08b18f37b2c26332e0e1c837a9ccdb1647a3ee48daa088df5ad7, 176401 → 181376B
- game: be0f0d1deb309634f793d629381f2486e52e27dba9fb17b31998d2280a5dcc86 → 43113ff7025aad5080ff1cc48e35370681b9bf685d2a637fef929b578c49a82c, 61692 → 61728B
- city: 7108b082715a23bc8f5f039813ce81155bed00081da58a369b0ac4d3026829a6 → a1b421427e79a38bf02500d2c6c267775886d75694397c6b79d5632d6473e7f3, 961554 → 961626B
原 metro helper 不变；game→session一、city→game二处cache完整，原整entry逆复核 exact、2次gzip结果相同，旧父/篡改父2个拒绝、4 syntax全部通过。20抽取真实原双读条件 cases：bus/tram/ferry可证明，rail/hsr、首读暂时失败、金额/票/车次/地面motion/区/seq/door/pin变化、取消、legacy、暂停/clock回拨/now回拨/held拒；真实已结算返回。11抽取原恢复源分支：明确negative仅一次；unknown/legacy/已用/foreign/背景/换镜/新读已结算/旧clock/暂停无POST；继续结果未知后再尝试仍最多一次原请求。均纯源码条件检查，不是另建游戏运行环境或官网实乘。本次只源码，不部署、签图或操作正式账号。

## V2 只换已审地铁原父与共享restore接线
#2643 V4仅其真实冷地图暂时失败保留marker增量（exact parent4764b302…），本项原双证明/单次原ACK逻辑字节不变；不重命名共享restore可选回调，保持与其他正式source候选的同一同步接线。精确新packed 7733a6e1db662f14540e09f32528425764e758a8d6ba08aee0ea0020fff60082 2913828 B，实际四语法、三叶cache与完整逆验证；原20+11纯条件照旧。