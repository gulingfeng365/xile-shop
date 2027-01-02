# R1262 西沙街俯视停车肩边界区分（仅源码候选）

2027-01-02官网 QA6 截图14:28（主代理持有，未复制个人画面）：西沙街显示9406·11561，横路出现灰色突变。HUD 为一基数，实际 i=9405,j=11560；真实签图 xl-map-02-05f56dbbb7a3b6f9ac5af2f9。原完整 source static owner 核验从目前正式 Worker、modern entry 与签图直接读取，不另启动游戏环境。

实际西 i9404 是 retained native 四车道在边界收窄到 72u 半宽；东 i9405 是 signed 72u 半宽。原道路编号 street/junction-240802644/junction-240802645，真实边界 x7900200，中心 y8323640。原 native 34u shoulder 与 signed 60u停车肩、48u人行道具有不同物理横断面，两条已核斜切人行过渡（144u、半宽12u）仍需保留；不能靠虚构道路或改变地图规则抹平实际差异。两侧±72u属于原道路，±73u及±132u不属于。原 signed 顶视停车肩颜色#78897e 与驾驶路面#747f77过近，视觉上把非驾驶肩误认成突变车道。#1882 只改第一人称普通两车道 native→signed 渐变，不覆盖本处四车道 taper 与俯视。

仅改三处 signed 停车肩原绘画颜色为独立中性暖灰#aaa28e，并更新五资产原缓存链；原道路、车辆/人行分类、停车位及实际原权属均不动。真实过渡仍会显示物理肩宽差及斜接；本修仅避免把肩宽差误读为车道断阶，实际官网视觉验收仍待主代理。东台街另一现役截图同样表现可疑，但本静态证据只证明西沙街精确位置，不宣称已覆盖东台几何。

静态：原 exact 72 模块中只组成一个 entry候选；5原叶+entry语法检查、精确逆向、篡改拒绝。可重复：
`CITY_NATIONAL=1 node tools/audit-r1262-xisha-street-seam.mjs WORKER_JS ACTUAL_ENTRY SIGNED_MAP_ROOT`
`node tools/compose-r1262-signed-shoulder-material.test.mjs ACTUAL_ENTRY`
非官网验收、不部署、不签图、不改正式数据或权限。源合后独立官网复验。
