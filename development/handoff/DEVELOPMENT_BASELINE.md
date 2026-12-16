# 统一游戏基准

接管分支 handoff/six-teams-v1 从 origin/traffic-junctions-63 的 29443bf 创建。该点比 main a65156b 多132个提交，413个文件有差异。已补齐浅历史，检查98个远端头、20个PR和0个开放Issue。89个分支有独有提交，不能由此断定全都可合。当前环境接管前只有 /workspace/xile-shop 一个工作树，干净，无 stash。local district、engine、preview 均有对应远端成果，其他本地分支已在基准历史内。其他机器、Dot 未推送修改及私有部署无从核实。

SOURCE_AUDIT.json 保存逐分支 SHA、最近主题、共同祖先、独有及落后提交数、变化文件数和样本，PR 的状态、头 SHA、目标和 URL，以及本次公开资源哈希。以下按归属逐件比对，PR 可合并性只针对 GitHub 目标分支当时状态。

- 已合 #1、3、4、6、7、8。开放 #20 已进入本游戏基准，勿重复合入。#19 CITY/VISUAL 分拆室内和模型，#18 天气，#17 MACRO，#16 CITY，#15/14 LIFE 日程，#13/12/11/2 VISUAL 模型链，#10 SHARK 预览与投票回放，#9 Dot 大更新对 main 冲突，#5 SHARK 部署预算。先确认 PR 提交之间祖先关系，避免重复引入派生资源。
- Dot 另有 gameplay-release-2026-12-15、银行存贷、政策执行、身份、角色、电话、居民、日程与婚姻系列。逐个核迁移号、目标环境和原负责人写权，不把分支名或发布记录当作在线验证。分支级对比用 git diff 29443bf...origin/分支，另用 git diff 29443bf origin/分支 检查净差。
- 公开 HTTPS GET 与无登录 Chromium 只读访问 /life、/city2d、/open-world、/explore、/phone、/bank。生活入口可见步行链接，步行页有两个 canvas 和街坊/带路操作，漫游有一个 canvas。city2d.js、city2d-art.js、city2d.css 与历史 2474aa75f72b7cc83a942e8a44ba6b50e77a2cde 逐字节相等。HTML 未证明整版相同。手机和银行仅确认页面可达。/open-world 和 GET /api/world/society 返回首页同一内容，不能视为全国版已上线。/api/world/clock 返回 scope transit-npc、revision 1、paused true、rate 0。未验证登录、写入、正式结算、全部后端绑定或其他域名。
- 本轮国家地理校验通过。全国测试51项、共用抽测43项通过，命令见整合档。早期双端驾驶、警员和司机同图、长测、性能属于历史证据，本次不冒充复测。旧负载复盘见 development/society/PREVIEW_LOAD.md。

---
v1.0 · 2026-12-16T17:08:49+00:00 · 游戏基准 29443bf41dfeb875bdc73ddce055bd716cdcbde9 · 接管有效，未授权发布
