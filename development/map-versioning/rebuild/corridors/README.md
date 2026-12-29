# 两站地铁的全国复核

只读 `rail-map` 和 [该版外部 pin](../review/stations/evidence/pin.json)。这里生成的表和试算不编辑游戏，不查询用户，不改变票务权限。

## 4,492 条两站线的来由

[汇总](screen-summary.json) 对照了 296 个区的逐门路线、原住房匹配和实际时刻表。3,526 条城乡接驳线的起点聚落都没有经实体用途确认的零售店。另有 946 条区内接驳线，它们的起点聚落都有商店。原分配同时要求每段步行不超过 800 米，促成了大量逐聚落、逐街区的点到点购物接驳。其余 8 条服务交通枢纽，12 条服务扩建区。

两站只表示停车点数。1,444 条去程轨道不足 1 公里，只有 142 条的两站轨道停靠点相距不足 500 米。856 条已接入站内换乘。把原换乘、替代过其他线路的服务、枢纽、扩建区、多口、跨水和缺证据的线路一起保护，去重后有 887 条。其余 3,605 条逐条复核。其中 567 条连同原两站口、所有原住宅门和原商店门的两类直线距离都不超过 800 米，实际还要通过地面往返与时刻检查。

## 经济性口径

- 逐线列出真实轨道、回程、配车、车库、班距及每个运行小时的列车公里。连续运行一小时按 `motionMs` 的 3,600,000 毫秒计算。地铁的世界时钟另有倍率。出行估计没有固定到这一小时，不能据此计算每班客流、盈亏或每座利用率。
- 三种出行规模取自住房匹配人口、原套数分摊、床位全用三种情形。按 [原出行模型](../../../../tools/world/settlements.py) 将聚落客运估计按人数折算，原套数分摊沿用 [两站线核查](../review/stations/two-stops.mjs) 的封存值。空置规划和缺失记录分列，原始班次及房号均保留。
- 用同一批 3,605 条可复核线的规划人口情形，分别计算每列配置车、每公里实际轨道的估计出行量四分位数。每个情形的两项指标都落在最低四分之一时，列为稳定低位，共 424 条。其中 315 条的原聚落没有零售实体，109 条在区内接驳。另 164 条只在部分假设下落在低位。相同方法识别 520 条稳定高位线。该分组安排复核顺序，不能自动触发撤线。
- 站口 500 米范围列出同区办公等工位、顾客位、主要用工楼门及与本市商务中心的距离。聚落就业人数和工位都是规划口径。直线圈内的楼门要另验实走，缺跨区数据留空。购物出行、就业规模、商店顾客位不可相加。同一住宅的多线引用已在 `unique` 去重。
- 通过原图中不可变的楼门和路径查找，排除旅店等非零售用途。没有使用乘客打卡、实发工资、票款或私有数据。

## 在 development/map-versioning/rebuild 复跑

现有同一 pin 的公开实测文件可以复用。原图和新图的逐门文件不能混用。结果路径须为新文件。完整生成的分线明细存放在本地工作目录。

```sh
export CITY_NATIONAL=1
work=$(mktemp -d)
pin=review/stations/evidence/pin.json
node services-national.mjs candidate review/evidence/pin.json 1 "$work/prior" > "$work/prior.json"
node services-national.mjs rail-map "$pin" 1 "$work/current" > "$work/current.json"
node review/stations/two-stops.mjs rail-map "$pin" "$work/prior" "$work/two-stops.json" review/stations/plan.json
node corridors/screen.mjs "$work/current" "$work/two-stops.json" "$work/screen.json"
node corridors/summary.mjs "$work/screen.json" "$work/check.json"
cmp "$work/check.json" corridors/screen-summary.json
node corridors/screen.test.mjs
```

`evidence.mjs` 逐区核对当前实测文件的原始字节摘要及全国统计，并核对另一次匹配所用的两站线审计摘要。运行测试时指定 `CORRIDOR_DOORS` 和 `CORRIDOR_PAIRS` 可以重跑完整原图对照。回退只需弃用本目录产物，无运行时绑定变动。
