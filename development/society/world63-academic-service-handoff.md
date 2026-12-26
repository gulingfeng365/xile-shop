# 松泽大学与博士研究院合成试点

代码基线 R488，`49cf2a5331fe0bacf20c1627502fcdf3ccd7a9be`。服务实现 `320cd09e2eb6a93f28f248efb48245a28fd7b3ab`。独立候选，发布前仍须按 #32 复核最新正式制品、唯一队列、已批准的专库及低权限账号。

## 工作和学习范围

- 复用松泽教师与学生的原地图身份、大学课堂、通勤、上课、课程及求职条件接口。合成 D04 模型共 50,461 人，只使用原有 4 个失业名额和 1 个非就业样本。教务、研究员、助教和教师均须经过录用、步行、签到、到岗与实际工时验证，工资只由原有用工、经济接口结算。
- 原值班台仍由教师使用。其他 3 人在实际到岗后，逐人封存签到原文并走到独立工作点。连续工时按每段真实勤务时间及工位核验。缺失中间凭证时不得补算，课程、教学物资和工资不可重复取得。
- 合成转入生 25 岁、已有 19 年教育、掌握 35。需消耗 1 个学位、1 份作业本和 1 个实习名额，完成入学、实际到课、作业批改、步行到校、科研实习、答辩和教务归档。结业把就业要求送回统一资格判定，无自动任职、执照或工资。此班免学费。
- `planAcademicUnit` 对幼儿园、小学、中学、大学、职业培训和研究机构给出受学龄需求、预算、岗位、合规工位及学位限制的编制建议。已运行的服务仅覆盖合成大学班与现有博士研究院。其他学段的规划值不得计入已任用、已入学或已开放的数量。

## 交付与回退

```sh
CITY_NATIONAL=1 node development/society/world63-academic-service-owner.test.mjs
CITY_NATIONAL=1 node tools/xl32-g08-academic-build.mjs "$NEW_DIR" "$BASE_DIR/worker.mjs" "$MAIN_SHA" "$SOCIETY_SHA"
CITY_NATIONAL=1 XILE_POP_NATIVE_D1_MODULE="$MINIFLARE" XILE_HEALTH_TOOLS="$HEALTH_TOOLS" \
  node tools/xl32-g08-academic-browser.qa.mjs "$BASE_DIR" "$MAIN_SHA" "$SOCIETY_SHA"
```

1. 使用 Node 24、esbuild 0.28.2、Miniflare、Playwright 和本机 Chromium。输入目录须含同版主包和所有已部署的动态职业模块，校验值分别来自主包原件和解压后的 `/city2d-society.js`。双试点测试另需已含医疗接线及对应 ESM 的输入目录，`HEALTH_TOOLS` 指向匹配版本的医疗 tools 目录。单独测教学时去掉整个 `XILE_HEALTH_TOOLS` 赋值。
2. `academic-manifest.json` 列出输入文件和制品指纹。要保留同版原动态模块，并加入 `pop-academic-team-runtime.mjs`。新 `worker.mjs` 已内含面板、鉴权、入口和 CSP。编译脚本不部署。主包、社会面板、接线位置或变更资源不符会拒绝生成。不要上传本地测试壳、操作员初始化器或测试夹具。
3. 经批准后，操作员从 `tools/xl32-g08-academic-store.mjs` 调用 `initializeApprovedAcademicStore({db,actualId,approvedId,existingD1Ids,approved:true})`。必须从供应方清单独立复核句柄的物理 UUID、批准 UUID 和所有现有库 UUID。只接收全新专库，原子装入 95 条建库语句和唯一标记，然后单次初始化、复核零录用零入学零结算的投影。发现混库、同库、初始化残缺或异常，关闭准入，保留现场。禁止在正式库、原教师库或医疗库执行。
4. 仅启用 `POP_ACADEMIC_TEAM_DB` 和 `WORLD63_POP_ACADEMIC_TEAM_` 前缀的 `ID`、`EPOCH`、`ACTIVE`、`UID`。前三者依次为 `trial-academic-city2`、`synthetic.pop.academic.city2.v1`、`isolated-nonplayer-v1`。UID 须从负责人的专用普通测试账号授权提取。原有 `SOCIETY`、`WORLD63_OWNER_ROLLOUT`、会话和时钟绑定维持不变。只向已授权者在 `/open-world?pop-academic-team=1` 开放 `/api/world/world63/pop-academic-team`。同一账号可用另一单独 URL 切回医疗。重复参数或叠加其他 pop 开关不开放本试点。
5. 回退时先关闭该试点准入，再还原本次发布前已核验的原件、资源和绑定，保留隔离试点库。未部署时只需移除本独立候选。不得回滚其他已发布工作。

