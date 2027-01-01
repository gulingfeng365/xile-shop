# #2345 原现役全国匿名活动 wide Worker 精确封存源码复用
源-only，不执行发布、scope修改、队列或任何生产写入。实际主站读到匿名国封滞后。原因不是此轮网站故障，而是原申请限时结束：2026-12-30 09:18:25 北京停止，现役部署 d00c6bde… disabled version 5 `697547be-46fb-4d0c-9508-9d1f915951db`；此前实际批准运行 deployment a71585b0… v7 `0167d6fa-f2bd-4a94-90a0-00f5fe52775c`。实际版本元数据确认二者 script.etag 均 `271c94ec5fab5d2718856fcb92aba7dba46c7af03a50faa3d9369a2ce9ade05e`，代码相同、12原绑定同名同类型，区别为停用 mode/expiry/through。最新脚本 settings 不等现役绑定；不得据此声称旧批准仍有效。v5是禁用回退点，旧 v7 的原权限已过期。

实际 `content/v2` typed 13 modules，name=filename、application/javascript+module；主入口 `current-phase-worker-entry.mjs` 保留原 fetch 404、queue、CurrentPhaseControl start/status/pending/step；compat 2025-04-01, usage standard, CPU60000ms/subrequests1000。原 #2345 现役目标 SHA e8566734…→ Git ref `refs/pull/2345/head` original `development/society/current-national-model-baseline/current-phase-seal.mjs` blob `9ae8ed5450f2f19f06f3cf732b8a98fcc221edef`, 7954B SHA `eea4d5f43bc8d4561af9a92dd53fd479d214d5ce60330e45056147c27f9d5864`, 完整 Node --check --input-type=module exit0。保留原 12模块和13 MIME header，不改模型、时钟、领薪、任务、绑定、签名/权限或其他簿记。真实typed源码只读合成证据（boundary每次不同，必须以全部模块SHA验明）：
```json
{
  "typedModuleCount": 13,
  "typedModuleDigests": {
    "current-phase-clock.mjs": "6e8e325c6b6a67f4a6e40427ac11416f70ca60d90a48b8c7e7a0cc6ebdab8e71",
    "current-phase-coordinator.mjs": "a06d72aa10347840efccde7a6b7e2ae1fa28f4f4d9026072257062397532ad24",
    "current-phase-host.mjs": "99d2d682d029d3dbd0bd22384c8040d3635192b7513d2cb9aa74baed22f73ffe",
    "current-phase-owner.mjs": "e2c94be2715f7a577256ab9ce8752fd4ac53506b5e0fe316928f42d83d856534",
    "current-phase-plan-cache.mjs": "c58fa31eeac7bf692998f0022a3c38461e199b0e3e3bd09e8e4d573ab5c3f6b1",
    "current-phase-worker-entry.mjs": "d724136fa6a91835360bf51f4ccfdac21dd6e266e010289ae1d92797f811a296",
    "current-phase-districts.mjs": "9edb91d328a994d824687230237cf749750a4b80bf5b80ecdb5354af0bac980f",
    "current-phase-frame-gzip.mjs": "7820429ed1fc4966cfa464d2d500365e7dce42e1027fa7db36fcb958e56622db",
    "current-phase-opening-adapter.mjs": "3cfb184d7b7b757590a6a84d47ae5450d6d04c7bb93b8f3f440762cf683b665f",
    "current-phase-runtime.mjs": "23c22e158c1f0e6d08cda4e4a3e6708675932426872bf4349526f96fa94a0868",
    "current-phase-seal.mjs": "e8566734224916c27b1302b5d22b6acbf81e15621f25e28674e3f39123df307d",
    "current-phase-worker.mjs": "fdf48444909bee0b1d5eb490f214ac14598a29236c42b8d104c08516fd87603d",
    "original-roster.mjs": "83b7469eb3ee29f28e691fd5dc943347358d5a17500670a51d00b9a73beaff04"
  },
  "allHeaderApplicationJavascriptModule": true,
  "baseRawSha": "b3058bf8a110bc02535b4f5ab688868d2c76264499f36708a4a6c148e4f65fb8",
  "baseBytes": 987770,
  "candidateRawSha": "ce45f200d15404cebd3497ec973dffb9007b112e57957da9150c4f2e1dd24ac9",
  "candidateBytes": 989795,
  "candidateTarget": "eea4d5f43bc8d4561af9a92dd53fd479d214d5ce60330e45056147c27f9d5864",
  "unchanged": 12,
  "inverse": true,
  "main": "current-phase-worker-entry.mjs"
}
```
工具 `composeCurrentWideHardenedSeal(actualTypedSource, originalReviewed2345SealText)` 只接受全部13原body/typed header及 exact #2345 target，返回 candidate + exact inverse，不具备部署或授权。

