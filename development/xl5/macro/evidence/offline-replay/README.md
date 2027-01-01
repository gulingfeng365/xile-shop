# 宏观隔离试算原始材料

下载完整分支，在本目录执行。需要 GNU tar、zstd、约 4 GiB 可用磁盘，解码窗口上限为 1 GiB。按文件名顺序拼接，不单独解压分卷。

```sh
sha256sum -c SHA256SUMS
mkdir replay
cat quarter.tar.zst.* | zstd -dc --long=30 | tar -xf - -C replay
cat scenarios.tar.zst.* | zstd -dc --long=29 | tar -xf - -C replay
```

day30、day60、day90 各自保留当次 xl5_macro_replay.json、模拟 SQLite 数据库及 296 区二进制记录，已用 tar 比对源文件。按各自 reference 和 period 解读，历史运行的源码版本不同，不能直接串成同一版验收结果。禁止导入正式世界。

scenarios 收录本机保留 complete.json 的 25 个隔离输出目录，包含历史对照、冲击、恢复和检查点。local-results.zip 保存运行日志、图表截图与中间汇总，认证相关日志行已过滤，三个空白输出未作数据归档。含历史失败和已替换参数。最终结论沿用上级证据和本组 REPLAY.md。
