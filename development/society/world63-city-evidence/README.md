# 四城验收记录 · PR #1000

以下为合成角色在加速时钟下的实测截图。点击查看原图。[复验步骤与权限范围](../world63-city-life.md)

| 场景 | 桌面 | 触屏 |
| --- | --- | --- |
| 共享登录地图 · 新闻和门面 | [查看](signed-desktop.png) | [查看](signed-touch.png) |
| 共享登录地图 · 电影院门口对白 | [查看](arrival-desktop.png) | [查看](arrival-touch.png) |
| 隔离交易 · 城市面板 | [查看](panel-desktop.png) | [查看](panel-touch.png) |
| 隔离交易 · 街坊同行 | [查看](street-desktop.png) | [查看](street-touch.png) |
| 隔离交易 · 购票回执 | [查看](payment-desktop.png) | [查看](payment-touch.png) |
| 隔离交易 · 企业申请 | [查看](company-desktop.png) | [查看](company-touch.png) |

[测试结果](results.txt) 保留用例名称、状态及浏览器输出，省去本机路径、端口及调用栈。84 项通过，旧雇主日程测试 1 项失败。独立正式包的视口构建错误另见复验说明。

[四城逐日统计](daily.csv) 来自 45cfec5 与 cf18efd 的集成预检。第 0 次换班对应游戏当地早上九点，后续每六次换班记录一次。第 48 次换班累计接待 754 人次，净迁入合计为零。28a5d0f 与 7324ed8 的多日回归复现了相同结果。

测试数据库只在运行期间存在。仓库保留生成场景的脚本，不包含登录凭证或玩家存档。
