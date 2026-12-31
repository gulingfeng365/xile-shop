# 405实际行政共享边的道路依赖（B）
依赖 A 实际 `readAdministrativeSeams` / `createMapManifestReader` 输出，A 218bd80176b4a216cd2a65609c94533cc5b8ceeb 当前版本，不复制行政拓扑、也不把行政交界视为道路。每条 A 已证明共享边，从当前 site/city2d-nation-data.js 的415条既有 road route 路径及稳定 T-ID 查线与边相交，仅在原交点附近有限候选，逐≤1世界单位核原国家陆地、现有路网走廊、正确两个区和真实道路。公交车型静态 hull 逐≤2单位用原 clearDriveHull 及原 onRoad；足道使用原铺装/斑马线及真实 blocker。6米局部跨界短线，不推断连接到实际门点、完整道路、全程公交、开放边界或实际动态通行。

R850 df9f7d64，全国实际405共享边、296区全覆盖：272有原道路T-ID与实际6米局部公交hull静态证明，184（其中）另有真实标线/人行铺装局部跨界静态证明，133没有原道路路径与边界相交，保持未知。原候选路网目录和行政边界均不凭其几何声称正式授予通行。未验证的门点/运营保持 null；水域、碰撞、第三行政区、重复/伪造边和缺修订都不接受。

`surveyAdministrativeRoads(world,seams)` 只读，每条边最多8个原路线交点（可调≤16），其余不推断；`pinCrossBoundaryDependency(row,manifestIndex)` 接受 A 同版 index，检查两 shard 共享边修订一致、记录原 shard digest/geometryRevision/navRevision；任何缺失及不匹配拒绝。由于 A navRevision 仍 null，无正式接入许可。重新签署、实际路网owner、动态地面权威、跨界交通、旧资产与门点权利等需独立复核，不修改正式地图、身份、帐账或配置。

独立 B 两案例（真实 A 正负共享边）可直接运行 `CITY_NATIONAL=1 node --test development/map-versioning/xl-map-02-b-admin-road.test.mjs`；联合 A/B checkout 或指定 A 独立 worktree 文件 `XL_MAP_A_SEAM_MODULE=/path/to/xl-map-02-a-manifest.mjs` 可运行完整全国405条。对精确 A 218bd801 源实际联合3/3通过，并检查真实 A index 的双边依赖均保存、零激活。B独立checkout缺A时完整联合测试显式skip；不得冒报全国复验完成。
