# 全国统计局实验归档

本目录仅供离线复核，基于 #1315 的 8870a96。不要发布到游戏站点或导入正式数据库。

- 6 个 HTML 文件是不同阶段的练习页面，部分使用模拟请求。可离线打开，页面中的数值不代表生产数据。
- stats-review、stats-ui 和 view-latest 保存 19 张截图。71 份日志包括失败尝试、基线对照和后续复测，优先查看 vnext- 开头的日志与 scalenew.log。
- 原始辅助脚本保留当时的绝对路径，复用前请检查 /workspace 下的目录映射。older 保存旧版代码。历史对照工作树对应 7324ed896a51a23a79109764eb0e5537a217578f。
- miniflare-cache.sqlite 是仅含空 _cf_ALARM 表的缓存备份。人口测试库未留存。dependencies.tsv 记录 mf4 的依赖版本与可用的完整性摘要。未打包 npm 下载缓存、第三方可执行文件或浏览器配置。

在仓库根目录使用 Node 24 重新生成合成人口并执行规模测试。该命令不会恢复历史存档。

```sh
XILE_COHORT_SCALE=1 node --max-old-space-size=768 --test development/society/world63-statistics-cohort-scale.test.mjs
```

在本目录运行 `sha256sum -c SHA256SUMS` 校验归档。
