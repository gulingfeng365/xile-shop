# R888 回退记录与旧入口候选

本目录只供核对历史，不进入发布队列。原始文件保留当时的路径、沙盒引用和检查说明，不能按旧说明在本地运行，也不能将脚本用作当前版本的发布工具。

- #1579（53f789f8c）保留 R882 原方案、R887 重定位、R888 故障及回退。官网曾在显示界面前返回 503。时钟不可用时也会返回相同状态码，历史记录不足以确定根因。禁止重发 R888。
- #1600（2f5afeac5）收窄到已授权的同范围读取重试，未在官网发布。历史 R887 的最新上传内容与实际承载流量的版本不同。核对时将 exact-reconstruction-proof.json 的 restoredMain 与 R887 原方案的 base、收窄方案的 inverseMain 比对，三者应完全相同。latestUploadedMain 对应失败候选的 candidate 和收窄方案的 latestHash。
- World 1150 的 city2d.js 在 prepareFormalEncounter 中对托管地图提前返回，并要求地图已绘制。普通登录的地图载入修复见 #2181。两份旧候选均不适用于该路径。

## 原回退说明

Actual QA2 official page returned 503 before UI. Root rolled back immediately to R887, recovered ordinary map and actual persisted formal seq17. No new action or data write. Current content/v2 returned latest uploaded R888 despite active rollback. Inverse original marker and all three exact raw/gzip assets recovered original full R887 hash byte-for-byte. Both version runtime settings and all 84 binding descriptors matched. No verified configured historical observability; no logs activated. Exact isolated Native `Dc` response handler with actual original auth SQL, clock parser and page guards, actual old/new gzip, 53 checks: both authorized HTML 200 and correct CSP, ordinary page unaffected; genuine clock outage generated same generic 503 in both, not evidence of actual cause. Scope variable was defined and set before HTML marker; cannot establish actual production cause. Do not redeploy R888. Native fixture is not complete Workerd or official acceptance. Copy to original source root `076b0855bb51bbc92a960623f588808ffc6de6f0` then `CITY_NATIONAL=1 node exact-html-native.mjs`.
