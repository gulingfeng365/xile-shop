# 全国公共设施门牌与室内索引

第 07 组按 [#29](https://github.com/gulingfeng365/xile-shop/issues/29#issuecomment-8121668161) 与 [#32](https://github.com/gulingfeng365/xile-shop/issues/32#issuecomment-8121673983) 交付。源码基线 `6e0a0b237e848dc649aadfbe34c34ccf822a2bea`。复用现有建筑、道路、室内和行政区，州分片位于 `site/city2d-g07-public-assets/`。

63 城合计核对 1,387 栋既有建筑、4,035 层室内、4,035 条楼层入口至办事点步行通路及 2,648 条至原楼梯的通路。涵盖医院、警察局、消防站各 63 栋，教育设施 1,198 栋。教育设施包括 189 所小学、190 所初中、189 所高中、252 个大学校址或既有大学单位，以及研究生院和博士研究院各 189 个校址。每条记录提供原门牌、立面、门点、步行侧和室内房间。目录只核实楼层、工作点和访客位置，营业时间、在岗、有效容量和实际覆盖待对应服务 owner 提供。

门址归区以 `XL-GEO-1.0-rc1` 行政边界计算。区域规划可按区或城查询已有设施。交通接线调用 `resolvePublicServiceEntrance(map, record)` 回读当前地图，交给原找地点和步行服务。门址变更、停业或入口不可核验时返回空值。社区诊所与社区学堂需要同时具备现有开发系统的开业记录和可进地图建筑，静态分片中没有动态开业记录。警察局在本模块仅提供建筑与规划信息。

```sh
CITY_NATIONAL=1 node tools/world63-g07-public-assets.mjs
CITY_NATIONAL=1 node tools/world63-g07-public-assets.mjs --check
CITY_NATIONAL=1 node --test --test-isolation=none development/society/world63-g07-public-catalog.test.mjs development/society/world63-workplace-space.test.mjs tools/xl32-g08-clinic-finder.qa.mjs
```

13 项通过，含既有室内工位、现行路线、旧导诊、动态开业与关闭，以及门点变更拒绝。数据可通过同版生成器复核，整批回退时同时撤销目录、生成器和州分片。上线须由 #32 核对地图资源和正式输入，当前记录为源码和隔离预检。
