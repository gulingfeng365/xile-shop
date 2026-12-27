# 全国民生系统 · 仓库交付清单

[三套系统源码](../) · [63 城住宅索引](../index/) · [接入和复核说明](../../../../NATIONAL-LIFE.md) · [代码 PR #1008](https://github.com/gulingfeng365/xile-shop/pull/1008) · [项目规则 PR #1001](https://github.com/gulingfeng365/xile-shop/pull/1001)

## 核心模块

| 系统 | 仓库入口 | 交付内容 |
| --- | --- | --- |
| 住宅供给 | [缺口计算](../construction-demand.js)、[住宅与地图](../construction-supply.js)、[道路及朝向](../construction-roads.js) | 63 城补建共 8,154,066 套，保留楼栋、楼层、房号、入户路线和租住或自有规划 |
| 房价与租房 | [分区估价](../housing-market.js)、[月度住房市场](../housing-cycle.js) | 592 个城乡片区，含 87 个高收入片区，覆盖租金负担、租出、续租和空置 |
| 家庭消费和企业经营 | [收支和补货](../city2d-national-market.js) | 收入、房租、日常餐食、商店库存、企业盈亏与生产 |
| 教育和医疗 | [学校和医院需求](../city2d-national-services.js) | 296 区年龄组需求、地图网点和规划容量、候学及候诊 |
| 联合推演 | [每日推进](../city2d-national-life.js)、[开发工具](../dev/) | 2,500 万人匿名分组推演、城市补建、月度定价和存档回放 |

## 文件下载

| 文件 | 用途 |
| --- | --- |
| [完整开发包 ZIP](national-life-dev-25m.zip) | 包含本次源码差异、生成数据、开发页、三张报表、测试记录、启动工具及六张主要截图 |
| [源码和索引补丁](national-life-dev-25m.patch) | 基于 R643 的差异文件。当前开发分支已包含对应内容，无需再应用 |
| [单文件开发页](national-life-dev-25m.html) | 单独下载即可取得已构建的开发工具 |
| [63 城住宅供给](reports/housing-63.csv) | 各城市城乡补建、租住与自有规划、楼栋朝向、床位和容量缺口 |
| [592 个片区的房价和月租](reports/prices-592-day1.csv) | 4 类户型与 3 档品质共 7,104 行。片区户数和收入在不同户型间重复展示，不能跨行相加 |
| [全国首日推演日报](reports/cities-63-day1.csv) | 63 城家庭开支、商品供需、企业经营、学校和医疗队列 |
| [7 项核验记录](checks/) | 原有房号、补建房号、365 天联合推演、专项测试、兼容性、账本隔离及浏览器验收 |
| [22 张界面截图](screens/) | 8 张桌面截图、14 张移动宽度截图。包括[街区与正门](screens/streets.png)、[楼层核验](screens/new-floor.png)和[房价租赁](screens/property.png) |
| [SHA-256 校验清单](SHA256SUMS.txt) | 记录上列制品及逐项展开文件的校验值 |

制品对应的[源码提交](https://github.com/gulingfeng365/xile-shop/commit/3a9b202a4dacde4b6da1a08fa7ab95b77ba7389e)以 [R643](https://github.com/gulingfeng365/xile-shop/commit/3ab58dd3d415b089be2563c40a66636da98572cd) 为基准。补丁可在独立索引重建同一源代码树。工作副本中可在本目录运行 `sha256sum -c SHA256SUMS.txt` 核对全部制品。

这里保留的是游戏开发资料，房价和租金为模拟报价，地图设施默认容量为模型参数。没有正式人口准入、分房、产权、账本或玩家入口变更。
