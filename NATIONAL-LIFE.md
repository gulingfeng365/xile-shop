# 喜乐.shop 全国民生开发工具

本分支基于 R643 的 3ab58dd。所有新增模块、静态索引和开发页都位于 development/society/national-life/ 及 tools/，未改动玩家站点。开发世界使用 C38 同一历史截面的 63 城、296 区、2,500 万人、13,227,834 户，按匿名分组推演。无正式人口、产权、分配、金融账本或世界时钟写入。

## 开发期住宅补建

初始建设以游戏实际街区、可用地块和家庭户型缺口为准。已核验 17,943 个有需求的聚居点、590,606 个街区、1,097,739 栋、6,474,726 层、8,154,066 个新增房号。995,272 套按租住规划，7,158,794 套按自有规划。各方向入口接入原有街道或新建步行支路。按需展开楼层，门牌查询不授予任何资产、签约或入户权限。旧地图和设计表作为不同口径，禁止相加。

## 开发环境复核

在仓库根目录使用 Node 24。索引随附，复测不必重新扫描街区。

    node tools/national-integration.mjs
    node tools/national-housing-market.test.mjs
    node tools/national-construction-demand.test.mjs
    node tools/national-construction-blocks.test.mjs
    CITY_NATIONAL=1 node tools/national-construction-check.mjs
    node tools/national-street-check.mjs

工具仅用于开发验证。房价、租金、租住吸纳量、校医容量及企业产能均按模型推演。供给足量不保证家庭租得起，也不表示完成入住或线上发布。
