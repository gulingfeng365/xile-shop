# 非区属校园教师班次与结薪

从 `3b6b9a1055eb8dede47966d64aa78b937be00e36` 接续。仅限全新、物理隔离的合成校园专库。本批没有官网入口和生产绑定。未修改原工资、人口、时钟、任职、地图或场景源码。

## 原接口与授权

`openCampusPayroll({db,scope,slotId,map,workplaces,readPermit})` 只服务一个已任职并签到的教师和已批准的课次。可调用 `view()`、`act({action,requestId})` 及仅供雇主读者调用的 `teachingIntervals()`。仅有 `hold-shift`、`advance-work`、`settle-wage` 三项操作。岗位、班次、资金和工位全部从服务器解析。

- 本次权限由当前会话、雇主和场地负责人提供。服务端 `readPermit(head,target)` 必须独立复核原任职、身份代际、到岗签收、岗位资格、经费和实际工位占用后，返回对应 `head` 与 `target` 字段、`source='authorized-campus-payroll'`、`approved=true`、`formal=false`、`synthetic=true`、`stationConfirmed=true`、`qualified=true`、`funded=true`、授权回执 `receipt` 和游戏有效期 `expiresAt`。原工资业主写入前重新核对授权、时钟、场景和经济版本。客户端不能提交人员、坐标、时钟或金额。
- 教师从住宅实际通勤，在原排班起点签到并向原 `createPilotPayrollCoordinator` 申请预留。四小时班次按原业主每次十分钟记录，课前准备、授课、批改和课后时间同属一个班次。承接原合成试点离散时钟，未接入正式世界时钟。当前开课时间与班次起点需相差整十分钟，课时允许 45 分钟。
- 原 `attachCampusDuty` 继续负责开课和现场角色。经原 `duty.lesson` 签收后才推进授课工时。`teachingIntervals()` 在课程结束、出勤确认前提供签收区间，45 分钟授课中最后一段只记 5 分钟学生出勤。雇主还需按原场景独立证明学习者与教师同场。出勤使用这些原工时回执号，原 `confirmClass` 核验双方身份、工位、排班与连续性，新库触发器比对实际工作签收号。更换一个回执会回滚整笔出勤。
- 只有教师任职、工时和一次授课依据齐全才允许原工资业主结算。原考试重试等待期间教师可以继续在岗。学生作业未及格而学校已确认离课时，雇主可在授权中把 `dismissedAfterMark` 绑定到最后一笔实际批改回执。仍要完成整班，保留学生未通过状态。不自动更改成绩、毕业或求职资格。

## 空库与撤回

`tools/xl32-g08-campus-payroll-template.mjs` 在创建本机空库前，仅在内存中为校园选配原授课回执读者。原 `world63-occupation-work-academic-pilot.sql` 的 SHA-256 限定为 `5b15ed7fc62faf905c8a4b4a7253c37e482f562e000bf55f2ee5ecd09a6a0368`。该工具没有数据库句柄。新校园课程表建好、录入角色前安装两个额外验证触发器。旧校园专库缺少读者或验证器时，新增接口拒绝使用，原课次仍走原入口。禁止迁移旧教学或正式库。仅在本机用原场景候选补丁和第九组实际工位演练。

```sh
export CITY_NATIONAL=1
export XILE_WORKPLACE_MODULE="$WORKPLACE_MODULE"
XILE_G08_SCHOOL_PAYROLL=1 node tools/xl32-g08-campus-station.qa.mjs
XILE_G08_SCHOOL_PAYROLL=1 XILE_POP_NATIVE_D1_MODULE="$MINIFLARE" node tools/xl32-g08-campus-station.qa.mjs
node --test-name-pattern='primary|research' tools/xl32-g08-campus-station.qa.mjs
```

本机 Node 24.22.3 与第九组工位版本 `2afc83be116fccafe36ca112086d10b9b16499ce` 联测。SQLite 七个案例全部通过，每个独立试点都完成 24 段工时并且只结薪一次。幼儿园、小学、两所中学、职校、研究院教师的联邦币工资分别为 14、16、18、18、18、20。每所学校初始 100，结算后校方余额与教师钱包合计仍为 100。小学考试首次未通过，原一小时等待计入六段实际在岗。额外中学案例的学生作业 0 分，校方确认离课后教师完成整班，得到 18，学生成绩仍为 0，未取得毕业资格。旧版小学和研究院专库两个兼容案例均拒绝新增工资入口，原课程和复核仍可用。

另用 Miniflare 原生临时 D1 复验研究院。教师步行 114.84 米，学生步行 141.94 米，原授课 60 分钟，实习通过、毕业 84 分。实际在岗 14,400,000 游戏毫秒，24 段工时，两个并发结算请求只成功一次。校方余额 80、教师钱包 20，刷新及重放未重复支付。

撤回时停用新增接口，恢复本批独立文件到基点。隔离库不重用、不迁移。共享场景补丁、现场读者和正式绑定仍须由原负责人按授权另行处理。
