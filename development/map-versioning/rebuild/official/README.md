# 官网接入与复核

本目录把全国重建版本接到原站的 `/open-world`。每次进入先由原 Worker 核实登录和现有角色。未建立角色的账号保留原有登记流程。只有在确认世界、人物和代次后才打开行程。新场景只使用这一版的地块和门牌，沿用经复核的地形、跨区交通干道、桥梁与地标。新楼所在范围不再返回原来的楼块或碰撞盒。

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

## 回退

切换前确认 #32 的独占安排、前一部署的版本、最新上传版本、绑定对照、制品摘要、角色与地址核对及任务范围。如须回退，核对现役版本和发布方后将流量恢复到该次发布的原版，再核实主站和权限。保留新增行程和旧存档，禁止整库还原。
