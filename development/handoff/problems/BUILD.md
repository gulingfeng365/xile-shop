# BUILD · 单栋建筑与装修

[总台账](../PROBLEM_BOARD.md) · [任务说明](../07_BUILD_TEAM.md)

| 编号 | 优先级与状态 | 负责人及任务 | 问题与证据 | 下一步与关闭条件 |
| --- | --- | --- | --- | --- |
| BUILD-P001 | P0 待核实 | BUILD · XL-01-BUILD-01 | 银杏路住宅与稳定套号的对应关系未验收。参见 [CITY-P001](CITY.md) 及中心事件 d902ca3a 的合成关联限制。 | 经中心提交样本映射，验证旧档重入回原址、不同住宅互不串档，拆建后拒绝旧键。 |
| BUILD-P002 | P0 处理中 | BUILD · XL-01-BUILD-01 | 独立加载、装修增量与存储开销缺验收数据，起点 dc73b56。 | 对比空房、装修后和重复编辑后的字节量，验证室外不加载室内明细、保存重入一致、冲突拒绝与回滚。 |
| BUILD-P003 | P0 受阻 | BUILD · XL-01-BUILD-01 | 正式权限及资产写入缺权威回执，参见中心事件 478e3df0。 | 先用隔离夹具测试越权与重放。待 SHARK 在中心确认授权接口并联测通过后关闭。 |
| BUILD-P004 | P1 待处理 | BUILD · XL-01-BUILD-02 | 空地设计约束待对齐。现有 Place 契约只列建筑与门牌。 | 向中心提交地块边界与工程状态需求，验证越界、占地冲突、取消与竣工回读。 |
| BUILD-P005 | P2 待处理 | BUILD · XL-01-BUILD-03 | 家具、建造与社会经济事件的消费方式待定，见 Receipt 候选契约。 | 通过中心核定消费字段，验证只统计成功回执，重放不重复、撤销可追溯。 |
| BUILD-P006 | P1 待验收 | BUILD 道路专项 · CITY、VISUAL 复核 | 试建街区 road-962793970 有 4 棵树根在车道内，126 个建设街区共 480 棵。楼宽外偏及大道植树坐标未按实际车道留空。 | fa605d9 移动树根并同步碰撞，126 街区仍有 1528 棵树。扩检 25295 个街区、252218 棵树，每棵碰撞区 9 点通过。待共享整合复验。 |
| BUILD-P007 | P1 待整合 | BUILD · CITY · SHARK | 62cfb73 与 CITY 8c26a95 用 git merge-tree 核对有两处冲突。site/city2d-development.js 的 structure 和 site/city2d.js 的 roomKey。当前 integration/xl-01 dc73b56 无冲突。 | 保留 CITY 的 place、tower 和楼层计算，仅为有 exterior 的试建楼优先使用自定义层数及几何。以 currentRoomAddress 统一正式地址，区分试用 101 和 102 的 legacyRoom，重测在线位置、占用保护、跨层及两户隔离。未直接改动 CITY 分支。 |
