# 全国职业目录候选：生产接线与验收

关联 #29 / #431。仅提供只读查询，不增加职业授权、注册 NPC、写存档、修改职级、安排岗位或改变现有招聘。

- 入口：城市生活 → 全国城市总览或招聘 → 全职业与用工统计。地图单位打开原招聘面板时自动选相应行业；全市统计不会冒称该单位人数。目录按需加载，地图与旧界面不依赖这个模块正常加载。
- 默认收起，不新增地图 HUD。查询使用既有行业及岗位名称，医生、教师、司机可检索；在服务端尚未列出保洁员时，目录把它标成候选，不显示虚构空缺。旧招聘、单位与「我的」维持原命令、权限和入口。原统计文案已把模型就业和模型空缺明确标注，不更改计算或招聘条件。
- 仅打开目录后，在正式 World63 会话调用同源 `GET /api/world/world63/society?feed=occupation&city=N`，带既有地图头，不提交 POST。兼容旧版 GET 无 feed、404、无权限、数据缺失、异城与来源不明：保留本地人口/劳动模型，正式统计显示未知而非零。页面另行接受同城验证通过的既有 GET 中的同一信封。隔离世界不得显示成正式来源。
- 数据契约：`occupationReadout` schema `world63-occupation-readout-v1`，city 为已请求整数，scope 为 `official` / `isolated`，asOfWorldMs 为非负游戏时刻，最多256行。行 sector 为现有 0–11；occupation 为空表示行业合计，非空为明确职业。modelPopulation 为城市口径，不跨行业求和；modelJobs、modelWorkers 分开；rosterCount、employedCount、scheduledCount、onDutyCount、unemployedCount 只从核验信封或有来源与修订的核验行读，未核验值为 null。零仅表示已核验的 0。重复身份分类行拒绝取值；非整数、错市、错环境忽略。服务端现阶段的 fixed-roster-only 仅为已核验的既有固定 NPC 名册，不代表实际就业、排班、到岗、失业或全部职业人口。行业指标不得填给具体职业。
- 集成时从**当前生产版本实际字节**按精确锚点调用 `patchOccupationSociety(currentSociety)` 与 `patchOccupationEmployment(currentEmployment)`。每处锚点必须只出现一次。逐字保留原 `const endpoint`、发请求的旧 `X-Xile-Map-Mode` 行和各既有缓存版本；新增目录请求用同一头。不得直接用 Git 的原始资源替换现网已变换资源，不得替换 `city2d.js`、HTML、鉴权绑定或改动生产数据。标准构建清单只加 `city2d-occupation-panel.js`；实际部署制品也须把新模块收入原静态命名空间。失败时保持旧版。回退为撤下本组静态资源变更，保留其他补丁及正式数据。
- Node 预检：`CITY_NATIONAL=1 XILE_PUBLIC_R466_SOCIETY=/path/to/known-exact-R466-society.js node --test tools/world63-occupation-ui.test.mjs`。可选本地 Chromium：环境还需可运行的 Playwright Chromium，`CITY_NATIONAL=1 XILE_PUBLIC_R466_SOCIETY=/path/to/known-exact-R466-society.js node tools/verify-world63-browser-occupation-ui.mjs`；有本机自备二进制可另设 CHROMIUM_PATH。也可将 XILE_OCCUPATION_AUTH_ENTRY 设为包含 #436 的独立仓库副本中 development/society 的本地路径，真实跑该候选的认证入口及内存 SQLite。脚本只启动一个短期本地服务，使用虚构账号和隔离数据；均不能替代官网实测。
- 官网实际验收：统一队列完成授权后核对当前部署与三份精确资源。以最小权限旧号在 320/390px 和桌面打开城市生活、在招聘和一个正式单位进入目录，检索医生/教师/司机/保洁，确认固定名册和其他未知字段及认证来源、切城市回读和关闭后地图不变；现有招聘及「我的」仍可进入。不补造账号资料、岗位或生产记录，不为验收注册/辞职；若实际写入是独立验收事项，按原规则另行授权。
