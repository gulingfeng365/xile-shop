# 多人同步隔离练习环境

这里保留原 R849 地图构建 owner-worker、原测试副本 owner-test-worker 和用同一分支的 --world63-play-fixture 重新生成的 play-worker。均为 gzip 压缩的 Worker 模块。地图需要仓库内的原服务和拦截夹具，不能直接将模块作为网页打开。请勿部署到正式服务。

local-results.zip 有 173 项本地日志和匿名负载记录，包括早期失败和中止。日志过滤认证相关行。另附两份热点 CPU 记录。是否通过见上级 NETWORK.md 和 load/MIXED.md。最后一轮 960 秒后未生成完整汇总。

## 用原入口复现

在完整分支的当前目录，使用 Node 24、Python 3、Chromium 及 npm。原机 Node 24.22.3、Chromium 156.0.8078.79、Playwright 1.62.1。首次安装依赖需要网络。依赖安装在独立临时目录。包锁来自本次 Miniflare 和 esbuild 环境，Playwright 独立安装。

```sh
set -eu
sha256sum -c SHA256SUMS
gzip -t *.gz
deps=$(mktemp -d)
cp package*.json "$deps/"
npm ci --prefix "$deps"
npm install --prefix "$deps/browser" --no-save playwright@1.62.1
export MINIFLARE_PACKAGE="$deps/package.json"
export PLAYWRIGHT_MODULE="$deps/browser/node_modules/playwright/index.mjs"
export CHROMIUM_PATH="$(command -v chromium)"
export CITY_NATIONAL=1 XLRT_REAL=1
cd ../..
XLRT_WALK_NETWORK=normal node --test --test-isolation=none test/map-walk.test.mjs
```

原浏览器测试在内存装配地图、合成访客及 SQLite，退出后释放。没有持久的登录态或远端练习场地址。可按需替换最后一行的测试文件为 test/action-baseline.test.mjs 复现原动作链路。未经测试的动作输入草稿未启用。
