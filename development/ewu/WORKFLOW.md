# 喜乐.shop 开发工作量与效率审计 V1.1
统计入口放在私有仓库的开发目录，不打包到游戏网站。不记录模型调用、Token、模型额度或衍生指标。

## 每轮流程
1. 开工前从实际待修改的 Git 基线记录 HEAD、范围、任务合并关系、预期成果和可观察的验收标准。没有固定基础权重的历史变化只计可核数据库/仓库事实，不追补 EWU。
2. 实现人保留完整 Git 提交与测试证据。独立审核人给出实际验收结果、质量分、可复核证据和对应提交。未通过、无独立质量分、匹配错误版本和重复成果不计 EWU。
3. 使用采集器计算基线至交付的 Git 净变更以及所纳入 Git 提交间累计变更，标记工作区反复编辑等不可获取的量。净变更不是有效工作量，也不替代功能验收。
4. 运行仪表盘汇总。日、周、月均按 UTC+8 结算；周一为一周开端，跨期的轮次归完成时点。并行或各代理的贡献不得将同一成果重复加到项目总量。
5. 只在真正完成后记录部署 ID 与环境、实测前后质量和性能；隔离测试与线上证据不可混淆。保留审计摘要和匿名证据，不传秘密、私有玩家数据及未公开选票。

## 本轮边界
- 生产前的主分支为 `79b63f564898379f7aa5f1e30ce4171e1782348d`；后续轮次使用创建计划时的真实 HEAD。
- 政治 NPC 名册发布作为可查历史样本。Git 净变化由工作账号的 compare API 核验；没有前置计划和质量分，不能追补 EWU。
- 指标缺分母或没有采集时为 null／不可获取，不能用 0 冒充数据。回归率/返工率要基于可去重的缺陷、任务或重开记录。同一局部功能不被当作全局质量提升。

## 命令入口
从仓库代码根目录起跑，原始材料在私有工作目录（例如 `$HOME/xile-qa`）：
```sh
./development/ewu/round.sh start --repo . --spec "$HOME/xile-qa/spec.json" --out "$HOME/xile-qa/plan.json"
./development/ewu/round.sh finish --repo . --plan "$HOME/xile-qa/plan.json" --record "$HOME/xile-qa/record.json" --out "$HOME/xile-qa/report.json"
./development/ewu/round.sh dashboard --input "$HOME/xile-qa/report.json" --out "$HOME/xile-dashboard"
```
成品仪表盘从本地打开 `index.html`，不作为游戏的公开页面。跨轮用报告列表或目录；没有证据的字段仍为空。
