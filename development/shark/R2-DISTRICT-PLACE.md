# XL-01 R2 · 青榕区建筑与租约只读联调

本分支基于 SHARK 时钟候选 b097bf3。只增加 SHARK 集成模块，不覆盖其他队分支，不修改租约、门牌、账本或世界时间。不接网站写入口。

- GEO 13986b3：实际 Space 与区界样例；青榕区内点唯一归区，共享边界拒绝选边。
- MACRO abb97fa：实际候选 Demand，青榕区 84,149 人；农村住户仍未知。
- CITY 8c26a95：实际 Place 投影、旧门牌地址函数和租赁逻辑。使用合成已建住宅与原租赁逻辑生成的测试租约，而不是把现实住户或现有官方建筑放进夹具。
- 新适配器以版本化全国空间锚点绑定建筑 revision。缺锚点、跨市、区界重合、失效建筑、重复 Demand 都不能悄悄匹配。租约只靠原 unit/city/until 不能定位建筑；只有明确的 unit→当前 Place revision 关联才可预览。整个读取前后租赁和世界状态不变。
- 复测：`CITY_NATIONAL=1 XILE_GEO=<GEO checkout> XILE_MACRO=<MACRO checkout> XILE_CITY=<CITY checkout> node --test development/shark/district-place.test.mjs`，4/4 通过。SHARK 两项时钟回归也通过。
- 尚缺：现有住宅的权威全国锚点、持久 unit→Place 关系，以及拆建迁居的 Actor/Receipt 和幂等写入。不要把虚构关联或候选住户数导入正式环境。删除本分支的两个模块及本文即可回退，无数据逆迁移。
