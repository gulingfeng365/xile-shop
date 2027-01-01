# 全国民生开发页和隔离测试归档

解压任一 lab 包后，用浏览器打开 national-life.html。仅供开发复核，不放入公开站点。以下日期范围和模拟数据均以各自快照为准。

- [lab-972eeecc.zip](lab-972eeecc.zip) 对应 [全国核验版本](https://github.com/gulingfeng365/xile-shop/tree/972eeecc7b545bd21fd1ff405c8c23bfdac85785)。包含开发页、说明、测试工具和全年结果。测试工具依赖该提交的完整源码及说明中的开发依赖，需在仓库根目录运行。
- [lab-a2cf92b3.zip](lab-a2cf92b3.zip) 来自[集成分支快照](https://github.com/gulingfeng365/xile-shop/tree/a2cf92b33be92b844432d724f822d390ee163031) 的 site/_labs/national-life.html。此次仅核对文件内容，未重跑该版游戏验收。
- [mobile.zip](mobile.zip) 收录开发版浏览器测试的 22 张截图和两份 CSV。
- [shots.zip](shots.zip) 收录开发过程中的 10 张游戏与实验室截图、28 份日志和 10 份 JSON。保留早期诊断图、上游登机测试失败记录和后续修复后的测试日志。故意输入无效存档产生的报错见 game.log。readback-files.json 仅对应当时 222 个文件的远端校验。日志中工作区绝对路径已替换。

射击及驾驶练习场已有[射击模块](../../../../site/city2d-aim-practice.js)、[驾驶模块](../../../../site/city2d-drive-practice.js)和[隔离界面测试](../../world63-g10-local-practice-ui.test.mjs)，未将它们混入民生单页。

不含登录凭证、生产数据库、玩家存档、浏览器配置或临时服务。以下命令可在本目录核对四个压缩包。每个包内另附文件摘要。

```sh
sha256sum -c SHA256SUMS.txt
```
