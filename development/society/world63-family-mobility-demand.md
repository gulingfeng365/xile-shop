# #29 家庭用车需求 v1

遵循 world63-c38-income-distribution-handoff.md。用 calibrateDemand(proof) 在批次开始读取一次 world63-c38-income-projection-proof.json，逐户传入 offset、同一家庭当前成员、initialIncomeForScore 的结果和服务端核验期间。完整实际净收入优先。交通可达度取 0 至 1，spaces 为有权使用车位总数，owned 为实际产权数。每户独立可分片，仅统计完整且去重的源家庭。不得把缺失行计作无车户。

[Eurostat road_eqs_carhab PL](https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/road_eqs_carhab?geo=PL&lang=en) 2023 年每千人 595 辆乘用车，2024 年标记序列断点。缺少家庭专用份额，因此假设 80% 作敏感性参数。使用城乡六档、单人及多人户数和组均收入拟合截距，参考情景假设城乡交通可达度 0.7 和 0.25，按云雀报价且未减驾驶员与车位限制。1190 万仅为该情景期望，系数及贷款月供上限 20% 均为游戏假设。实际按家庭稳定分位、最多两辆新增需求模型、驾驶资格和停车限制重算。存量可超过两辆。模型不发车、不审贷、不强制出售。

运行 node development/society/world63-family-mobility-demand.test.mjs 。无共享入口或表变更，撤回新增文件即可。
