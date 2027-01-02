# 原城市枢纽与终点地面接驳静态源复核 v1

仅原签图真实源及当前未签候选几何。不得挂接现役、授予路线/票务/地权、替代原负责者正式 swept receipt、解除发布否决或上线。本专项完成的是 13 条原声明（11 个 `metro/city` 与 2 个 `metro/terminals`），不是全站旅客疏散、实际乘车或所有住宅的可达。原地图仍为 `xl-map-02-05f56dbbb7a3b6f9ac5af2f9`，原全国 topology 263 veto 不因此撤销。原 game source 168 exact blobs，12 candidate raw SHA，12 原 mask 实际重新计算，12 生成测量结果均逐 Git 对象回读。无浏览器、正式账号、建设或业务写入。

## 实际静态测量

- 350 个声明中的具体原住所门至原枢纽地面入口，旧签图、当前未签 base、精准 mask 三视图皆双向通过；实际 412 个原线路/platform入口关联及 7,284 当前方向路径点。真实原 home door / lobby point 不变；实际当前地面双向 20.3125–221.58333333333334m，最远含原站厅/竖向接驳预算 507.5040875606883m；原 800m 预算完整保持。
- 两个原终点真实原门、原大厅接驳+实际双向地面路线成立，原门均不变；12 原锚点中仅 7 个当前通过。不能把终点级路线通过写成全部锚点合格。
- XL-03-D01 `metro-226117115`：本体双向 39 点各 141.6932948323013m，含原室内 186.65162816563463m；原锚点 0–4 通过，5 原精确角点不可用；无原关联 shuttle。
- XL-XLC-YX `metro-240781815`：双向 288 点各约3556.5064047101m，含原室内3601.4647380434335m。超过800m，原关系是 shuttle `xlt-240781815`，不是普通步行交通资格；没有实际乘车、票价、运营或线路开放证明。原锚点0–1通过，2和4原精确角点不可用，3和5第7段双向8u ground clearance失败。严格保留未通锚点，不补造。
- 真实原行政边界、原 hydrology/bridgeDeck、走廊双向8u几何及实点均以原 native 核验。原 terminal 额外实际 surveyedSurface 含原车位、道路限制。

| 原区 | 城市原住所门 | 终点 |
|---|---:|---:|
| YD-BC-01-D01 | 24 | 0 |
| YD-CG-01-D01 | 33 | 0 |
| YD-FY-01-D01 | 33 | 0 |
| YD-HT-01-D01 | 40 | 0 |
| YD-JC-01-D01 | 23 | 0 |
| YD-JH-01-D01 | 30 | 0 |
| YD-QL-01-D01 | 25 | 0 |
| YD-XL-03-D01 | 0 | 1 |
| YD-XL-XLC-YX | 68 | 1 |
| YD-XL2-01-D01 | 19 | 0 |
| YD-YJ-01-D01 | 19 | 0 |
| YD-YL-01-D01 | 36 | 0 |

## 复现、输入与限制

同目录 `manifest.json` Git blob `13eb074ceb9b1424562a5c93cead2e3ff06d2141` 完整 pin 原签图、168 source blobs、#2797 原13声明、#2589原 exact patch，#2570 full cert 与 #2578 compact mask package，12 current candidate 的 raw/gzip/blob 和逐区结果。CG01/XLC-YX/YJ01候选直接复用已核 #2804 exact bytes；其他九区同本 PR 逐原 compact SHA 回读。BC01/FY01/JC01/QL01/YL01 精确 #2547；HT01/XL2-01精确 #2487；JH01 精确原四区修复；XL03从 #2443 原20片 + #2453 / #2461 本区原许可候选重建完整 base，按实际原 #2589 mask 得精确现有 raw。不是重新画地图。原 metadata 中 home/line/gate 之外无任何实际居民身份或正式玩家位置。

实际执行：Node24 `--experimental-vm-modules`，只对 connector 取回的上述可验证 immutable 原源读入内存执行静态几何，exit0。输出原 12 gzip 结果，实际原 raw SHA 均与 durable 对象一致。新增 Git 复现 wrapper 经 Node `--check`，未在完整 Git checkout 重跑（实际几何由同一个 core 完成）；它使用 Git immutable blob / ref，不启动游戏、不写地图、不调用网络/正式服务。取得 manifest 中所有原 ref/blob，确保原历史对象可用后运行：

```sh
CITY_NATIONAL=1 node --experimental-vm-modules development/map-versioning/rebuild/review/canonical-original-city-terminal-ground-access.mjs
```

wrapper 会核 manifest blob、#2797 原12州全部实际 state Git blob/raw/gzip，并从真实 state rows 重新筛选及逐字段匹配完整11城市+2终点原声明；逐区绑定full certificate与compact mask（原pin/原区/base/证书SHA/native policy及同侧路径），校验候选内真实mask等于原package mask；其后核全部 exact source blob/raw、原12区 original/candidate/raw 及各实际结果，并逐区重新测量后要求证明 raw SHA 精确一致。仅局部静态，不能视作任何正式通行权限、完整交通流程、正式身份/资产/地权或业务回执。所有 `actualSurfaceAuthority`/`actualTravel` 均 null，`mayActivate:false`。
