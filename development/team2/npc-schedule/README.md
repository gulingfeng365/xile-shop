# 第二开发团队 NPC 日程行为接续审计

## 范围

本分支只记录 NPC 日程行为与合成测试的接续工作，不修改 `site/` 页面、公共接口、生产绑定或数据库。

当前主线已有 M44 NPC 语义策略与服务器边界：

- `development/v44/npc-policy/npc-policy.js`
- `development/v44/npc-policy/test.mjs`
- `development/v44/npc-server/npc.js`
- `development/v44/npc-server/check.cjs`

仓库 `AGENTS.md` 明确允许 Work 从独立 NPC 日程行为模型/合成测试开始。

## 已确认的行为边界

现有策略已覆盖：

- 三个固定 NPC 身份与不同语气；
- 话题识别、连续追问与回忆；
- 否定、犹豫、隐私、未验证事实和账户操作边界；
- Unicode、输入长度、未知 NPC 与时间间隔限制；
- 服务端请求去重、重放、顺序写入、玩家/NPC 隔离及限流；
- 离线 Miniflare + 两个临时 D1 的合成回归。

## 第二团队后续任务边界

1. 不直接改动上述已有文件，先以独立的日程模型和合成夹具验证行为。
2. 任务输入只使用虚构 NPC、虚构玩家和临时数据库。
3. 任何接入 `site/` 或公共 API 的改动必须单独协调并建立 PR。
4. 交付必须附实际测试命令、通过/失败结果和回滚提交。

## 验收命令

在完整仓库工作树中运行：

```bash
node --test development/v44/npc-policy/test.mjs
node development/v44/npc-server/check.cjs
```

本分支本身不声称替代上述测试，也不改变生产部署。

## 当前结论

现有 NPC policy/server 已有较完整的对话边界与合成回归。下一项可独立开发的增量应是**纯数据驱动的日程行为模型**（例如按世界时间计算工作/休息/通勤意图），并为该模型新增独立测试；暂不接入页面和生产 Worker，避免与第一开发团队 M39/M44 文件范围冲突。