## 本地运行证据

SQLite 文件库 4 项全部通过。包含 180 次课程及勤务操作，涵盖缺人、缺物资、并发重放、篡改坐标与成绩、断段工时、原子回滚、跨刷新、错题重做、延迟补考、未授权旧号和远端 D1 系统表精确白名单。学生实走 795.74 米，过 7 道门，整课 60 个游戏分钟，答辩 84 分。教育年限 19 升到 20，智能制造岗位剩余条件从 1 项减到 0。4 人各满 4 小时，试点单位预算 100 余 42，4 人实收合计 58 联邦币。

双试点本地候选以 R491 叠加 #539 的 `4e79da1a` 接线为输入。主包 SHA-256 为 `46f5d558ae97d911bd2c4cc61085ea2109edfb2c8bf10aefadf158ec99922e66`，社会面板为 `e2c2686deaadce75bec2419a04b01d36a093394752d0b4071a366283646de888`。教学模块为 `a7884e76101d64d3542e79de05ee1bc880948efbffcafaaa6a30022155588e6c`，教学面板为 `e796bc18d3e6bb2f33333f2e12804ea3709c7df45bcfd4638c90fea6a0e328c4`，生成主包为 `5cbbbdaa6890a50589281bb1e47238c7dcd1cd73da1ed8302fba57ed14595a64`。184 个原资源不变，更新 3 个入口资源，增加 1 个教学面板。以上精确版本仅作本地证据，正式发布须按届时最新版本重建并复核。

单一普通合成会话在本地原生 workerd 与 3 个分离的原生 D1 上完成切换。先进入医疗岗位申请，确认教学经济快照未变。切入教学后以 Chromium 156.0.8078.79 两种触屏尺寸 320×568 和 390×844 完成 51 次点按、174 个命令、4 次真实刷新，再回医疗验证原就业进度和教学毕业状态均保留。旧号访问被拒，两个账号的哨兵余额均未变化。页面保留实际主包会话、入口、头部策略、样式和动态资源，测试壳仅挂载生活对话框，时钟为隔离测试绑定。尚未验证完整地图绘制、正式域名、普通官网账号或线上资源。

### 兼容 11 人医疗整班结算候选

同一测试脚本按输入医疗工具目录读取已批准的试点范围，避免将旧版标记用于新库。以医疗 `be2cc3cd678a3ec1bae1cda4acbfd12e7e073411` 的 R491 隔离候选为输入，原主包 `ea3a84506578e3d8781f5e5e8bc100637d6d1b197d6b7e716066ba472db08c60`，原社会面板 `e4656678a3938ae8e10dcc0022377bd008fd0464bbf45a51c964533658f4682e`，追加教学后的主包 `9d0d6317a6de9c0f82664fb354a7be7704432a05707cba10fd546ce9ae1e47ce`。教学模块和面板指纹不变。以新建的独立本机库完成相同会话切换、174 条教学命令、4 次刷新和返回医疗核验。此处医疗仅操作 1 个岗位申请。医疗 245 条完整命令见该版本的医疗独立实测。
