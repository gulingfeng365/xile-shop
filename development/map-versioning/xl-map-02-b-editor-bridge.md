# B影子标线影响→A真实候选编辑/读取桥接
R850 df9f7d64；实际A c27942aa0ff71a47798fd8fe7270ea9c960fd4f1。仅通过A已有候选 `createShadowObjectEditor` 的 plan/validate/stage/read/rollback+remove-visual 流程，不增公开路由，不修改正式地图。B实际原门/标线视觉review记录必须带预期候选base摘要、原manifest与双shard pin、局部线路影响摘要、每个受影响已知原线路的path及完整本地依赖摘要；当前pin由调用方显式读取，不接客户端自报许可。源路径/站点目录或影响区线路pin改变、旧候选/version不一致拒计划与读回；历史无路径线保持未知。A既有owner verifier继续控制原实体，本桥只核验自己精确已生成的visual add/base/remove证据，不允许物理变更或授权激活。

`readCandidate` 先通过A已授权精确snapshot district读确认存在及base shard，再核其visual索引与实际object摘要；已授权对象404且全部对应区无记录方可判预览不存在，未知snapshot、403、失配或错误不当撤销成功。 `compareCandidates` 只失效候选相关线路的局部审核缓存（非正式路线物理失效）；未关联线路静态证据、6未知路径分别列出。不修改候选base正式数据，不推荐通行。

实际A编辑处理器的Request/Response隔离联验：5视觉预览分别经过计划、验证、stage、授权读回、rollback reference、第二候选store明确remove-visual撤销；每次变更32条原线路review缓存需刷新、161已知未关联保持、6未知。重新运行原交通依赖：193已知部分静态证据完全不变，0物理线路变更；原405跨界边依赖图、原252物理对象全部比对相同。pin篡改、旧line source path、拒绝读取、伪造/不存在snapshot均不通过。2/2测试：`CITY_NATIONAL=1 XL_MAP_A_SEAM_MODULE=/path/to/xl-map-02-a-manifest.mjs node --test development/map-versioning/xl-map-02-b-editor-bridge.test.mjs`。无A独立仅负例一项；没有挂载新服务、浏览器/官网实测或真实权限/正式发布结论。
