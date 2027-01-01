# 全国居民离线练习包

下载完整分支，进入本目录。以下命令在 Linux 下执行，需要 zstd 和 tar。用新目录解压，保留全部分卷。

```sh
sha256sum -c SHA256SUMS
mkdir replay
cat residents.tar.zst.* | zstd -dc | tar -xf - -C replay
cat day30.db.zst.* | zstd -dc > replay/day30.db
```

打开 replay/package/index.html，无需服务器。保留同目录 reader.js、data 下 296 个地区文件和 README.txt。覆盖 2,500 万名模拟居民。仅观察第 30 日，使用包内 audit.json 了解核验限制。数据库为 v17 隔离模拟的 SQLite 快照。禁止导入正式环境。

national-street.html 和 national-days.jsonl 是较早的街面与逐日汇总。local-results.zip 保存开发期各版测试记录、截图和旧版页面，包含失败记录。日志已过滤认证相关行。旧口径不与第 30 日快照混用。已逐文件核对离线包并逐字节比对数据库。
