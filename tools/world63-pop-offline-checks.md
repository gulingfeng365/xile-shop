# 独立职业试点的本地回归

此目录整合多个历史分支的试点源码。各服务沿用各自的角色、名单、预算和临时库，默认关闭。实际发布由 #32 统一安排。此增量不涉及在生产环境创建表、登记人员、开通试点、绑定资源或申请岗位。

| 原始 PR | 核对内容 |
| --- | --- |
| #534、#538、#526、#515、#517、#518、#519、#520、#521、#522 | 合成身份、独立办理、七个行业的职责与门点、旧版兼容 |
| #543、#558、#561、#564、#567、#574 | 餐饮、维护、科研、社保、图书流转和单次培训工资 |
| #529 | 既有岗位与虚构公共服务的两条独立路径 |
| #625、#645 | 两个隔离角色使用当前源码入口回放办事流程，未重用历史发布包 |

## 验证环境

使用 Node.js 24，普通服务使用 esbuild 0.25.12 和 Miniflare 4。公共服务另外使用 esbuild 0.28.2 和 Miniflare 5。浏览器采用 Playwright 1.62.1 与 Chromium 156。依赖按本地环境提供，所有测试使用临时数据库或内存夹具。保留独立的测试进程，一轮只运行一组浏览器。先在仓库根目录的干净临时 shell 中设置以下环境变量。

```bash
export CITY_NATIONAL=1
export XILE_ESBUILD="$(node -p "require.resolve('esbuild')")"
export MINIFLARE_PACKAGE="$(node -p "require.resolve('miniflare')")"
export XILE_MFG_MINIFLARE="$MINIFLARE_PACKAGE" XILE_MINIFLARE="$MINIFLARE_PACKAGE"
export PLAYWRIGHT_PACKAGE="$(node -p "require('node:path').join(require('node:path').dirname(require.resolve('playwright/package.json')),'index.mjs')")"
export CHROMIUM_PATH="$(command -v chromium)" CHROMIUM="$(command -v chromium)"
```

以下命令使用受控测试依赖，服务仅访问本机临时实例。遇到套接字路径超长时，选择较短的临时目录。无需提供旧部署制品、会话令牌或任何线上凭据。

## 试点和现有职业回归

```bash
node --test --test-isolation=none \
  development/society/world63-occupation-pilot-scene-v2-native.test.mjs \
  development/society/world63-pop-library-qualification.test.mjs \
  development/society/world63-pop-logistics-depot.test.mjs \
  development/society/world63-pop-logistics-native-worker.test.mjs \
  development/society/world63-pop-logistics-scene-v2-native.test.mjs \
  development/society/world63-pop-manufacturing-pilot.test.mjs \
  development/society/world63-pop-manufacturing-seed.test.mjs \
  development/society/world63-pop-media-desk.test.mjs \
  development/society/world63-pop-media-empty-reader.test.mjs \
  development/society/world63-pop-media-multi-gateway-v2-native.test.mjs \
  development/society/world63-pop-media-native-worker.test.mjs \
  development/society/world63-public-safety-gateway.test.mjs \
  development/society/world63-public-safety-pilot.test.mjs \
  development/society/world63-public-safety-planning.test.mjs \
  development/society/world63-public-safety-response.test.mjs \
  tools/world63-pop-admin-counter.test.mjs \
  tools/world63-pop-admin-native.test.mjs \
  tools/world63-pop-construction-floor.test.mjs \
  tools/world63-pop-construction-native.test.mjs \
  tools/world63-pop-finance-native.test.mjs \
  tools/world63-pop-finance-reconcile.test.mjs \
  tools/world63-pop-judicial-case.test.mjs \
  tools/world63-pop-judicial-native.test.mjs \
  tools/world63-pop-logistics-route-actions.test.mjs \
  tools/world63-pop-media-route-actions.test.mjs \
  tools/world63-pop-multi-service-batch.test.mjs \
  tools/world63-pop-multi-service-mfg.test.mjs \
  tools/world63-pop-multi-service-native.test.mjs \
  tools/world63-pop-office-seed-native.test.mjs \
  tools/world63-pop-social-insurance-case.test.mjs \
  tools/world63-pop-social-insurance-seed.test.mjs \
  tools/world63-pop-utility-maintenance.test.mjs \
  tools/world63-pop-utility-seed.test.mjs \
  tools/world63-pop-admin-gateway.test.mjs \
  tools/world63-pop-admin-payroll-native.test.mjs \
  development/society/world63-pop-panel-lifecycle.test.mjs
node --test --test-isolation=none \
  tools/world63-pop-site-imports.test.mjs \
  development/society/world63-occupation-duty-d1.test.mjs \
  development/society/world63-occupation-duty-scene.test.mjs \
  development/society/world63-occupation-identity-pilot.test.mjs \
  development/society/world63-occupation-commute.test.mjs \
  development/society/world63-occupation-pilot-scene.test.mjs \
  development/society/world63-occupation-pilot-gateway.test.mjs \
  development/society/world63-occupation-pilot-gateway-isolation.test.mjs \
  development/society/world63-occupation-pilot-identity-d1.test.mjs \
  development/society/world63-occupation-service-pilot-gateway.test.mjs \
  development/society/world63-occupation-local-materialization.test.mjs \
  development/society/world63-occupation-service-event.test.mjs \
  development/society/world63-occupation-local-identity.test.mjs
```

## 浏览器与独立业务

```bash
MEDIA_BROWSER=1 node --test --test-isolation=none \
  development/society/world63-pop-media-desk.test.mjs tools/world63-pop-*.browser.test.mjs
HOSPITALITY_BROWSER=1 LIBRARY_BROWSER=1 RESEARCH_BROWSER=1 \
  node --test --test-isolation=none \
  development/society/world63-pop-{hospitality,library,research}-native.test.mjs
```

公共服务的两轮测试需要将 ESBUILD_PACKAGE 与 MINIFLARE_PACKAGE 改为前述两个独立版本的模块入口绝对路径。以不带宿主参数的方式运行，使用测试中的本地临时会话。

```bash
node tools/xl32-g07-browser.mjs
SAFETY_CASE=joint node tools/xl32-g07-browser.mjs
```

## 边界与回退

页面离开或隐藏即停用旧操作。页面恢复后由使用者刷新，未确认的写操作不会自动重发。只在服务端明确拒绝且允许重试的业务冲突下保留原选项。角色、站点和操作仍由服务端核准。已有试点若接入这些增量，需要单独核对每条依赖和当前服务的可见范围。

旧版 R494 宿主、R519 安装候选和历史制造试点宿主属于各自的历史交接。此处不复刻旧制品，不用这些步骤替代真实发布验收。源码回退只撤本 PR 带入的模块、测试与导入调整，保留当前身份和已核对收据。已记录的操作应先读取确认，不能通过重新播种来回退。
