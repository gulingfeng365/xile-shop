# 官网接入与复核

本目录把全国重建版本接到原站的 `/open-world`。每次进入先由原 Worker 核实登录和现有角色。未建立角色的账号保留原有登记流程。只有在确认世界、人物和代次后才打开行程。新场景只使用这一版的地块和门牌，沿用经复核的地形、跨区交通干道、桥梁与地标。新楼所在范围不再返回原来的楼块或碰撞盒。

## 地铁修订

2026 年 12 月 29 日 16:36:04 UTC，主站部署 `3ca81c1e-a059-4103-a0ed-1de7d40c3f8c`，回读版本 `cabd0776-1ac1-49d2-a705-3f3dedc68c1f` 占 100% 流量。[发布回执](../review/stations/evidence/official-release.json)列出确切 Git 提交、前版、模块和公开资源摘要。[手机](../review/stations/evidence/official-transfer.json)和[桌面](../review/stations/evidence/official-desktop.json)记录来自隔离浏览器的临时租约，线上玩家的登录后操作未验。

匿名访问页面按浏览器请求头返回 303，按通用客户端的请求头返回 401。两者均未取得玩家场景。分片和场景接口需要登录，主站 19 项公开访问检查和 51 个变更资源的摘要均匹配。下方命令把已封存的隔离制品、记录和离线地图放在一起核对。

```sh
node official/check-receipt.mjs "$WORKER_BUNDLE" review/stations/evidence "$ATLAS"
```

本次贯通涉及旧线路的在途行程，使用 [新版全国图](../rail-map/) 和[独立版本凭据](../review/stations/evidence/pin.json)。[逐线决策及复验方法](../review/stations/README.md)和[场站校核](../review/stations/YARDS.md)单独存放。切换前须核对旧行程、原站代码、绑定及旧版回退路径。下列旧回执保留供比对。

## 首次全国发布

