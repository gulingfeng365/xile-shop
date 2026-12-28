# 已核验班次与签到执行者

仅供现有服务在独立授权下调用，默认关闭。没有新增路由、定时任务、数据库迁移、生产绑定或发薪入口。

```js
const executor = createNationalWorkDispatch(env, scheduler, {
  enabled: true, readDutyApproval, verifyDutyApproval, resolveDutyOwner
}, nationalWorkDispatchAuthority);
const result = await executor.run(waves, previousReceipts);
```

- scheduler 必须由同一数据库的 createNationalScheduler 创建。waves 来自各区 prepareWave，需已由原队列提交。每次最多 8 个区任务、16 人，按纪元和序号去重。previousReceipts 首次省略，后续只传同批返回的 receipts，重读时按原回执重新验证。超出人数限制会返回 person-limit 和 hasMore。将同一组 waves 与本页 receipts 传入下一次 run，直到 hasMore 为 false。每页结果独立，失败或拒绝也计入 16 人上限，防止后续人员一直得不到处理。整轮扫描结束后，可在审批恢复时用保留的 receipts 重新核验未成功项目。
- 续读游标绑定任务、区、已提交波次、分区回执和最后尝试序号，复核当前位置后继续。游标只用于排序，不能授权签到。跨实例续读需要在创建执行器时注入同一服务端 cursorKey，即可用于 sign 的 HMAC-SHA-256 CryptoKey。默认使用本实例临时密钥。密钥更换或游标受损时拒绝该页，保留可再次核实的正式签到回执。读取暂时失败时保留原凭证，不应在同一次调用丢弃。
- readDutyApproval(q) 由独立可信服务提供，必须绑定原岗位、人员、班次、工位、时钟、计划和队列凭证。返回 source 为 formal-work-check-in-owner-v1、scope 与 q 一致的审批，以及 approvalId、ownerId、issuedAt、expiresAt、revoked。verifyDutyApproval(a,q) 必须实际复核审批来源、授权范围和撤销状态。禁止从提交内容、模拟人数或计划直接构造审批。resolveDutyOwner(ownerId,q) 只允许返回对应服务中已注册、具备自身凭据验证和原子防重能力的签到执行者。
- createBakeryDutyOwner 复用正式账户、工资预留、签名行程和原签到执行者。必须注入独立批准的冻结 pin、ownerId 及 readScene、readApprovedTrip、readTrustedIssuer。审批另须绑定 subjectHash、choiceId、reservationId 和 tripDigest。原面包房 SQL 只允许开班时或之前签到。若 #762 班次所有者已给出早于开班的签到窗口，还必须由独立审批明确提供 allowEarlyCheckIn=true、checkInFrom 与当前计划起点一致、shiftStart 与原签名行程和预留一致。没有提前窗口时只能在开班时刻签到，不能自行提前、补签或提前生产。专用首班 HTTP 入口原有的单人范围保持原样。
- 成功必须读到正式成员的唯一下一版本及可核对的到岗回执。readAfterAttendance 只允许同一时钟的一次正式签到变化，逐人取已消费凭证，通过事件前态与当前态还原并比较完整分区摘要。普通 readCommitted 校验不变。返回 recorded-revalidation-failed 表示已读到写入、最终复核未通过，不当作确认，也不会自动撤销已提交事件。单人失败不阻塞其他合格居民。
- 仅实现签到。未新建账号、岗位、工资预留、行程、位置或权限，未执行生产、下班、支付和补签。停用调用即可停止后续操作，已有事件由原权威账本保留。

## 验证

在已装入 #1021 四个原始文件的 development/society 运行

```sh
CITY_NATIONAL=1 NATIONAL_SCHEDULER_UPSTREAM=1 node --test --test-isolation=none world63-national-scheduler.test.mjs world63-national-work-dispatch.test.mjs
```

13 项通过。原生 SQLite 联动原区级队列、目录、成员账本、经济主体查询、原面包房签到函数与签到触发器。签名行程用隔离密钥，账户、工资预留、街面与室内到岗记录、日程、身份批次和授权读取器为测试数据。另用合成岗位执行者测试 5 人同批的丢响应、过期、撤销、故障、后续成功和重放。同一调度实例及内存库验证 8 区 25 人，其中首 16 人审批过期，另 9 人分区续办，随后 16 人审批恢复，单波累计 18 条回执。另测 17 人 16+1 分页、读故障、同密钥重建执行器、游标篡改、提前 15 秒签到授权及晚 1 毫秒拒签。未验证生产吞吐。
