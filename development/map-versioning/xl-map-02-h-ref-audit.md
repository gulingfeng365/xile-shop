# XL-MAP-02 H · 局部 Git refs 归属验收（独立工具）
仅检查现有本地 Git refs；不改工作树、分支或生产。不联网、不触发部署，禁 Git 懒载入与传输协议。执行前由人或统一集成方准备完整本地 refs。缺对象报错，禁止将未知判成通过。

配置 JSON:
```json
{"repo":"/path/to/checkout","base":"df9f7d64ef055fa51ee71226381734b749f8b79e","claims":[{"owner":"A","ref":"origin/codex/ho-xl-map-02-a-manifest-20261229","paths":["development/map-versioning/xl-map-02-a"]}]}
```
运行 `node development/map-versioning/xl-map-02-h-ref-audit.mjs config.json`；0 = 本地源码范围检查通过，2 = 存在越界、冲突、特殊模式或非共同基线，1 = 输入/读取错误。path 所有权为精确文件、目录或带 -/. 边界的 stem；Git NUL 记录解析，移动拆为原路径删除及新路径新增，两个方向均审。任何符号链接或 gitlink 变化需单独审核。输出已解析实际 SHA，逐组文件列表、状态、重叠及 claim 冲突；源码范围通过不代表实际合并无语义冲突。

实际 **R850 df9f7d64** 基线本地 refs 样本：A e1b35be6 3文件；B 41d90f73 7文件；C 3f7d4689 6文件；D e755b125 4文件；E c910ece1 2文件；F d0112fd9 2文件；G 9b792a8c 6文件；共30不同路径，0越界、0重叠、0 claim冲突，均为共同基线后代。这是指定refs的快照，不自动推断未来head或实际环境。H工具测试 `node --test development/map-versioning/xl-map-02-h-ref-audit.test.mjs` 3/3（合成 Git refs，含迁移、重复、符号链接、分叉、越界）。源码、候选运行、正式制品与正式浏览器状态分列，服务器负载/真机帧时间未测；独立组合测试由集成方另做。