2026-12-29 13:06:39 UTC 核验的官网流量为 100%。发布源提交 `5c3f2a70172f12804f3e6706b2a40462b4a50960`，版本 `72945253-458d-4673-8358-5e9e29a28385`，部署 `19fe01eb-055c-4f75-b5ef-31ba55dd0083`。[回执](../review/evidence/official-release.json) 中保留原版、脚本摘要、鉴权结果和 [交接](https://github.com/gulingfeng365/xile-shop/issues/32#issuecomment-8186549821)。早期未接流量的版本没有作为回退点。

从主站匿名访问游戏会跳转到账户页。切换后初次请求有四个地址返回 404，复测的 19 个响应全部符合预期，49 个变动资源均与封存内容相符。隔离浏览器另以模拟租约实测两段地铁、两次车上重启、出站重连和步行到店。官网登录后的行程仍待授权测试号实测。

另用官网该修订的 305 个脚本和 3 份样式在隔离环境复核室内视角。163 件与本地内容逐字节相同，另 145 件从公开版本路径读取后核对摘要。合成角色在超市俯视时没有请求室内 3D 模块或 Three.js。进入原生全屏后，三份脚本都返回 200。切换、拖动转头和退回俯视均保持楼层和坐标，出门后重启测试服务并刷新，角色仍能从原门口进店。

本次复核在切换前已有 278 条浏览器资源记录，核心脚本排在第 282 条。默认性能记录缓冲区可能先填满。`play.mjs` 改用浏览器拦截到的请求和切换完成后的界面状态核对，避免将未记录误报为未加载。

## 数据边界

- `XL_MAP_296_ASSETS` 只接收固定版本 298 个 JSON。静态资源启用 Worker 优先，正式入口检查授权、路径、摘要和字节数。未授权请求不得直接取分片。目录和区片不包含私有映射。
- `journeys.sql` 只增加一张行程表。角色状态、凭据、房屋权证、车位和台账不复制到表中。根据服务端角色和世界起始凭证派生行程键，按版本和序号提交。客户端不能传入角色、目的地坐标或设置列车时钟。
- 老门牌保留原 ID。已撤除的程序生成楼如有旧出生门牌，在原区用相同楼层和房号的住宅作导航对应。未登记的旧房间按街段接到同区公共门前。出生地和原位置都不授予住房权。进屋权限以原房屋所有者或有效租约为准。原存档不删除。首次迁移以后，刷新优先使用已确认的行程。
- `world63-map296-entry.mjs` 是官网组合入口，载入原 `./worker.js` 和新 `./world63-map296-runtime.mjs`。旧 67 个模块逐件保留。叠加入口采用原主站 271 项资源，只有新版路径取 11 件改动、38 件新增。9 个原脚本包含 81 处功能改动。主脚本的绘图模块、乡村索引和校验器共 46 处绝对网址也统一到本修订，防止导入旧绘图模块。正式版本和摘要由发布操作独立核对，`readRelease` 只识别该部署打包的修订。
- 公开网站的 `/open-world` 和 `/world63-assets/*` 沿用原路由。`/world63-map/xl-map-02-abaac880d253f4eb34be3271/*` 只指向同一游戏 Worker。每次启用新修订前应复核线上路由、静态资源和鉴权顺序，确认完整清单与场景接口的匿名请求都无法取得内容。仅校验加载文件存在仍可能漏掉错版地址。
- 合并对照 `browser-plan.py`、`browser-delta.mjs`、`compose.mjs` 和 [预检](../review/evidence/official-preflight.json)。合成在 Cloudflare 内部完成。主脚本、设置、登录信息及正式玩家资料不写回仓库。独立模型、队列、账本及原有绑定不修改。

## 隔离复核

用 Node 24 和独立工具目录，编译器 esbuild 0.25.12、Miniflare 4.20260730.0。下列命令在重建目录执行。先把 WORKER_BUILD_TOOLS、MAP_REVIEW_ROOT、WORKER_ARTIFACT 设为绝对工具目录、绝对临时目录、临时目录中的交接包文件夹名，导出至环境。完整包的构建说明见 [交接](../release-gate.md)。

```bash
export CITY_NATIONAL=1
node official/build.mjs "$MAP_REVIEW_ROOT/scene.mjs"
node official/gazetteer.mjs candidate "$MAP_REVIEW_ROOT/places.b64"
python3 official/browser-plan.py "$MAP_REVIEW_ROOT/browser-plan.json"
node --test-reporter=tap official/integration.test.mjs
node official/workerd.mjs "$MAP_REVIEW_ROOT"
```

浏览器验证另在仓库根执行，配置 CHROMIUM_PATH、MAP_SHOTS，使用 `node tools/with-society-preview.mjs node development/map-versioning/rebuild/official/play.mjs`。它只访问回环测试环境，实际测试新页面和行程表，不能证明官网已登录验收。

交接包可在本目录用 `node official/check-receipt.mjs "$PACKAGE/worker" "$PACKAGE/evidence" "$PACKAGE/map.html"` 复核。它只读取文件，核对 298 个地图对象和 38 个新增资源的实际内容、19 项响应记录、49 份公开摘要及版本对应关系。11 个覆盖文件是在原站现役资源上生成的，官网实测摘要保留在回执里。离线复核不能代替在同版官网重新读取这 11 个文件或检查当下流量。

## 回退

切换前确认 #32 的独占安排、前一部署的版本、最新上传版本、绑定对照、制品摘要、角色与地址核对及任务范围。后续发布须保留组合入口、地图运行模块、受保护的静态资源、先执行 Worker 的设置及原绑定。只上传 `worker.js` 会使地图入口失效。

如须回退本次上线，核对现役版本和发布方，在独占窗口内按授权将流量恢复到 R912 的 `71dcf928-657f-43d8-b7dc-cb18436b4076`，再核实主站和权限。若有后续部署，先按最新交接核对，避免覆盖同事已发布的变动。保留新增行程和旧存档，禁止整库还原。
