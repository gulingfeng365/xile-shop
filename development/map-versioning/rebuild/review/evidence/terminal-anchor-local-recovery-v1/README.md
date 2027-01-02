# 两原终点五个失败锚点恢复：真实同角点未签候选

本专项针对 #2814 已证明两实际终点主接驳路线、但五原锚点失效的精确同源。保留真实原签图 `xl-map-02-05f56dbbb7a3b6f9ac5af2f9`、当前未签精确区数据/mask、原终点/大厅/门/室内/原角点身份及原其余7锚点。**5/5 原失败锚点有完整新的静态同一角点双向路径。** 这是 typed DRAFT，不改任何正式建筑、道路、门、地权、原票务、正式路线许可或地图。没有签发、部署、游戏运行、账号或生产数据写入。

## 真实来源和原问题

| 终点 | 原锚点 ordinal | 原失败 | 当前同角点位移 | 新实测地面路长 |
|---|---:|---|---:|---:|
| XL03 metro-226117115 | 5 | 旧原角点坐标与实际同角点不同 | 14.142u / 0.5893m | 33.250m |
| XLC metro-240781815 | 2 | 旧原角点坐标与实际同角点不同 | 同上 | 22.7845m |
| XLC metro-240781815 | 3 | 旧第7段实体净空失败 | 0 | 38.7845m |
| XLC metro-240781815 | 4 | 旧原角点坐标与实际同角点不同 | 14.142u /0.5893m | 36.1179m |
| XLC metro-240781815 | 5 | 旧第7段实体净空失败 | 0 | 51.1179m |

3个坐标变化不是原角点/原入口被取消：实际原同 `[i,j,x,y]` corner 仍可连通，旧原点与当前原同角点的短接双向严格通过。XL03真实原地块 `YD-XL-03/main/0001` serial173，从原 [8328,10869,2,3,1] 到现 [8318,10856,3,3,0]，原角点所在 tile 由 native four-lane 变成实际 measured；XLC原 `YD-XL-XLC/main/0001` serial599，从原 [9405,11558,2,3,1] 到现 [9429,11399,4,3,0]，原角点所在 tile 恢复为 native four-lane。后者两旧路径第7段经过[7900200,8322800]→[7900200,8322368]，8u真实双向扫描原发生失败，实际现 native tile key240781816 包含碰撞实体 [7900205,8322494,238,231]；不是凭假道可过。实际新路绕开此实体而不移动它。

实际复用原 terminal `findFootPath`（8u、最大16,000 grid nodes、同原1100u approach 下界范围），每段双向8u原 `ground.clear`，原行政边界及水域/桥面真实约束、原 `surveyedSurface` 停车/未标注道路过滤，最终正反每段重新核。五条均同一原 terminal gate；无新路线/车站/桥或虚构连接。原 XLC总体接驳3601.464738m，原 shuttle `xlt-240781815` 保持，不能当普通800m内步行，也没有真实运行乘车/票务证据。

## 真实结果与接入边界

- YD-XL-03-D01: 3083B raw SHA `57c83a5e7bbc608205b90293bc4dc1d681915355d241bf1f041ff05cc28053df`, gzip SHA `49ba2beccc040e209517fc92ead1f3b5a563694167b1f11898ffd16ec92ad77b`, Git blob `76a946078e5387fa02407213ba69beecff54171e`.
- YD-XL-XLC-YX: 12329B raw SHA `76f070a1c312bcd7363dac90880e202098dc3e09550fed6c37b429e8191c9e76`, gzip SHA `23f57571e5e0ab7544d41dd1e672bacfb0c03b8e2398c7bab427bf552be6c065`, Git blob `413f94ec62279d9b8fc1ebe05dfa3b2d6c4443ea`.
- 两份 typed amendment 实际生成：YD-XL-03-D01 1项，prospective **unmasked** base SHA `05c0e94c2f1d4c7a8375ee692cfe416ba81bba91331e1c2fe05ad78b56ee0e03`；YD-XL-XLC-YX 4项，prospective **unmasked** base SHA `e017397756320ef2bfea899540f1a5fd94b5b99678f91bd1ef92e94b7bfd8687`。原终点记录仅失败 anchor 的 **path** 字段变化，保持原 corner、原 ID、门、站厅、原 healthy anchors 和线路、原 route metrics/资格等所有其他记录。四个负例：两区各修改原 current compact 或 proof raw 一字节均拒绝。
- `terminal-anchor-amendment.mjs` 仅对明确允许的两真实 immutable 输入生成上述 proposal；不输出正式候选、不接入生产。typed结果明确 `oldMaskReusable:false`、`requiresFreshMaskCertificate:true`、`requiresCanonicalTopologyAndSurfaceOwnerReview:true`，所有 formal authority、official travel、signed candidate 均 null。原 mask 绑定 old base，不能直接在新 base 复用；必须由真实 publisher/道路与交通 owner重新核验新 base、正式 mask/签发和官网验收。原263 veto 不因此解除。

## 复现

实际接收原 Git 不可变源并验证168 pins、296 admin、2 current exact base/compact/mask（完整12 state和13原 locator依 #2814 V2的原manifest），Node24静态几何实际 exit0；另一次实际两 exact compressed compact 与 proof 生成 typed amendment exit0，4 tamper负例；两个新增源码文件语法检查exit0。完整 Git wrapper 尚未整轮执行，几何核心和 typed函数均已分别按上述 immutable 字节实测。wrapper 对全部#2814原证据逐state/证书核验后仅实测两终点，不再重算350城市路径；两原地块 serial 前后和每条输出 raw digest、typed amendment完整结果均作严格守卫。不启动任何游戏、账户、写入或网络服务。取得 Git 对象后只读运行：

```sh
CITY_NATIONAL=1 node --experimental-vm-modules development/map-versioning/rebuild/review/canonical-terminal-anchor-local-recovery.mjs
```

验收此PR只限源静态证明及真实候选路径，不替代任何正式owner回执、签图或发布。
