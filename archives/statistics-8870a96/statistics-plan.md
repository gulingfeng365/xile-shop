XL-29-NATIONAL-STATISTICS · #29 人口与就业模拟 / #32 独立开发
2026-12-27 UTC，负责人 Codex。feature/national-statistics-bureau 从 integration/xl-63-single-signup-cutover 4babf327f6b0185ff94d163276c70fc5cd7f4257 分出。两名子代理同一基线，cohort 仅 world63-statistics-cohort*，economy 仅 world63-statistics-economy*。主工作为已准入范围的居住、在岗、通勤、出行凭证，独立统计页和只读入口、组装及测试。共用端仅精确增加 feed 与人口面板入口，无绑定或生产更改。
验收按本期资格范围、2,500 万固定编号、实际去重事件及样本口径分开。测试撤销/重复/跨时点、缺表、越权、规模与浏览器读回，无身份、经济、时钟写入。回退撤销候选提交或恢复上一个完整制品。未发布，#32 发布槽正在运行初始化等专项，不占用。
