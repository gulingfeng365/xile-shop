# H · 原公共候选档案增补的独立完整验收

只读使用原A owner archive verifier先逐档校验所有对象、kind/all区页、摘要，再逐字比对旧bucket中每条既有source record、既有区引用顺序与非受影响区/类别页metadata。显式预期增补必须由原owner公开证据提供kind/ID/原几何/区/owner/commit/scope，不因新档存在就自动接受新增对象。拒绝旧记录删改、新对象超清单、改变原坐标/来源、改法权/可用状态或不相关分页；不创建任何资产、真实地址、路线权限或地图发布。

使用:
```sh
node development/map-versioning/xl-map-02-h-public-archive-append-audit.mjs /path/to/explicit-owner-append-config.json
```
config含 aDirectory（精确A源码路径）、before:{directory,digest}、after:{directory,digest}、expectedAdditions:[{id,kind,districtIds,geometry,owner,scope,sourceCommit}]。实际新增的14条公交marker取B28原完整source file的missingMarkerCatalogue（B #1447 1d53c157…的 xl-map-02-b-full-local-bus-marker-catalogues.json），其原坐标/mapped district/DF9 sourceCommit逐项核；原SunnyMall额外building+public-entrance取原D65f1579公开supplemental源与A31实际核验对象（同原ID road-965959729，原矩形[7841903,8346972,274,158]及原门[7842040,8347160]，YD-XL-XLC-YX，原owner D-original-supplemental）。不读取用户住址、存档或私人权利。

实际基于集成6d651164 (R860 source) 隔离组合、原R850地图及 A31 3d3041e5 的原archive verifier，完整三次增补链:
| 匹配链 | 原对象→候选新档对象 | 原区引用→新区引用 | 旧对象逐字保留 | 不变/受影响区 | 不变/新增bucket |
|---|---:|---:|---:|---:|---:|
| b8ee→7219 (D原商场) | 70,976→70,978 | 73,726→73,728 | 70,976 | 295/1 | 255/1 |
| 7219→9961 (B原公交14) | 70,978→70,992 | 73,728→73,742 | 70,978 | 292/4 | 242/14 |
| b8ee→9961 (整体) | 70,976→70,992 | 73,726→73,742 | 70,976 | 292/4 | 241/15 |

精确原档 b8ee59400a2d5b645c80cd063875d3d1edb604e50049d5b9eb01beaaa5308c59（registry b7fcf4e3…）；中间A31档7219b57a3feeedb36b7204480e771646fc5ac04bd4fe47d8527bad3de6215088（registry b2efafb216c224df95bfcfc7956b97dc326dffb901339c38fd11754e3da8e61f）；A32档99613386ee742d8094fa3558c6e755792e4258933e85a37be793e3b2b9409772（registry baf6128e58af88093a407b9948e7b3b1cd4a6fa31915c3ab5369bb6b5cc260fa）。新16记录范围只在 YD-BC-04-D01, YD-JH-03-D01, YD-XL-XLC-YX, YD-YL-04-D01，所有4493既有受影响区引用原顺序/字节不变、不相关区/类别页metadata逐字保留。三次真实完整验证通过；新增原公交marker不等同实际有效车次/票权/可登车，原商场公共建筑id不等同经营权/租赁，任何正式导航/权利/激活皆false。历史档案不覆盖，历史pin不可充新候选证明。

## Restricted original-source cohorts: aggregate-only reporting

When the detailed original-source catalogue must stay inside the authorized
local environment, set `aggregateOnly: true` in the same **local** audit
configuration. The exact verifier still compares every existing record,
every expected addition, every changed district and unchanged reference as
before. Its aggregate report omits source object IDs, geometry, individual
record digests, bucket keys, and detailed row output. It includes counts by
object kind and affected district and a digest of the canonical added-record
set, permitting equality checks without reconstructing the source catalogue.
Do not export the input configuration, raw source catalogue, local archive,
or detailed failure logs where a disclosure is not authorized. This option
does not create a right to publish the underlying data.

Positive control on the actual old 70,976 → current 70,992 A32 source archive
chain with the same exact expected 16 public additions: 70,976 unchanged
original records, 16 added objects and district references, 4 changed / 292
unchanged districts; added-record-set digest
`6347ea146d9296cc10f97c1a0a06030060c90439225e2f913cb21991898649b0`.
Aggregate schema contained no per-object rows/IDs or bucket keys. Omitting a
required original addition still failed closed (exit 1; no stdout result).
The preexisting non-aggregate audit wire output was independently rerun
and stayed byte-identical to its earlier recorded result. This control
does not assert that any pending additional source cohort is admitted
or formally published.
