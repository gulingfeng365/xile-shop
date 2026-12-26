# 非区属校园实际签到和授课

从第八组 `8464aef89a93d1fdea0b5a1b7348df45ab6dcae9` 接续。原大学、医院、教学 v1 和早期校区数据库均不变。按学校及课程逐一使用全新专库，标记为 `trial-campus-duty-<课程>-<学校索引或 K>`、`synthetic.<pilot_id>.v1`、`isolated-nonplayer-v1`。这批试点没有网络入口、正式角色或线上绑定。

## 接线

`tools/xl32-g08-campus-station.patch` 交原场景与勤务负责人复核。该文件仅是独立接线补丁。共享源码保持原样。测试在内存中载入三个精确制品的候选，逐个核对原文件和候选 SHA-256。摘要见 `tools/xl32-g08-campus-shadow.mjs`。未经核准的其他版本中止接线。

- `createCampusStation` 从实际录用合同、本地人员凭据、当前课程许可、可用工位、原地图入口和 #550 工作点取得学校信息。仅在合成校区专库由可信服务端显式传入 `createPilotSceneOwner` 的 `campus` 选项。普通区属接口保持原行为。位置、角色、身份世代、合同、场景或许可变化时停用。场景仅包含一名先到的教师和一名随后到达的学员，不代表多人开放世界的全部占位。
- 教师按原场景接口从本人住宅步行、过街、进门，按实测室内路线前往一楼教师工位或二楼实训台。提前抵达时等待原班次，使用原 `checkIn` 生成勤务回执。学员按既有校区试点步行，双方实际位置不同。开课必须核验任用、学籍、监护授权、到场、座位及物资。
- `scene.campusDuty(localId)` 在每次调用时刷新原勤务上下文。将 `view`、`observations` 交 `attachCampusDuty`。课程起始回执与座位锁同时写入后，`lesson(actorIndex, requestId)` 通过原 `openD1DutyPilot.service` 记一份授课回执。只接受紧邻该次开课的勤务头及开课原时刻。请求重放不增加次数。晚补、无开课、异地和未签到均不成立。课业记录另须证明师生完整在场，授课回执不等于整班工时。

## 验证与回退

```sh
git apply --check tools/xl32-g08-campus-station.patch
export CITY_NATIONAL=1
export XILE_WORKPLACE_MODULE="$WORKPLACE_MODULE"
node tools/xl32-g08-campus-station.qa.mjs
XILE_POP_NATIVE_D1_MODULE="$MINIFLARE" node tools/xl32-g08-campus-station.qa.mjs
```

使用 Node 24、GNU patch 和 #550 的 `world63-workplace-space.mjs`。工作点已合入时可省略模块路径。六个独立 SQLite 校园均实际取得 1 份原签到、1 份原授课和 1 次座位锁定。覆盖同意、人员、过期或无权许可、错误工位、站点临时占用、伪坐标、过早签到、途中重开、重复签到、授课防重及完成课业。研究院另在本机原生 D1 复核。

| 试点 | 教师实走 | 门数 | 学员实走 | 课时 |
| --- | --- | --- | --- | --- |
| 社区学堂学前班 | 143 米 | 2 | 180 米 | 30 分钟 |
| 茶岭湖畔小学 | 115 米 | 2 | 116 米 | 40 分钟 |
| 溪谷湖畔中学 | 140 米 | 2 | 121 米 | 45 分钟 |
| 茶岭山居高级中学 | 102 米 | 2 | 93 米 | 45 分钟 |
| 茶岭山居职业实训 | 111 米 | 3 | 133 米 | 45 分钟 |
| 溪谷田园博士研究院 | 115 米 | 3 | 142 米 | 60 分钟 |

本批只验证独立合成环境，官网尚未接线。回退时撤回新增模块和测试补丁，恢复上述基线并保留专库，不执行降级迁移。
