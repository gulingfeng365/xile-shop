# 隔离复算

本轮 [R849 与 R850 全套测试](evidence/regression.json)覆盖同一组 144 项。每次在单独的测试目录使用同一个 `f0520096` 模块，对应的宿主树为 `0abfc853401852de72573c7d3e76a9830b92e421` 和 `df9f7d64ef055fa51ee71226381734b749f8b79e`。两者均需设置下文的 `PLAYWRIGHT_MODULE`、`CHROMIUM_PATH`、`CITY_NATIONAL=1` 和已安装的 Miniflare 包文件 `MINIFLARE_PACKAGE` 绝对路径，保留可离线访问的 #26 Git 对象。先核查零跳过，再与清单中的完整测试名和浏览器指标比对。当前经营参数与十年证据见[接续经营](evidence/operating/README.md)，付租敏感性见[居住结构](evidence/tenure.md)。

## 原参数与早期联合方案

从联调线 R849 和本 PR 构建。Node 24.22.3，在仓库根运行原测试和本组测试。依赖 Git 中 #26 的只读对象，需要包含 blob 的完整拉取。源码组装器禁用懒获取，离线不下载依赖。

```sh
git fetch --no-tags origin team/macro-v1
git rev-parse 0523f66c4c7d7b49d6604ff8b61d81350c189adb:development/macro
node --test --test-concurrency=1 development/xl5/macro/test/*.test.mjs
cd development/xl5/macro
node src/original.mjs
node src/impact-report.mjs table
```

预期宏观树 `c03b2a38830bedacc51c2a5523a7e83dd5c2b64b`。无 #26 时依赖它的测试会标明跳过，不能当全通过。每次复算在新建的临时目录运行，目录命名固定前缀，给定目录已存在则拒绝。示例按单进程顺序执行以限制内存。第二次运行换一个前缀尾号。

```sh
set -eu
export TMPDIR="$(mktemp -d /tmp/xl5_macro_lab_XXXXXXXX)"
node src/control.mjs baseline 120 > "$TMPDIR/xl5_macro_old.json"
node src/control.mjs demand 120 > "$TMPDIR/xl5_macro_cut.json"
node src/simulation.mjs joint baseline 120 xl5_macro_base
node src/simulation.mjs joint baseline 120 xl5_macro_restart xl5_macro_base
node src/verify.mjs joint baseline 120 xl5_macro_base xl5_macro_restart
node src/simulation.mjs physical baseline 120 xl5_macro_physical
node src/simulation.mjs physical demand 120 xl5_macro_physical_cut
node src/simulation.mjs joint demand 120 xl5_macro_demand
node src/simulation.mjs joint supply 120 xl5_macro_supply
node src/simulation.mjs joint distress 24 xl5_macro_stress
node src/report.mjs xl5_macro_result xl5_macro_old xl5_macro_cut xl5_macro_restart \
  xl5_macro_base xl5_macro_demand xl5_macro_supply xl5_macro_stress \
  xl5_macro_physical xl5_macro_physical_cut
```

## 阅读结果

