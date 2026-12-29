# #1420 / #1642 匿名当前活动地图只读读出（候选）

## 三类证据绝不能混为一谈

- **匿名模型**：只读 #1642 的完整全国封存 head→国 seal→当前区 seal→head 复核。固定原 v6590 manifest；296区和2500万人总量，逐区人口与正式静态索引完全一致。活动为计划，不是实际在场、职业、住所、采购、出行或工资。没有全国 seal 明示待封存；已产生区 seal 也不可显示为全国同步。展示的是 raw elapsed 世界时点，非显示日历。
- **画面**：原 authenticated scene feed 最终已核验的已有模型计划数量；真实绘制数量仅由浏览器当前帧的既有 formalVisualCount 提供。服务端 actualRendering 永远 null，不凭 modelPlanCount 假称画面数量。
- **正式身份与位置**：正式 player 成员、UID/CID/代际、角色存续和18秒内正常认证心跳匹配后，才计入全国登记在线身份 aggregate（心跳不证明位置）。当前观察者必须已有原真实 motion receipt，原 nearby motion owner 返回最多12个正式位置候选，再逐个复核已有 head/receipt/地图；计数不泄漏 CID、坐标或私有轨迹。不证明已经绘制、实际通勤或到岗。缺任何必要证据显示未核验，不填0。

## 按正典 release 配置显式选择封存版

- `narrow-v3`：`current-phase-v3/<manifest>/seals/`，lane 16384。
- `wide-v1`：`current-phase-v3/<manifest>/wide-v1/seals/`，lane 65536。wide host 由独立组测试，当前尚未宣称已正式运行。两版 kind、字段相同，前缀及 lane 宽度明确不同。
- 不猜测布局、不跨版回退、不混合不同时点。任何一版无完整 seal 即不可用。四个有界精确 R2 GET，不列目录、读 lane 原始档或加载人口原数据。reader 不使用 host advance、alarm、queue、lease、写权限或当前 model write scope；已封存历史可独立只读。
- #1633 是原正式紧凑计划人物的历史活动证据，不是2500万匿名当前模型；两者互不替代。

## 统一集成者最小接入（共享 feed/asset 不由本 PR 直接修改）

在现有 `readAuthorizedFormalLocalScene` 完成原认证、地图/viewport、人物 overlay/append 检查、形成最终 base DTO 后，按明确站长授权的只读配置传入：

```js
const readoutReader = createCurrentAnonymousSceneSummary({
  archive: /* 已核验#1642/#1648输出的只读R2 binding，禁止读取其他桶 */,
  layout: /* exact narrow-v3 或 wide-v1 compiled pin */,
  enabled: () => /* 原授权的独立公开聚合读 gate；不依赖模型写 scope */
});
const readPositions = createVerifiedNearbyPositionAggregate({
  motionRuntime: /* 原正式 motion runtime + capability */,
  readMotionContext: /* 原 server-side formal motion context owner 与已认证 actor */
});
const response = await attachCurrentActivitySceneReadout(env, ownUid, finalBaseSceneDto,
  {modelReader:readoutReader,readPositions,timeoutMs:1000},currentActivitySceneReadAuthority);
```

不新增公共任意坐标/任意人物查询；只读原已认证 viewport 区码。原 scene DTO 未通过原校验不得调用。本 helper 只能用于已有认证 read feed；不把授权 capability 暴露 HTTP、前端、任意请求参数。优先复用现有 base scene 请求，前端每个真实区切换或至少30秒间隔才请求附加 readout；不在每帧、committed extra layer 请求或普通8秒场景刷新中无条件读取 R2。附加读取最多1秒，失败/超时不延误或替换原地图人物；独立旧数据不跨身份、区或世界版本误用。

浏览器 overlay `status()` 在相符的 base payload 读取 `currentActivityReadout`，复用原 `formalVisualCount` 和当前合并后的 `plans`：

```js
const extra = formatCurrentActivitySceneReadout(status.currentActivityReadout,
 {renderedModelCount:formalVisualCount,verifiedPlanCount:status.plans});
```

可在现有 HUD 紧凑状态或详情区显示，禁止创建新人物或改变路线；没有新增按钮或全屏遮挡。服务器不写实际人数、坐标或移动回执。移动/切换视角/刷新时遵守原场景身份、区、viewport 和 version fence。

## 隔离验证与待正式验收

Node24 实际 SQLite + R2-format 合成测试：两种 lane layout、4 GET、缺区/坏 hash/不同世界/头推进/越权/未知版、登记在线代际与身份匹配、未封存明确标识、实际渲染和正式位置隔离。当地真实静态人口索引296/296与原目录逐区匹配。原 #1642 sealer 真实代码在内存隔离 R2-format 生成完整296区合成活动封存，未完成全国 seal 之前 reader 拒绝；seal后4 GET读出通过。合成活动并非生产结果。Miniflare Workerd 正常临时目录创建失败（只读环境），未宣称真实 D1/R2/浏览器验收；正式发布 owner 需要按绑定实际版本、合法专号/客户端验证，再显示已封存事实。wide output 实测由独立 host 组确认，reader 只按已确认 schema 接口测试。

本 PR 不改变共享正式代码/部署、不启用队列、不发放人口或运动授权。
