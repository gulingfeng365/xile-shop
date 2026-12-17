# 正式车辆持久停车：R101 接入边界（尚未接线）

基线 `8d4370e`。用正式 Owner + Cutover 路由和本地 SQLite、1.5× 双相位时钟复测；没有访问正式账号或改动生产。

| 现有入口 | 核验结果 |
| --- | --- |
| `GET /api/world/world63/society` | 已登录 UID 可读自己的角色（有则附 CID）和当前租/购车档案；该档案可证明已登记的提车资格，不包含实际停车记录。另账号没有前一车的档案。 |
| `POST /api/world/world63/society/presence` | 是街面可见位置样本，不是车辆实体 ID、当前道路占用或停车证据。正常车辆位置报告只写临场位置；不增停车记录，不改世界状态、回执或账本。 |
| `GET/POST /api/world/world63/society/parking` | 没有正式入口；本地按正式路由均返回 404。 |
| `world63VisualReturnScope` | 绑定 UID、世界初始化纪元、角色世代，两个同世代不同 CID 会得出同一值。只可作为页面范围提示，不可替代实物资产、CID 或场景证明。 |

现有测试候选不等于正式挂载：[d80266a](https://github.com/gulingfeng365/xile-shop/commit/d80266add39d414e2994caaa09022e8c1223e35e) 读取隔离表 `world63_parked_pose_fixture` 并拒绝把展示当上车许可；[2439dd8](https://github.com/gulingfeng365/xile-shop/commit/2439dd8549ea01a9bd70e825b6704b6e65620ddb) 记录从已有可信车位起步的真实地图和双连接隔离验收。两者均没有 R101 的正式运动、车位或挂载来源。

接入次序：正式车辆记录须给唯一车辆 ID，转租、还车、保险过期、换代后不能仅凭旧车牌重新匹配。读记录前用当前已认证 UID、明确 CID、角色世代和世界初始化纪元比对；读成功也不能自动取得上车权限。首次登记停车或更新实际位置只能由服务端同车同人的可复验驱动事件与真实车位占用产生，正式共享运动时钟、连续终帧、车体净空/步行下车、占位竞争和事故断流都要有证据；无来源、不匹配或车况迁移中一律不作为已保存位置。此轮不启动或修改新接口。

验收：`CITY_NATIONAL=1 node --test development/society/world63-parking-production-boundary.test.mjs`。
