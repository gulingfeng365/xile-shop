# R1263 原普通本地车辆连续合法右转：源码修复

当前正式R1263 entry966e99… 原ambient dca5c275…（只读CF逐字核）。原 `parkTurnStep` 完成转弯后仍永久留下 `parkTurn`。原 `parkApproach` 会拒绝已有此字段的车，主循环优先旧回执式本地marker，因此同一普通背景车辆在第一真实T出弯后即使继续正向行驶，下一真实T也不会核实新的合法转弯。原时间表路径仍可能提供旧目标，不可直接删除旧marker然后让旧目标夺回。

真实签图 YD-XL-XLC-YX 原当前(9457,11562) 东行无直行、右侧南行合法；经两条真实无restriction道路到(9457,11564) 南行也无直行、右侧西行合法。两T相距1440u，原真实lane 72u，不改变道路或权利。静态源码A/B：用真实两T的纯几何和实际原函数，旧第二查询被旧marker拒，新在整车车尾清过原接收路肩阈值后可重新核新T；原位置、朝向、route不改变。该受控纯函数输入只用于源码检查，不代表实际车辆已行驶。

只针对普通非bus本地ambient、真实measured right turn。依据已经由原solver接受的同车body，同原接收方向、surface、同坐标、车尾完整清出（原 reservation 相同距离）后才解除旧marker；保一个本地 continuation bit，使迟到的原nominal不能夺回实际车。未完成、位置不一致、错误方向、其他层、非法body、公交等仍保原路径；原地形、方向、实际碰撞/转弯reservation、法定车籍或玩家/正式NPC全部不动。不是新增道路、权限、交通生成。

V2 精确六源码区间，与之前主代理native witness 11原区间全不重叠、双顺序合成同hash（仅source proof），不重做其功能。两原ambient和roadClosure import同步cache。原现代entry单候选a6a2db7c…（未发布）；如果根组包共享city，保其其它cache变化同时更新这两处。

`CITY_NATIONAL=1 node tools/audit-r1263-measured-turn-lifecycle.mjs ACTUAL_WORKER ACTUAL_ENTRY SIGNED_MAP_ROOT`
`node tools/compose-r1263-measured-turn-lifecycle.test.mjs ACTUAL_ENTRY`

未官网实际验收、不启动隔离游戏、不发布、不写正式数据。

## V2 独立复审修正：原route不是现行物理车道
原V1保同一route，但第二次转弯后如果回到原axis而实际已换row/column，旧 `curvedQueuePose` 可能把原route首段中的列/行当作当前physical lane，产生横位错。真实云岭 YD-YL-03-D05 (12012,6986) 北向右转东，经四条原无restriction道路到(12016,6986) 东向右转南。原route v12012… 时，第二次出弯实际x=10093824，原曲线函数却给x=10090464，差3360u。V2只对已离开原analytic的同本地普通车，取当前已接受车位所在真实tile和当前axis/dir，核lane侧偏/真实路面，连续30u内原规则目标和4u检查，导向局部actual坐标及插值；未知几何、错向候选不横跳。原route仍稳定，不把geometry frame当业务ID。未转车及原curve函数字节不变；真实保留native弯道(9398,11597) bend=-32 的新局部曲线目标及中点与原合法curve精确同。原XLC h→v→h反例也保持新实际row。旧V1候选作历史废止，仅V2 exact可继续审查。

旧V1证据名称保持以便链接稳定，文件内容为V2并绑定对应新source SHA。正式发布/官网验收仍未完成。
