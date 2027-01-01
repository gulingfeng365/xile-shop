# 家庭车辆与区域占用

对应 #29、#32 的 [分工](https://github.com/gulingfeng365/xile-shop/issues/32#issuecomment-8117523662)。本模块依赖 #1007 的授权行驶记录及 #1016 的同库协调器，仅导出服务端函数和候选 DDL。导入模块不会建表、启动任务、放行交通或生成车辆。

## 读取与边界

服务端用真实地图和 #1016 的 `regionalCellsForRect` 创建 `createFamilyTraffic({map,regionalCellsForRect},familyTrafficAuthority)`。在已验证的观察者和世界时钟上下文中传入 `env` 与 `{epochId,epochAt,topologyHash,worldVersion,worldMs,nowMs,rect}`。地图、时间和版本来自宿主，不能接受客户端代填。

单条范围查询读同一世界头下的活动行驶、驾驶员和原产权。每辆车只读最后一段已提交轨迹。用车型半对角线扩张前后位置包围框，涵盖转向时车角，可能比实际车身占用更大。返回跨格稳定的摘要和分段回执，不下发人员、牌照、明文产权号或完整轨迹。范围超过 9 格、候选超过 128、身份或停车修订不符、观测超过 2 秒、缺失旧端点、不支持的层级等无法核验情形均拒绝。索引限定活动记录，避免扫描全国家庭。

`private-commercial-moving` 中此读数仅覆盖有家庭行驶会话的私家车。`complete` 和 `authorizesMovement` 始终为假，结果为空也一样。其他私车、营运车辆、其余五类来源、时间窗完整性、权威水印和签发权限均须由各自持有方确认。不得以页面车辆、日程或分配意愿补齐。车辆的正式位置仍由 #1007 判定，区域读取不接受驾驶输入。

## 同库并发

统一队列审核候选结构时，先确认 #1007、#1016 水印与原停车保护已安装，检查或自然排空旧版在途行驶记录。旧版 seq 大于零却没有上一端点时，不得猜造轨迹或强制回库。`familyTrafficSchema` 为一项范围索引和三项触发器。出发、行驶、停回与相交格的旧水印失效同一事务提交，依靠 #1016 撤销旧帧并拒绝冲突租约。只续期或无变化的进度校验不改区域。取消或过期后可以同进度重试。D1 触发器也计入 changes，#1007 使用 RETURNING seq 验证进度。

`storage.writeState` 保存实体使用 INSERT OR REPLACE。SQLite 关闭递归触发器时，旧行删除不会触发 DELETE。#1016 的 1dcc677e 版本在“旧行已停车、新行已驾驶或无车”时会遗漏旧格。可单独安装 `familyReplacedParkSchema`，在替换私家乘用车型旧行前，按 #1016 停车保护相同的 1024 范围撤销 registered-parked 水印。原停车持有方若已处理覆盖写，省略此桥接。撤回候选须先停止对应区域发布、等待租约结束，由统一队列移除新增触发器和索引，保留原产权及行程。

## 复验

在已集成 #1016 的目录中可以省略 FAMILY_REGION_ROOT。单独分支仅跑第一项。指定外部路径后必须加载真实协调器与两份候选 SQL，依赖错误会失败。

```sh
CITY_NATIONAL=1 FAMILY_REGION_ROOT=/path/to/1016/development/society \
 node development/society/world63-family-mobility-traffic.test.mjs
```

加 `MINIFLARE_MODULE=/path/to/miniflare/dist/src/index.js` 后第二项改跑无持久化的原生 Workerd D1。使用 #1016 1dcc677e，在普通地图与全国地图 SQLite 各 3/3，通过 D1 联测 3/3。六类完整来源只存在于隔离测试，真实协调器拒签家庭部分来源。租约内写入失败后刷新仍为原点，取消后同一进度只前进一步，仅相交移动格与帧失效。第三项用原家庭授权出库、实际通勤路径与合法目的地停车验证两类撤销，保留非相交格与公交水印。以上不代表正式数据库已安装或全国车辆已落地。
