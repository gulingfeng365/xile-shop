# 湖岸场景的源码沿革

**仅供静态核对。** 依照 2026-12-31 [项目规则第 2 节](https://github.com/gulingfeng365/xile-shop/blob/5b5bff5d5054162e69955a755665f4ce37c95a94/development/PROJECT_RULES.md)，游戏运行测试限授权官网入口。下列历史操作说明、配置、离线命令与曾经的运行结果均不提供当前操作授权或验收依据。不要在本分支启动测试环境或配置触发器。

## 原始提案

[#396](https://github.com/gulingfeng365/xile-shop/pull/396) 相对 4115f1979 的两个文件保留原始字节，改放本目录并加 .txt 后缀，避免被自动测试收集。可在 Git 中以 [8b40c08e6](https://github.com/gulingfeng365/xile-shop/commit/8b40c08e60ffbca5578df47f6d0debbae5bb8f13) 的 development/society 目录核对。

| 原文件 | Git Blob |
| --- | --- |
| [world63-qa-lake-scenario.offline.md](./world63-qa-lake-scenario.offline.md.txt) | d6807641e8a5105a3128b918f0a428254372b996 |
| [world63-qa-lake-scenario.offline.test.mjs](./world63-qa-lake-scenario.offline.test.mjs.txt) | a1d185247f2fb739c085c9505d2e4e0a6cde46e1 |

该提案用独立的起点凭据区分出生地、行程和测试场景。普通出生地限制仍应生效。旧用例直接写入内存会话，不能证明官网注册、登录或授权流程。测试坐标不能用作玩家出生点或迁移目标。

## 后继代码核对

核对基线为 [#412 的 5400233e9](https://github.com/gulingfeng365/xile-shop/tree/5400233e91c2832b9478ec54d825e8f2e5e74436/development/society)。以下两项都是该提交的祖先，原差异可按各提交与其父提交逐文件查看。

| 来源 | 后继文件及保留的约束 |
| --- | --- |
| [#398 的五个文件](https://github.com/gulingfeng365/xile-shop/commit/e0165765ce5be40bd1cfd40e63c16e455ca897e7) | world63-isolated-shore-scene.mjs 同一写入核对出生登记、角色、余额、未出现过的脚点与 100 毫秒时限。配套 SQL 阻止修改或删除起点凭据。[4df7cd237](https://github.com/gulingfeng365/xile-shop/commit/4df7cd237b20d6f2e261db05335b4bdc7fc3058b) 后入口经专用 RPC，场景测试仍核对出生登记、来源与重复请求。 |
| [#400 的两个文件](https://github.com/gulingfeng365/xile-shop/commit/47f660351b1bdc07cdabd6e45679f58b79e73286) | world63-independent-lake-owner.mjs 的 runLake 在普通帧中用 run.nextStart 计入上帧耗时并让出控制权。world63-isolated-lake-latency.test.mjs 保留超时静止、及时移动与延迟写入拒绝的断言，并加入[重新采样](https://github.com/gulingfeng365/xile-shop/commit/0a628c6f33cbaa4f718e67bf72d16649fa7539e8)。 |

## 5400233e9 时的覆盖边界

- 分段请求另由 world63-placed-lake-writer.mjs 按帧安排 130 毫秒的目标间隔。对于仍需继续的请求，外层 runLake 另设 350 毫秒的窗口间隔。这些调度值不能证明实际移动时长。
- 5400233e9 的入口仍要求计划时间精确匹配。[a2c059c4b](https://github.com/gulingfeng365/xile-shop/commit/a2c059c4bfd3b6d5268615707f1864e61e4e00ad) 的同一 UTC 分钟内偏移处理与 #409 的可选操作入口均在另一条分支，本表未涵盖。
- #412 仍保留后续工作。这里不接入官网，不修改存档、身份、绑定或定时任务。若以后出现获批官网入口，仍需按当时规则独立复核并记录实际回执。

## 后续源码整合

在 dcea958f2 基线上保留 #412 分段写入所需的执行上下文，整合 #408 同分钟交付处理与 #409 默认关闭的独立方案。两个入口都要求有效的整数毫秒时间，受理请求的五分钟上限从配置的 UTC 整分起算。异步读取与重采样后，最终写入另查样本是否在 100 毫秒内，不能保证整笔提交也在上述五分钟内完成。两条路径互斥。旧流程的操作说明仍已失效。

本次合并仅用于保留与复核源码。没有配置定时器、发布入口或接触任何数据库。#412 继续跟踪尚未完成的正式接线与验收。
