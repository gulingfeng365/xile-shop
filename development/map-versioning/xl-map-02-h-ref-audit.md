# XL-MAP-02 H · 局部 Git refs 归属验收（独立工具）
仅检查现有本地 Git refs；不改工作树、分支或生产。不联网、不触发部署，禁 Git 懒载入与传输协议。执行前由人或统一集成方准备完整本地 refs。无法读取比较所需的提交、树或变更前后的文件对象时会报错。未变化文件不做全仓对象完整性扫描。

请用完整 SHA 或明确的 refs/heads/... 引用。同名分支和标签的歧义、外部替换引用、父进程的 Git 索引和子目录相对路径不得改变审查对象。即使仓库默认忽略子模块，也会拦截 gitlink 变化。组合检查要求索引干净，包括仅用 git add -N 标记的路径。文件与目录互换时，须先逐字节核实取代旧路径的文件。

现行项目规则以官网作为唯一游戏运行环境。本组只供 Git 源码与文件证据核对。下文及同目录 H 组的历史隔离运行、浏览器与负载记录仅供溯源，禁止据此重启旧测试服务或判定官网通过。请按当前项目规则另行验收。

配置 JSON
```json
{"repo":"/path/to/checkout","base":"df9f7d64ef055fa51ee71226381734b749f8b79e","claims":[{"owner":"A","ref":"origin/codex/ho-xl-map-02-a-manifest-20261229","paths":["development/map-versioning/xl-map-02-a"]}]}
```
运行 `node development/map-versioning/xl-map-02-h-ref-audit.mjs config.json`；0 = 本地源码范围检查通过，2 = 存在越界、冲突、特殊模式或非共同基线，1 = 输入/读取错误。path 所有权为精确文件、目录或带 -/. 边界的 stem；Git NUL 记录解析，移动拆为原路径删除及新路径新增，两个方向均审。任何符号链接或 gitlink 变化需单独审核。输出已解析实际 SHA，逐组文件列表、状态、重叠及 claim 冲突；源码范围通过不代表实际合并无语义冲突。

实际 **R850 df9f7d64** 基线本地 refs 样本：A e1b35be6 3文件；B 41d90f73 7文件；C 3f7d4689 6文件；D e755b125 4文件；E c910ece1 2文件；F d0112fd9 2文件；G 9b792a8c 6文件；共30不同路径，0越界、0重叠、0 claim冲突，均为共同基线后代。这是指定refs的快照，不自动推断未来head或实际环境。H工具测试 `node --test development/map-versioning/xl-map-02-h-ref-audit.test.mjs` 3/3（合成 Git refs，含迁移、重复、符号链接、分叉、越界）。源码、候选运行、正式制品与正式浏览器状态分列，服务器负载/真机帧时间未测；独立组合测试由集成方另做。

## 当前集成基线的真实组合文件逐字节检查

`xl-map-02-h-composition-audit.mjs` 复用上述归属审计，不生成地图/业务接口、不改变任何Git ref。准备截至指定时刻的精确本地Git对象、**独占且静止**的隔离worktree（HEAD等于最新集成、index干净，候选文件只在working tree），然后：

```json
{"repo":"/path/to/local/git","worktree":"/path/to/disposable-composition","base":"<candidate common parent>","formal":"<actual latest integration SHA>","claims":[{"owner":"A","ref":"<exact remote A head>","paths":["development/map-versioning/xl-map-02-a"]}]}
```

```sh
node development/map-versioning/xl-map-02-h-composition-audit.mjs config.json
node --test development/map-versioning/xl-map-02-h-{ref,composition}-audit.test.mjs
```

除了归属/重叠，再核当前集成相对原起点的路径变化；即使候选和集成新文件恰好同字节也禁止重叠。直接比较所有原集成与候选相应Git blob（包括二进制）、文件模式、删除与额外未忽略路径；符号链接/特殊模式拒绝，不沿链接读数据。只核本地源码文件，忽略依赖、缓存等Git-ignore运行产物；不提供并发写入快照保证，不等同集成测试、部署制品、签名、安全验收或线上运行。退出0=源码组合验证通过；2=不符；1=无法读取/非法输入。