- `comparison.json` 按 12、60、120 月区分全程累计、截至当月最近 12 期和期末值，极端 24 期单列。金额字符串用各方案的元，原模型保留六位小数。年化首月只作比较。利润率分母为销售额，工资份额分母为增加值。分母缺失时留空。
- `control.json.gz` 保存候选原回执摘要、10/100 倍面额投影和原始六位小数整数串。`series.csv.gz` 给出各方案月度全国结果。原模型 `real` 依赖其原指数，联合方案用基期单位产出和实际投入，不能跨二者直接算实际增长。旧 `producerIndex` 为下一轮报价信号。成交价以 `tradeIndex` 为准。家庭的 `priceIndex` 是六类代表品样本，`priceCoverage` 用千分数。
- `decade-months.csv.gz` 与 `decade-years.csv.gz` 为联合无冲击的四级明细。`cities.csv.gz` 为调整组对应各年 63 市的对照。货币均为分，`nominalPerPerson`、`realPerPerson` 为分/人。`households.csv.gz` 是五个在职家庭情景，`industries.csv.gz` 按行业、月份、方案分列。单位毛利为当期产出减材料后除以产量。净利润另含旧库存销售和成本结转，不能只用本期销售量反推产量。
- `shock-gaps.csv.gz` 在同一校准方式内比较冲击与基准。金额为元，就业人数与退出家数是绝对差，价格为指数点差。`realChange` 为相对基准的实际 GDP 变化率。核对冲击前各期一致后比较。家庭与资本形成的买方需求在第 4～8 月降至原意向的 72%，公共及材料采购不直接削减。原模型仅有一条家庭意向，沿用其 55/45 的时间平滑。供给试验同期仅农工产能降至 63%，材料成本升至 126%。极端试验第 2～19 月意向 18%、产能 55%、材料 152%。
- CPU 时间和 RSS 随机器与同机负载而变，恢复对照只比较同输入的逐期内容及其摘要。检查点包含模型中间状态，保留在离线运行目录，勿送生产服务。失败时从同一版本的第六月检查点换新目录重跑。修改模型、基期、种子或方案必须从期初重算。

## 只读统计和页面联合验证

按宿主的真实 Node.js 运行环境，从仓库根运行。已安装的 Playwright ES 模块和 Chromium 可执行文件使用绝对路径。未传时浏览器测试会跳过。本组没有添加根依赖。设置 `XL5_MACRO_SHOTS=1` 可在临时目录保存本次渲染截图。

```sh
export PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs
export CHROMIUM_PATH=/path/to/chromium
CITY_NATIONAL=1 node --test --test-isolation=none development/society/world63-statistics-runtime.test.mjs
node --test --test-concurrency=1 development/xl5/macro/test/*.test.mjs
```

#1315 验证在一次性目录完成。在有上述依赖的环境从当前分支根目录运行。只提取该候选统计文件集，原工作树不动。Miniflare 4.20260730.0 与其依赖安装在临时目录，测试的 D1 为本地临时库。

```sh
set -eu
test -n "$MINIFLARE_DEPS" # 原有临时 node_modules 的绝对路径
test -n "$PLAYWRIGHT_MODULE"
test -n "$CHROMIUM_PATH"
dir=$(mktemp -d /tmp/xl5_macro_stats_XXXXXXXX)
cp -a database design development site tools "$dir/"
cp -a "$MINIFLARE_DEPS" "$dir/node_modules"
git archive 8870a968f45e33371f9a44c95de7d4ef9191ff41 -- 'development/society/world63-statistics*' | tar -x -C "$dir"
cd "$dir"
MINIFLARE_PACKAGE=1 CITY_NATIONAL=1 node --test --test-concurrency=1 \
  development/society/world63-statistics-{history,living,transport,runtime}.test.mjs \
  development/xl5/macro/test/{page,service}.test.mjs
```

## 接续经营与工资到账

当前默认展示的经营情景见[四组复算命令](evidence/operating/README.md)，上文 joint 为第一轮对照。生产核算以日历月为步长，工资隔离对账另用 30 个游戏日窗口。按[带薪班次复现方法](evidence/payroll.md)准备三个临时月档和可读取 #1316 两个固定提交的本地仓库。月档使用 1–30、31–60、61–90 日的顺序。个人向量只在本机处理，禁止上传临时月档。

```sh
cd development/xl5/macro
export CITY_NATIONAL=1
node fixtures/payroll-continuity.mjs "$LIFE_REPO" "$MONTH1" "$MONTH2" "$MONTH3" > "$TMPDIR/xl5_macro_paid.json"
node --test --test-isolation=none test/{posted-quarter,pay-account,payroll-bank,pool,funded-families,payroll-posted}.test.mjs
XL5_MACRO_SHOTS=1 node --test --test-isolation=none test/{page,service}.test.mjs
```

[原银行三个月汇总](evidence/payroll-quarter.json.gz)以分计量，校验用例同时读取原逐月考勤与首次银行回执。页面实测需按前文设置 Chromium 和 Playwright 的 ES 模块路径。浏览器仅访问拦截到原内存服务的测试地址。
