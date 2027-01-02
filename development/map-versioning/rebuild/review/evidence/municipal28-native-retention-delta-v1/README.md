# 市政28原址后原路保真：只新父实际28区增量

新父 #2547 exact fdb0a353a8c37a84ccc50902ebbcbc08d4446162，inventory raw94fe40a91ad693e5f3e2c3f1eb464f0468817021b0d811097e7b25b7ad6542d4，原址proof raw152b44706e57b8f0c292624df1edad7e828926b8f05e995cc958314916b892d7。旧 #2530 candidate inventory1a7ec156…，旧 signed map及其他268 raw候选未变化，旧原路径证明按其 exact bytes继承，不全国重复计算。

原1390真实缺失ID与新28原址280环街交集：130属旧768，8属旧509已有直接原native证据，142不属旧1390。实际仅28区460相关旧记录：305旧目标、149旧直达、6原113历史已证。新父130原native精确直接恢复，剩175（15区）继续原路保持，不正式启用；149旧直达及6历史原路均保，0新增退化。历史原768剩638＝未变区463精准继承＋本次175实际重验，不将130重复计为新原街。175在#2546 V2可信私有离线编译器方法下原geometry/旧cross/turn及双向均通过；986先前真实native有效的邻/外圈街全部保，0新增edge/cross/turn/未授权步行方向，0合法步道失去。448候选only非原签图cross排除。5项内部owner绑定负例正常。

**青岚两原住宅原路：** c8/c9（`xlb-yd-ql-01-main-0001-c8/c9`，slot0，`xlr-local-xlb-yd-ql-01-main-0001-9c`），原家庭门、站门9c-from、原购物门/同原店及班次不变。新28候选无遮与私有offline mask 实际完整native回执与#2530恢复的原路径**均深相等**，双向183.43749999998676m及204.3333333333201m，含原门access24.25m，原两向path digest保留。官网实际走路→刷新→到门进站验收未做，不能把static冒充玩家操作。

实际原V2安全静态算法、真实新候raw SHA与原源。原runtime/site无修改，不接受caller任意函数或外来graph，未签图/部署/路权激活。raw proof SHA `79cff894155817da9146517e0bd5d6e03c089aa4b92321da64e49fd83978e0c0`，rows SHA `6aaa09dbc28dd8ba278986ea465c2e513d9db504dd730adf54eed417335431ae`，gzip SHA `1f956add6e04f9d2bd0846715f3e14b9cdccf4ef14a27090a2403c26a03a6bbd`，Git逐字读回。附历史精确静态重演源码 `review-municipal28-original-retention-delta.mjs`（实际执行同核心，CLI追加语法检查）。将56真实候选/review文件按SHA映射为实际文件路径，原path逐byte SHA验证：

`CITY_NATIONAL=1 node development/map-versioning/rebuild/review-municipal28-original-retention-delta.mjs EXACT_NATIVE_CHECKOUT EXACT_SIGNED_PARENT PRIOR_2530_INVENTORY NEW_2547_V2_INVENTORY NEW_2547_PROOF NEW_2547_RAW_SHA_INDEX EXACT_2535_1390_GZIP_B64 EXACT_2530_QL_PROOF`

未来合法地图签名、受签身份/原街白名单接入与官网验收须独立，不可自动激活。