实际 **R855 7b5add7f5389245cbb232af33870de453426e3ab** （原共同起点 R850 df9f7d64ef055fa51ee71226381734b749f8b79e）：
- 精确8个已推源head：A d2368d0df090312418250491efc7a2a25d4aee80（50），B 7b2f596d1cb5c7e844b3f167ccb866b456775cff（62），C f0034936f6a27af237f8f0796bbdd0c5170c52f0（55），D 32cd875ced5f4866dddada81f41b2aa28590694e（25），E b8821c11f0de86dfd5fca86a844869180d29adbb（27），F c5429934eca8730abaf19fb6c658531192f66f57（44），G 02233e633991b740fcae025f691050e1e5d8aad4（57），H 7a7d7f9ffe4aca4f5cbf9b2d5e51623fffb315aa（3）。G所有权明确包括原选择接口，以及其两份大写文件名的任务说明文档。
- R850→R855 正式集成31路径变化，候选323文件无重叠、无越界。正式4631文件逐字节和文件模式未改；候选323精确blob，全4954文件166341048字节；组成摘要 `dd04dc5053b1e4bb411a8733e780759c9061a311f5eba7f04a464f9c672f3488`。首次窄path配置将两份G文档标为越界，核实责任范围后明确加入两条准确路径、重跑通过，非放宽所有目录。
- 独立合成Git回归7/7，检测正式文件变化、候选篡改、额外路径、模式、删除、symlink、staged index、错误HEAD和集成重叠；隔离工作树未修改正式Git分支、原档或签名。

实际R853兼容组合的上一批候选分别通过A原E/B/D评审和真实Chromium只读交接、B原archive405边界完整复验2/2（24,160原门；184静态已知边、368方向均缺可证两端接续，0全程）、C原252地块源候选/真实浏览器、D原3机构地标未放置候选、E 296区372层级滚动和真Chromium、F原6区14栋9层原SVG真Chromium。具体10项均为隔离候选，未认定正式容量、权限、导航到场或R853正式制品。后续head变动需要按依赖增量核验，不以快照冒称最新PR已经测试。

### C26 真实全国逐区流式输出对照（隔离，非正式地图）

旧不足候选同一个 C26 owner ac331a7e65e739f50279337c3a073c6bf0003b7d，原R850真实图层/A/B/D源pin不变。在新integration da6b9b51...隔离组成（C29几何和流式文件与C26候选源逐字相同）独立运行原 xl-map-02-c-deficient-alternatives.test.mjs，分别使用普通内存方式与 XL_MAP_C_ALT_STREAM_DIR 新目录按区保存，默认Node heap，单文件 --test-isolation=none，两次全5/5无skip。296区10,549原栋/25,698旧层/102,792旧号、逐区统计与审批队列摘要完全相同 130624e350d3587d08782525ec9857ecaf53120e491c462187f7fec27f9b9ad8；不同于历史C24的manifest总摘要仅C owner版本pin不同，不重标旧资料。流式真实档案39MiB，摘要 8b3b5b8511101efca5bfb9fa0415f79093eadd596add5c556bf08747b2e9cd99。

非流式全程150.92s、流式158.72s，14次每20地区采样RSS最大660→638MiB但中位604.5→637MiB；第二进程的累计子资源最大RSS/CPU统计受上次子进程影响，**不判定全程峰值内存降低**，仅实际证明同内容输出、按区保存恢复、范围与记录不缩减。新旧候选图层不等于合法施工；历史C24单图块曾有一项未观察到冲突，B24双图块已确认54原人行道样点冲突，当前新B26原bus静态净空亦独立阻塞其它替代方案，不以C历史总数冒当前许可。
