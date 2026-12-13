# 喜乐.shop｜候选联测
1. 运行 python v47/build.py --partial，从 M46 校验过的归档建立阶段候选；--partial 跳过暂未交稿模块。完全构建时不加此开关。
2. 设 NODE_PATH 追加 v40/budget/harness/node_modules 后运行 node v47/integration.cjs。只在本地临时 D1/Workerd 运行，应用现有时钟、NPC、交通与课程数据库结构，再应用候选模块；不读取真实账号。报告 v47/integrated-smoke.json。
3. 各模块隔离验证可按所在目录命令复跑。STAGE 或 WORKER 指向构建整包可验证集成版本；用报告里的 SHA 校验。证据目录所有玩家均为测试夹具。
4. 现网资料、旧 3D 与资产固定不变；勿把 ZIP、SQL、截图、测试资料等私有文件当公开静态资产部署。没有达到发布闸门时不合并 main 或操作生产。
