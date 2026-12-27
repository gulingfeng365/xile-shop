# 喜乐城中心医院门诊试点

第 07 组按 [#29](https://github.com/gulingfeng365/xile-shop/issues/29#issuecomment-8121668161) 和 [#32](https://github.com/gulingfeng365/xile-shop/issues/32#issuecomment-8121673983) 登记，基线为 `6e0a0b237e848dc649aadfbe34c34ccf822a2bea`。既有门牌 `district-0-4`，现行地图门点 7893688 · 8350736，一楼导诊台、候诊区和接诊点均由原地图路线核验。门诊覆盖喜乐城，试点服务时间为每天 08:00–18:00 游戏时间。

| 项目 | 隔离试点数值 |
| --- | --- |
| 可达患者候诊位置 | 3 |
| 接诊点和检查设备 | 各 1 |
| 在岗样例 | 挂号人员、医生、护士各 1 |
| 接诊上限 | 同时 1 人，单次至少 15 游戏分钟 |
| 护理物资 | 启动时 12 份，每次完成减 1 |
| 住院床位 | 待核验 |

客户端沿旧地图找地点、走到门口、进入一楼并靠近服务点。试点由原位置心跳读取到场，使用隔离排班核对挂号及接诊，按队列顺序叫号。回执复用原护理规则，隔离角色的健康、体力和物资可重读，正式扣费为 0。浏览器刷新保留流程，重启预检进程清除隔离状态。

```sh
CITY_NATIONAL=1 node --test --test-isolation=none development/society/world63-g07-public-clinic.test.mjs development/society/world63-formal-clinic.test.mjs tools/xl32-g08-clinic-finder.qa.mjs
python tools/world63-g07-public-browser.py
```

浏览器预检从已核验的人行道起点出发，测试原找地点、步行、进门、导诊台、挂号、按序叫号、护理、重试与刷新。预检运行器通过 `CITY_NATIONAL=1 node tools/world63-g07-public-preview.mjs` 启动，仅连接内存试用库和绑定本机会话。审核和发布需要由 #32 对齐正式位置凭证、当前排班、资源清单、精确制品及回退版本。源码回退可撤销本 PR 的独立文件。工作进度分别记录于 #29 和 #32。
