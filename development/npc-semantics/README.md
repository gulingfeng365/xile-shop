# NPC 语义与公投 · M42 候选

基线：喜乐.shop M41，GitHub `ddfe4515eb8a91c37e9d870ea801255748e2cabf`。本目录不写生产数据、未部署。

* 语义层读取游戏内提案说明和选项，区分维持现状、否定、隐含对照和条件；对话解析另外保留意图、事项和条件。模型不产出选票、人数或资格。对话的 `unclear` 仅可用于让 NPC 追问，不可冒充明确承诺，也不能自动执行交易。
* 首批 150 个稳定的虚构 NPC UID 与 M41 街坊名册逐一核对。使用公开可复现的试验偏好与参与模型，每个 ID 每场最多一票；效用平手不计入有效票。只做游戏模拟，不读玩家属性，不进行真实政治推断。
* 新公投在发布批次中原子写入玩家名册、候选选项、NPC 票箱及公告。语义不清、模型截断、服务失效都不能跳过 NPC 计票。旧场次不补造 NPC 选票。截止前均不显示按选项票数；截止后分列玩家票、NPC 票和合计。
* 游戏公投及通用语义接口使用同一模块。开放式对话尚未接到便利店或手机；真实私聊不参与验证，也不作为公开提案输入。
* 六组探测为真实 Gemma API 合成内容测试。最初批量请求被截断，第一次单条探测曾返回多余字段或猜测副作用；保留反例。修订后各项输出通过结构门和指定语义断言；两条对话的条件得以提取但模型标成不确定。不是广泛准确度评估。未接正式资格、权重规则和 Workers AI 配额治理，不能将合成结果视为已举行公投。
* 在确认试验人口口径与公开计票规则、上线质量和成本保护之前，不用 M41 的纯玩家入口发正式公投。

## 复验

将 M41 发布包解压至 `base/`（仅需 `_worker.js`、`elections.html`、`elections.js`、`referendum-admin.js` 和 `neighbors.js`；可从对应提交的 `site/` 复制），`baseline.sql` 来自 M41 的 `development/elections/server/schema.sql`。

```sh
python integrate.py
npm ci
node assemble-model.mjs
node proof.mjs
node proof-worker.mjs
```

`proof-worker.mjs` 使用本地 Workerd 和实际 D1 实现，AI 返回为已保存的真实模型结果夹具，不通过发布端产生真实用户投票。`src/production-schema.sql` 只适用于独立选务库；生产方案还需经过备份和灰度验收，不应将迁移用于玩家主库。
