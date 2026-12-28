# #1010 夜校志愿教师交互补齐（R850）
基线：现役 R850 100% d4aa88ac-1245-489f-9188-4ae794feb1ec；integration df9f7d64ef055fa51ee71226381734b749f8b79e；实际原 society SHA256 d177396e343c0e3e5a27262b76c7c0f70226b2db3229360846ab16239f391407。
独立补充：旧 #1010 不整包合并；本轮不修改 #1432 或 #1118/#1213、不改任何 owner、账本、身份、权限、技能证书、正式数据或工资。
实际缺陷：现役夜校已有 VA 正式动作 tutor，项目未结束、每人仅一次且体力>=10，教育从业或当前职业培训资格；原 UI 只对 volunteer 特化，tutor 可进入共享繁忙队列，切号/切城/换场景后旧卡动作仍可能排队送达，体力不足仍显示可点。
修改：独立精确 pin composer。沿用既有 tutor POST 和 sync 原请求/幂等语义；当前本人 scope/CID/gen/项目、城、前台、页面、scene/traffic、必要资格状态均匹配；busy/队列/切换拒绝提交；一个点击中的重复点击拒绝；未确认响应不自动重试，仅同一 scope/CID/gen 和同一原 payload 的明确再次点击，刷新仅 GET；不足10体力禁用；刷新以 owner 返回 volunteered 为准，不冒称报名动作类型或证书。其它项目按钮及共享同步器字节不动。
正式 R850 完整 ESM 语法通过，候选 society SHA256 3cbc5c50eebdb8a45a23cc505b8b698e08bbe5eb008dd9309440be3e8c5c309a，三处锚点、逆变换精确恢复。之前四玩法组合候选 b893188d5f8dc66907a31d65dc3505c50c475e2b4ab37d17067afc6291655cc8 上也完整 ESM 解析并精确逆还，合成 society SHA256 39310e8935074f4922001a4027d87aafcf238692b6a6cd13266d07d5c2a01f27。
预检命令 node --experimental-vm-modules --test tools/compose-world63-g10-night-school-tutor.test.mjs ：6/6。使用现役真实 VA/WA/nh 摘录及隔离合成角色，在未达到活动完成阈值的范围验证教师/培训资格报名、原动作扣体力10/贡献进度+3、重复/不适格/非夜校拒绝；实际 composer 注入 UI 测试含前后台/城/身份/繁忙切换、并发一次、GET刷新、同一明确重试与隔离 scope 拒绝。未运行正式 Worker HTTP、数据库 CAS 或官网浏览器，不称正式验收。生产数据写入0，未发布。仍需集成者重新 pin 当前正式完整资源、按统一发布队列合成及运行一次专号正式实际验收。