## 实际只读前置（1月2日）
- 現役物理 R2 匿名模型 head seq22 target1805138311741, SHA `e52e3d3fa57f655a467967f3e20427218d7795bcc9ac06335d144e5c81624590` 的真 national seal 25,292B，25M phase counts守恒、296唯一地区/digest、modelOnly、formalWrites0/financialEvents0。control run sealed seq22 lastThrough同head,target null,done0。队列 `xile-national-current-phase-wide-v1-1h` id 0e43178f05f14084bc422f655596a0a1 只有原producer、无consumer、metrics backlog0、无cron。
- 正式 D1 global world 已提交 version8007, processedWorldMs 1805489415304, epochAt 1802479753842（同national-initial-world.formal.v2），真实 elapsed 3,009,661,462ms；查询9 rows read/0 writes。
- 原 clock read-only view worldMs 1805498354722, paused0, revision3, rational1, rate1.5, day_index=floor_day_index=20897；6 rows read/0 writes。实际 raw ahead，不使用其未来增长扩展已批准 cap，不改显示日期、时钟或正式结算。
- 本轮用户已批准原队列续算至北京时间2027-01-02 10:38（UTC02:38，epoch ms 1798857480000），按实际已提交上限固定1805489415304。由根/原发布者执行既有审批；本工具不签发/实施授权。原模式精确 owner-approved-current-activity-v3，仅启用该原 wide worker；固定总 cap 和新expiry；旧已禁用 v5保留。根按用户“首轮验收再续”要求先仅启用 first through limit=1805152711741（head+4h≤已批准总cap），相同新expiry；原 finalize 只在 lastThrough<throughLimit 时才发送下一次start，因此首轮完整国封后自动不续第二轮。
- 原代码 scope 通过严格 manifestHash/closureHash/sourceRoot、原物理双桶、expiry、through limit和只读官方 elapsed 校验，不存在额外 Ed25519 grant。切勿使用 #1546 私有身份目录 grant。不得扩大任何资产/正式人口/金融/时域权限。

## 首轮正式验收与自动停止（发布人执行，本文不启动）
精准留原 physical bindings、private entrypoint、queue producer、CPU和 source pins；恢复仅同一队列、同一脚本的单一 consumer（建议 batch1/concurrency≤2/maxRetries3，经根核定；旧 consumer 已移除）。确保无其他写入者和现役版匹配；单次 exact `{"op":"start"}` 使用原队列机制，原 coordinator 根据 sealed lastThrough、fixed cap、actual nonpaused elapsed 建立下一4h以内轮次，保留原 CAS与immutable prefixes。禁止直接改 R2 current head/control、补名册、调时钟、经济结算或新增队列。首轮必须是真实 country seal seq23（target=1805152711741）、296地区+lane、旧parent+counts+control sealed、队列及CPU/失败核实通过。根才按同授权把 throughLimit 改为固定总cap 1805489415304，并在确认队列状态后 single start 原队列；不得先发第二轮。任何有scope、CPU、seal、确认或收费异常停止，保留真实已落盘；不可要求重做同已确认轮次。到 fixed cap、real expiry或明确停止后原 enabled() 关写；停止新增消息，移除本轮唯一consumer，恢复v5 disabled，保留原head+all immutable data/control（未完成run下一次原scope重新授权后原start恢复）。不清queue、回滚世界或复写正式资产。原clock若暂停自然停；不可擅自恢复时间。

## 规模和费用（正常热cache、无重试估算，不承诺免费）
差351,103,563ms=5851.726游戏分钟=97.529h。541 lanes/轮，每轮约334 district tasks、19 dispatch、355队列消息、正常R2 A1678、B7142。4h轮上限25轮=13,525 lane ticks、8,875消息、41,950 A、178,550 B。原Worker 60s CPU最大限制、1000 subrequests；25轮若batch1每8875调用各耗满60s保守CPU约532.5M ms=$10.65超额前（不是实测估计）。按官方 [R2价](https://developers.cloudflare.com/r2/pricing/) A$4.50/M B$0.36/M，25轮A约$0.189/B$0.0643；[队列价](https://developers.cloudflare.com/queues/platform/pricing/) 3次操作/消息，约$0.011；[Worker价](https://developers.cloudflare.com/workers/platform/pricing/) CPU$0.02/M ms，requests$0.30/M；原已使用R2付费标准存储按 [2027价调整](https://developers.cloudflare.com/changelog/post/2026-12-08-r2-pricing-update/) 旧订阅3月15日前$0.015/GB-month。 lane frame bound count+65536≤131072，25轮新frame保守1.77GB，不含其他对象/冷cache/replay。现有账户月额度及其他业务使用未知，必须首轮读取实际 CPU/queue/失败/封存及费用监控后继续，不提高账户级 spending limit。截止前能完成多少以实际封存为准，不快进或伪造真实进度。
