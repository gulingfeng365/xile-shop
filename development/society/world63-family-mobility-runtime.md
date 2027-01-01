# 全国家庭车辆入口

关联 #29、#32。仅供统一组装和审核。没有替换共享 Worker、地图源文件、正式入口或资产包。原世界、银行、登录、地图和既有角色仍为唯一来源。

## 组装

在已生成全国地址与模式头的原始源文件集合上执行 `tools/world63-family-mobility-compose.mjs` 的 `composeFamilyVehicleAssets(assets)`。输入为从根路径到源码文本的 Map。输出 next 仅对地图主文件、全国 HTML 和原社会模块添加缓存版本与入口，增加 7 个家庭界面模块。原有同名文件、缺少锚点和重复装配都会中止。用原组装器压缩后交给原站点。不要用验收数据源代替正式源。

```js
import {createFamilyVehicleRuntime,familyRuntimeAuthority} from './world63-family-mobility-runtime.mjs'
const runtime=createFamilyVehicleRuntime({
  site: world63OwnerEntry(files),
  bank: originalBankWorker,
  manifestId: approvedC38ManifestId,
  readModes: readExistingRegionalServices
},familyRuntimeAuthority)
```

- 在持有方已批准的全国分支上挂接 `runtime.worker.fetch`。若传入已包含银行的完整站点可省略 bank。原登录页、世界、时钟和其他路径保留原路由。仅在已有同源全国社会接口策略的 HTML 响应中追加三个精确同源路径，不授权通配地址。无有效会话、模式或世界版本不能读写。
- `/api/world/world63/society/family-vehicles` 仅读取本户，核验不足显示待核验。车籍、实际停放、地图实车三者独立。未接入客运持有方时仅提供步行，不凭模型声称公交、出租车必然可用。可见车辆数量不由车籍推断。
- 本人车籍摘要仅显示本人驾驶资格的剩余游戏时间。未核验或已停用时显示待核验。驾驶资格、行程安排、车主授权分开处理。仅当本次授权有效、原车存在并处于可提车、已核验车门或驾驶中状态时，出行方式才列出驾车。凭据号、车号、同户人证件及账户均不下发。
- 后缀 `/finance` 为本人购车、停放许可与车贷结算通道，含未成交申请撤回、提前还款和结清。仅提交界面所示操作的独立引用。原人、原库存、时间、车位和明细在服务端核验。两秒约束仅用于到场位置新鲜度。阅读与选择不消耗贷款期限。不同执行实例竞争时结果可能先返回冲突，重试必须用原单核对。
- 后缀 `/use` 为本人或同户驾驶人授权。经家庭活动持有方调用 `approveFamilyUse`，必须有当前两人身份与修订、原车籍、现行保险、驾照、通勤岗位或活动、真实停车许可、清单和地图版本。该安排本身不发钥匙。原车主另行确认。无车门位置凭证不能出发。撤回前检查未用授权和已在途车辆，禁止撤回后复活旧页面。已有行驶授权过期可由持有方调用 `offerFamilyRenewal`，原车主须另行确认，原车和实时位置均不变。完成后用 `closeFamilyUse` 释放两位参与人的日程。持有方接口始终留在服务端。
- 地图用 `mountFamilyConsole` 的 onRecovery、afterPresence、walk 与原地图输入衔接。界面可在「城市生活 → 车队 → 家庭车辆」查看车籍、车款与用车。驾驶者当前运动仍需地图持有方的真实 presence。浏览器场景中的到店、贴门、入座由原隔离运动与 presence 夹具提供，没有以按钮控制地图跳转。该组装没有代替地图控制器或宣布全国道路放行。
- 只有既有服务端事件处理器可以调用 `runtime.step(env,{kind,city})`，kind 为 buyer、payment 或 drive。可省略 city 使用全国顺序。不得把此函数作为 Worker 路由或通过客户端设置清单。不得在授权前启用任何调度、迁移或发布。

## 验收与回退

在仓库根目录运行，若要包含隔离 Workerd D1，设置 MINIFLARE_MODULE 指向 Miniflare ESM 入口。浏览器用本机 Chromium 与 Playwright，拒绝外部站点。所有身份、审批与资金为临时验收记录。

```sh
CITY_NATIONAL=1 node development/society/world63-family-mobility-runtime.test.mjs
CITY_NATIONAL=1 node tools/world63-family-mobility-runtime-browser.mjs
```

原站点重绘时保留面板，离开车队、退出登录或换角色销毁。停用先禁用新安排与新交易，保留已出发、停回、债务与支付对账能力。仅在内容仍精确匹配时用 undo(next) 撤回本次入口改动，随后走 #32 的原版本回退程序。不得删除现有车、历史回执或余额。
