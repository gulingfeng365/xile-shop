# 城市 POP 明细（#444/#446）
接续正式 R467 已有目录，不更改职业、排班、招聘、地图和生产数据。在职业目录内添加默认折叠的「城市人口与经济名册」；只有打开该项后才读 `GET ?feed=occupation-city&city=N`（同源正式 society endpoint、同地图头及会话）。新城市/旧接口/登录失效/错域/破坏守恒的数据不可冒充正式数值。查阅详细记录不新增写权限。

- 显示同版模型人口、岗位、就业、求职池、未分类；未分类不等于失业。一枚城市总人口不能跨职业或经济名册叠加。
- 固定和扩展经济单位名册按登记单位所在市、已知索引窗口单列，显示实际持久记录、格式合理记录、字段齐全但未验证身份、已匹配单位与缺槽位。固定经济记录含 civic-32 特殊经济槽位（上方普通 NPC 固定名册排除它），不是重复或多出居民。扩展窗口非全量；真实就业、实名、到岗仍未知。
- 正式部署必须从现行发布实际资产使用 `patchOccupationCitySociety(currentSociety)` 窄补丁，缓存 key 改 v2、新模块发布到同名空间。保留 R467 原鉴权和既有模块；不将 raw Git 覆盖线上变换资源；回退仅撤下独立静态和对应授权 feed 变更。
- `CITY_NATIONAL=1 XILE_PUBLIC_R467_SOCIETY=/path/to/actual-R467-society.js node --test tools/world63-occupation-city-ui.test.mjs`；可选 `node tools/verify-world63-browser-occupation-city.mjs` 加前述变量和 `CHROMIUM_PATH`，如要跑真实 #446 owner 入口，设置 `XILE_POP_CITY_OWNER_ENTRY` 指向包含它的隔离 `development/society`。后端 #444 必须在测试工作树存在，浏览器只操作本地合成身份。
- 官网部署后应在普通号窄屏打开城市生活→职业目录→城市人口明细，查看两个城市记录和正确语义，再关面板，招聘及地图保持。任何未实际做完的步骤仍待验收。