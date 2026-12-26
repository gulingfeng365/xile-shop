# 第七组　警员步行归队候选

R594 源码复核使用[手机与归队联合验证](world63-public-safety-return-phone.md)的构建方式。以下初版信息和制品只对应历史提交 `184262196e39903d516380797680696674d4e6bb`。

初版源基线 `d77c4b47828423c35d3f0fbf1ae8de4dbc646041`。本分支只交独立模块、接线补丁和合成验证。原共享源、手机、发布入口及正式存档均未修改。接线涉及人物存档中的可选私有字段，正式启用须由原负责人复核最新基线、专项授权与 #32 发布锁。

## 工作流程

* 新的 `resolveCall` 成功后，报警人仍收到 `dispatch-completed`。同一名在岗警员的 `GET /api/world/world63/society?feed=police` 可读 `returnAssignment`。复用原派警的 30 个游戏分钟作为返程时限。旧处置不追补，新派警取代尚未核实的返程。
* 从处置点沿本城可走街道步行至原警察局，等门口位置上报后进入一楼，在入口等一次原有的前台心跳。服务端按原时钟、辖区、碰撞、速度、门牌、进门落点和连续样本核验。至少两个有效移动段，累计至少 18 地图单位。离线在原点恢复不累计路程。跨点缺样超过 5 秒、瞬移、乘车、换人、换班、换城或错误楼层不能签收。若采样断开，需回到处置点重新步行，结案仍有效。
* 同班原岗位的 `pulse` 验证到站。原事务检查位置和样本未被替换，仅保留本人最近一份勤务记录。再次读取原接警台时核对两条零金额回执及先后顺序，再返回 `returnReceipt`。内容限案件号、城市、岗位、阶段时间、楼层、移动段数、保守里程和不可计酬标记。正常薪酬、巡逻、身份及原处置记录不变。未增加写命令、表或账本。
* 本轮验证到手机接口。原手机暂未展示新字段，原接警、调查分工保持不变。位置来自会话连续上报，速度与路径校验能阻断单次跳点，不能证明每次输入均来自真人。

## 本地证据

1. `tools/xl32-g07-return.patch` 仅在临时目录应用于 `legal.mjs`、`model.mjs`、`presence.mjs`、`worker.mjs`。使用 R497 + #588 测试制品 `bbbb95f83ea5bbc8fb0098ec4b9631f6f4eeb3989333c01cda96fc4ef5a1c532` 中的 186 个资源，原 `city2d.js` 为 `69f0767df52f5932bb26df46f2ce443815aa4b8d4cd12b7082c17268e0345765`。重组的独立 Owner 为 `12e4e7422efa10b29d497d2c93d3a8f4b12c7d7e5671d323ae456de08fd2c011`。
2. SQLite 合成验证覆盖 63 个警局真实入口映射、街道断线重开、同号并发重放、签收前位置变化、隔离可见性、回退脱敏、旧号、新来电、拒绝跳点与错层。有效示例 35 段共 16.9 米。原派警回归通过 2 项。
3. 本机 HTTP + Chromium 156.0.8078.79，390 × 844 触屏。合成账号通过原考试接口和入职、开班命令，两人持证，一人获聘。街上报警、问询处开手机、核实、派警、出发、到场、处置共 6 次手机写入均 200，13 次手机读取均 200。喜乐城实走归队 19 次位置上报，10 个有效移动段共 15.2 米。门外无回执，进入同局一楼后生成一份，走到问询处刷新后回执一致。原班继续，资金变动与浏览器异常均为零。其余城市仅核对入口映射。未验正式官网。

## 复核和回退

Node 24、esbuild 0.28.2、Playwright 和本地 Chromium。下列命令使用独立临时目录，`R497_INQUIRY_WORKER` 指向上述 #588 原测试制品。单独的合成验证也可不提供制品运行，执行 `CITY_NATIONAL=1 node development/society/world63-public-safety-return.test.mjs`。

```sh
export CITY_NATIONAL=1
out=$(mktemp -d)
node development/society/world63-public-safety-return-build.mjs "$R497_INQUIRY_WORKER" "$out/owner.mjs"
G07_RETURN_WORKER="$out/owner.mjs" node development/society/world63-public-safety-return.test.mjs
POLICE_WORKER_BUNDLE="$out/owner.mjs" node tools/city2d-police-dispatch.test.mjs
node tools/xl32-g07-return-browser.mjs "$out/owner.mjs" 12e4e7422efa10b29d497d2c93d3a8f4b12c7d7e5671d323ae456de08fd2c011 "$out/images"
```

当前无运行切换，撤下候选即可回到原基线。若将来已写过私有字段，回退时在对应的原源上仅保留 `tools/xl32-g07-return-privacy.patch` 中两处投影过滤，不与完整补丁叠加。该兼容 Owner 无静态资源的测试制品为 `9cd8f261c13398621c6b43d9ce449c37f1aa0f1f87e2e554a48b8f4a3f3eeb0c`。已验证旧接口隐藏返程字段，原处置仍可见，再接回后凭证仍有效。无需删档、清表或修改余额。
