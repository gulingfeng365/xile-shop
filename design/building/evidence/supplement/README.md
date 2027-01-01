# BUILD 隔离验收补充

18 张截图和 results.txt 来自 PR #27 的本地试玩回归，记录了桌面和触屏进屋、恢复、确认、第二客户端与试建街景。已移除服务启动地址。原始验收步骤见 [验收记录](../../ACCEPTANCE.md)。

examples.json 根据 test-build.py 和 test-build-site.py 的操作重建示例。home 为银杏路装修设计，shell 为两层图纸，upper 为二楼盆栽和地板。原内存世界退出时已清空。此文件仅供测试，未保存账号、资产实例、产权和交易。仓库根目录运行 `node --test tools/city2d-build-examples.test.mjs` 验证读取。不会自动写入游戏世界。
