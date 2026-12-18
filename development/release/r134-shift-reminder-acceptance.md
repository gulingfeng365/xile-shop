# R134: 打开「离岗」提醒保留普通步行

源码检查点 `fe95600aa817ab63c6e9992f51cfc608738067b3`。这是独立的班次提醒修复，不是背包修复；不应挡住无需班次即可验收的 `c001f9b`。

## 构建和回退

```sh
python development/release/prepare-r134-shift-reminder.py R134-worker.mjs
python development/release/prepare-r134-shift-reminder.py R134-worker.mjs --out candidate.mjs
python development/release/prepare-r134-shift-reminder.py R134-worker.mjs --rollback-from candidate.mjs --out restored-r134.mjs
cmp R134-worker.mjs restored-r134.mjs
```

输入必须是原 R134 Worker（SHA-256 `7192b3eebd1c511a7475a215294c252d2c6de50747202ef7362b888912536492`）。只更改原内嵌 `/city2d.js` 的三个唯一源码片段；HTML、其他资源、Worker 路由和服务端不变。完整回退需保留原 Worker 文件，以取回原 gzip 字节。若包装工具重连后找不到该文件，不应以 Git 原始 JS 或不同正式版本代替。

若只有从固定 R134 提取的 JS 和 HTML，可以先验证解压资产（不会生成 Worker；可选 `--out` 只产生新 JS）：

```sh
python development/release/prepare-r134-shift-reminder.py city2d.js.before --extracted-html open-world.html.before
```

已用恢复后的实际 R134 JS/HTML 执行此模式：恰好命中三片段、反向 JS 逐字一致，候选 JS 通过 Node 语法检查；未取得完整 Worker，不能声称已经打包或算出候选 Worker 摘要。

实际 R134 解压 JS 三片段摘要：`a4d1aeffb815ffa0804b44e6e533c416c73b424dac63dbaceaae1018f0cb6856` → `7e48070d783fd3b9001e25b7bee1c4c9c5d8b1d650adfa44ea82ae5cbc24c9d7`。原 1/2、修改后 2/2 是源码离线证据，和实际官网验收分开。候选 Worker SHA 由上述命令对原 Worker 实际执行产生。

## 正式验收和止损

- 需要一个**已有**普通、已开始且未完成的班次，人物在单位外、非车辆或跟随状态；HUD 有「离岗」。无现成合适班次就标等待，不开班、不代领奖或拨款。
- 选一个约 20–35 米的普通目的地，选择「只步行」，看到原目的和开始位移。打开「离岗」提醒，只读『我的』，不点交接、领薪或其他动作。
- 确认窗口内暂停、没有清空原路线；用 × 关闭后无需重新选点即向原目的地移动。只记录实际观察；若班次提示先过期或路线被真实障碍挡住，该轮不判通过。
- 不拿候车/在车、后台冻结、付费或班次成绩当作本项证据。出现额外回归时由发布者恢复原 Worker。
