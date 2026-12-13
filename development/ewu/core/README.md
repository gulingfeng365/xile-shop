# EWU 1.1 · 可复核统计内核

Python 3.10+、Git，标准库。**仅统计提交对象**；本地未提交、误删又复原且未提交、编辑器保存次数均无法取得。仪表盘另用同级 dashboard/report.py。输入输出放在站点发布目录之外。禁止提交私人原始证据或把夹具合并进真实报表。脚本不运行仓库代码，不写 Git，无远端认证需求。使用可信完整克隆和标准 Git 配置。

## 快速操作
1. 开工前写 spec.json，固定唯一轮次及结果 ID，任务的作者、模块、路径、预期成果和验收标准。示意（不是真实成果）：
   ```json
   {"id":"demo-only","tasks":[{"id":"T1","outcome":"broken-grid-repaired","kind":"bug","module":"store","authors":["maker-a"],"scope":["site/store.js"],"expected":"恢复商品列表","criteria":"商品分页、列数及回归验证通过"}]}
   ```
   `python3 ewu.py start --repo /path/to/repo --spec spec.json --out plan.json` 自动锁定 HEAD、UTC 时间与校验摘要。及时将计划交给独立复核人留存或记录于不可修改的审计日志，摘要本身不能证明时间或作者身份。请勿以回填计划给既有成果计分。
2. 提交开发成果，锁定完整的目标提交哈希。独立复核人核对作者、范围、数据及客观验收依据后为每个独立结果签发一份 audit.json，记录真实提交、计划的 plan_sha256 字段、复核人的身份、实际评语、0–100 分、通过与否、实际通过的变更文件与原始证据。根文件 record.json 中引用它：
   ```json
   {"current":"目标完整Git哈希","end":"2026-12-14T03:00:00+08:00","audits":[{"file":"audit.json","sha256":"审计文件字节的SHA256"}],"observations":{"file":"measure.json","sha256":"观测文件字节的SHA256"}}
   ```
   ```json
   {"id":"T1","current":"目标完整Git哈希","plan_sha256":"计划内部摘要","reviewer":"qa-b","basis":"核对范围和回归结果的具体理由","score":80,"accepted":true,"regression_passed":true,"paths":["site/store.js"],"proofs":[{"file":"test.log","sha256":"真实非空日志的SHA256"}]}
   ```
   对 bug 必须额外记录 regression_passed=true；asset/model/character 必须有 visual_passed=true。不得只写通过结论而无凭证。每项均需至少一个独立证据摘要和一个未由其他已通过任务认领的文件。多人共同改一个文件若无法拆分验证，应按一个成果审计。无审计时 record.json 仅写 `{}` 可获取 Git 指标及零已验收 EWU，不代表零开发劳动。
3. `python3 ewu.py report --repo /path/to/repo --plan plan.json --record record.json --out report.json`。默认目标 HEAD，可用 `--current 完整SHA` 固定。证据路径相对 record 所在目录或指定的 `--evidence-dir`，拒绝目录逃逸、校验失败、错版及重复 ID。已有输出不覆盖。end 默认当前时刻，有可核开发结束时间则明确填写。审计入账必须落在计划开始和结束之间（按第一父线提交的秒级时间校验）。汇总与历史去重由仪表盘负责。
4. 已有专门的 launch-plan.json 可经 `python3 ewu.py import-plan --source launch-plan.json --additions attribution.json --out plan.json` 只读转换，attribution 是各任务 ID 到 {authors:[...],scope:[...]} 的字典，原计划摘要、时间和类别保留。缺作者时用 ["unknown"]，禁止计分。

## 计量
- ui 1、bug 2、asset 3、model 5、feature 8、character 10、refactor 15、system 20、architecture 30。逐项算 base × score / 100，后求和；不以代码量决定权重。按作者、结果 ID、交付路径和证据把关。不能靠算法判定不同命名是否实质重复；复核人必须逐项排除无用重复代码、测试夹具、仅格式调整、无意义改动和未采纳内容。混合文件有未验收部分时，请先拆出独立交付文件或保守不列入 paths。
- files 为基线至目标的全部净差异，改名按删加计。added/deleted/retained 是源码后缀白名单的最终增删及两者之和；churn 为第一父线每次落地的同口径增删和（避免合并重复计量），commits 为所有可达新提交的去重总数。要求基线是第一父线祖先。effective_lines 仅接受已核路径，以剔除空白的行多重集对称差及原始行数较小者计；排除纯重排、整文件复制、依赖、试验与构建目录等。缩进敏感语言、同文件混合无效修改等需人工核对。retention 为有效行 / 总 churn，不是代码存活追踪。assets_changed_files 仅是候选资源文件数，不能据此断言模型数或质量。
- 未通过任务的 EWU 及相应已验收量是 0。未采集观测、缺分母或不适用为 null。seconds 表示计划到结算的实际经过区间，不是净专注工时。率为 0–1，方向统一为正向改善的性能指标以原单位/小时计。实际部署需另存环境与部署 ID，按已结束尝试计成功率，不能把预览视为正式发布。
- 审计表、每份原始凭证均以 SHA-256 校验。摘要能发现内容改变，不是防伪签名；复核人仍须核对真实日志、身份、基准及可比性。系统不采集未经允许的消耗类数据。

## 可选观测 measure.json
含 current、plan_sha256、proofs（规则同审计），可按实际取得的证据加入以下字段。每一类仅在覆盖整轮时填写。未观测时省略，已核确无时空数组。
- tests: [{id,new,passed}]，两标记为布尔。renders、screenshot_audits: 独立审核过的渲染/截图审计事件 ID 列表。
- assets: [{id,type,change,path,visual_passed:true}]，type 可为 models/materials/textures/animations/scenes，change 为 new/optimized。须在已验收路径、非删除，逐个独立资源标识，不从文件数推断。
- agents: [{id,name,status,seconds}]，id 为唯一分工，name 为执行者，status 为 done/failed/blocked/pending，秒数不可得写 null。capacity: [{start,end,slots,runnable,busy}]，连续不重叠覆盖整轮。runnable 包括已运行及依赖满足的待运行分工 ID，busy 为其中真正工作者。不填满分母或缺数据时整个字段省略。并行利用率为忙碌分工秒 / Σ(区间秒 × min(可用名额, 可执行分工数))。
- rework、regression: {eligible:[...],affected:[...]}；返工分母为本轮全部任务 ID，回归分母为独立跟踪的可比较基准用例或缺陷 ID，后者应保持定义不变。
- deployments: [{id,environment,status}] 按发生顺序，status 为 success/failed/pending。quality: {visual:{before,after},functionality:{before,after},performance:{name,unit,lower_better,before,after}}。前两者须用同一 0–100 量表、同等范围独立评价；性能使用同一设备、场景、采样方案的主指标。
- 可在本目录执行 `python3 -B test_ewu.py`。只写一次性临时夹具，真实执行 Git 命令，不计入项目历史。
