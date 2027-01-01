# 社区导诊的真实到岗、服务与班次结算

接续 `aa3a5612b74247ad35e6fcebd63b0f084ebeaeb4` 的社区诊所直接转诊试点。仅在全新、独立合成专库启用。原试点、正式账号和正式数据库没有变更。

## 接线顺序

1. 共享场景负责人先核对第八组 `e2e5f95b3c6cff9caa01d19e438744bd7c988f52` 中的 `tools/xl32-g08-campus-station.patch`。本批 `tools/xl32-g08-community-station.patch` 是其上的两文件增量，继续复用原通勤、路径、碰撞、签到与勤务接口。社区入口只接受 `trial-community-city5` 的 `synthetic.pop.community.city5.v2`、第五号城市内的一楼诊所接待位和 `extra:medical-receptionist`。不得叠加校园绑定。医院仍用原医生场景和原诊所负责人审阅的 `tools/xl32-g08-clinic-origin.patch`。这些补丁均未写入共享源码。
2. `openCommunityWork({db,map,workplaces,readPermit})` 由隔离服务端创建。把 `station` 交给场景的 `community` 配置。原工作地必须实际建成并可达，原任职、资格、岗位与预算先经审批。学校和社区两条专用接线均默认关闭。
3. `readPermit(head,target)` 由受信的雇主或当前会话独立验证所有版本、主体、代际、身份、任职、工位、岗位资格、经费及占用。校验后签回 `head`、`target`、`source='authorized-community-employer'`、`approved=true`、`synthetic=true`、`formal=false`、`occupancyChecked=true`、`availableForStaff=true`、`qualified=true`、`funded=true`、许可回执 `receipt` 和游戏有效期 `expiresAt`。患者同意和预约授权另由原 `readScene` 验证。
4. 原场景先从导诊员本人住宅步行到柜台，合法签到。调用 `act({action,requestId})` 的 `hold-shift` 和 `staff-counter`，由原工资业主预留。沿用已有医疗团队固定工位交接，原位保存同一时刻和姿态，仅移交这名合成导诊员的移动状态。原身份、任职、所有通勤回执、原始到岗记录和工资预留都保留。门诊医生仍独占原有活动场景，禁止导诊员再生成第二个身体。交接校验失败时整笔回滚。
5. `counter()` 返回已确认的导诊员、旅程和柜台回执。原现场读者按每一步重新授权，合入 `queue`、`refer`、`depart`。正式运营需另由原场景方提供全体行人、车辆、室内占用与预约许可。患者到达后，由原规则验证导诊和患者连续在位满十分钟。转诊登记保留团队辅助回执 `clinic:team:refer`。不能用导诊回执收费、领药或代替医生接诊。
6. 医生按照原排班签到、接收转诊和预留工资。两笔工资同时预留时，用 `advance-clinic` 调用原实测工时业主。导诊时段只取实际到院步行、逐段候诊、医生通勤、患者转院、医生在岗等原始时间依据。漏段、重复、越界或失去任职不得结薪。用 `settle-wage` 将导诊的完整班次和辅助回执交原工资业主结算，再按原医院流程结清医生工资。两个用工单位各自承担自己的工资。
7. 授权职员使用 `statement()` 复核本人到岗、辅助服务和支付。患者端沿用 `history()`，其中 `communityWages` 仅描述接待操作本身的资金变动。发薪发生在雇主独立操作中。不得把职员工资凭据提供给就诊者。

本批只提供单次合成班次。未接通正式世界、连续多日值班或返家。独立语句只在创建临时库之前组装，社区表原始 SHA-256 限定为 `1bd28f643fad35d7c09fc24f7afda97503492cdf6a9b151cc32b29cd0904c4a3`。旧库不迁移，新接口拒绝缺少柜台与凭证约束的数据库。

## 复验与回退

```sh
export CITY_NATIONAL=1
export XILE_WORKPLACE_MODULE="$WORKPLACE_MODULE"
export XILE_G08_CAMPUS_STATION_PATCH="$CAMPUS_STATION_PATCH"
XILE_G08_RECEPTION_WORK=1 node tools/xl32-g08-community.qa.mjs
XILE_G08_RECEPTION_WORK=1 XILE_POP_NATIVE_D1_MODULE="$MINIFLARE" node tools/xl32-g08-community.qa.mjs
node tools/xl32-g08-community.qa.mjs
```

第九组工位模块取自 `2afc83be116fccafe36ca112086d10b9b16499ce`，校园接线补丁的 SHA-256 为 `f8ceb474fe5573ed66331f488b55200cdb8fd821834413ca2d9a69457a479efc`。Node 24.22.3 和 GNU patch 在本机临时目录严格核对原始、校园和社区三个版本的字节，再让测试进程通过独立 ESM 地址装入接线。撤回时停止新增接口，恢复本批独立文件到基点即可。未发布、未绑定，未作官网验收。

### 本机结果

SQLite 和全新本机 Miniflare D1 均走完柜台交接、门诊、收费与两名职员结薪。导诊员从本人住宅步行 68.25 米到柜台。患者步行 396.87 米至社区诊所，再从同一候诊位步行 641.97 米前往中心医院。医生从本人住宅步行 130.09 米。到院后另等 10 个游戏分钟，原就医接口收费一次，患者余额 100 变为 88，医院入账 12，药品 2 余 1。

导诊的完整 14,400,000 游戏毫秒由 126 段查得到的原始证据覆盖。并发结算导诊工资只有一个请求成功，刷新和重放未再次支付。两名职员各得 12 联邦币，两处工资经费各余 18，工资经费与钱包合计仍为 60。各试点金额均为隔离合成值，不计入正式登记。

导诊职员专用查薪和签到失效拒绝在后续 SQLite 专项测试中通过。首次临时 D1 测试时间早于这两项补充。
