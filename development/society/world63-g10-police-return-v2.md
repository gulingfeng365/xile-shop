# 第10组 #822 / #1085 后继：原合法警务同班归队闭环（硬关闭）

现有 canonical legal.mjs 具有 `policeEmployee`（原正式岗位、机构、部门、任职、排班、新鲜在岗、未停职等）与 `fieldFor`（原真实来电、同 UID/CID/代际、有效分派、原勤务引用），并有原 `resolveCall` 与 `dispatchCall` 受理/完成流程。原 #1085 旧候选在隔离完整路径 18/18、手机5/5，但未接当前正式流。此 PR 复用旧 return 和 walk 源文件逐字，不重演其共享接线，不改任何现役模块。

新桥接器只允许原服务端已认证处理器内部捕获合法当前 `fieldFor`，同一内存原事务、同一岗位/角色/班次/事件原合法 resolve 成功后才可生成待归队锚；不凭历史推断，不创建案或警察。既有原路径验证器、双相时钟及服务端真实在场记录保持原要求；新校验拒绝无明确 CID/代际、异世界、换班/换任、超时或不新鲜观察、异常回执及未原受理事件。只在原既有新 dispatch 已正式接受后，才可清掉旧本班待归队锚；原分派、处置、历史收据与私有兄弟字段保留。

确证原旧 return 执行会覆盖整个 `privatePoliceService`（含 #1254 复用的 visualCaseIdentity/合法私有记录）。新只更新独立 `lastReturnV2`，其他私有字段保留。完成方案返回私有变更片段，不写数据。guardedPulse 在原 `society_guard`/writeState 批次之前准备同一原零金额 pulse，精确回核现有原 resolveCall 真实回执、原角色/岗位/锚点及同一已经存于服务端的观察相等；失败全部回滚，原请求不重新收费，不追加独立状态写入。调用方在原 pulse 保留原 elapsed/last 等状态，只移除 policeReturn 字段并保存该私有片段。临时token不是HTTP身份或新授权；只能由真正原入口取得。读摘要异步结束再验证当前持久 world 版本及同民籍角色/原锚/原回执摘要；只公开本人原归队状态与限定摘要（编号、时间、楼层、计数、距离摘要、不可另支付），不返回原坐标、轨迹、请求ID、私有回执、内部状态。

## 实际验证
Node 24.24.0：`CITY_NATIONAL=1 node --test development/society/world63-g10-police-return-v2.test.mjs` 5/5。真实当前 legal.mjs 的原岗位/fieldFor/resolve/dispatch 函数，原 #1085 return 与原 clock/sameDispatch 函数，现 `database/migrations/city2d-society.sql` 原 society_guard、真实 storage readState/writeState 及 native SQLite。旧覆盖无私有兄弟字段→新完整保留；原合法 resolve 与零金额归队一份收据、跨读取同回执；旧代、错岗、旧班、异世界/帧、过期观察、无原案回执、错误场景、重放、并发修改拒绝；实际原新派单才可清前次锚。无生产读写、无新增表、无资金变化。fixture 地理坐标明确为合成 station，当前新版真实地图、完整 Worker 和官网在场流程未运行。

## 接线与正式验收前置
- 硬关闭常量，未挂正式入口或任何使用方。把 `createPoliceReturnV2` 仅在原 legal 模块中绑定原私有 policeEmployee/fieldFor/sameIdentity 及旧验收方法，原 handleField 在合法 resolve 前 capture、合法完成后 afterResolve；原新 dispatch 成功后使用 supersedeAfterDispatch。调用入口必须来自现有认证会话和权威正式世界scope，不以浏览器提供 worldKey/subject/position 作为可信证明。
- 原 Worker 有效真实请求既有回执与CAS不变；在原 pulse 已认可归队场景中准备原守卫同批保存，失败从实际 fresh snapshot正常重试，不制造新回执。正式启用必须重新验证最新真实地图静态拓扑/现役运动承认契约与原观测的合法性，不将旧版浏览器坐标当作新的独立运动或签发权限；当前正常 presence 只是原视觉/存在采样，不能绕过最新Owner运动门禁。若缺可信同一角色当前经授权的正式移动证明，则仍不开。
- 原本人接警 desk 只读最终同 session / world / CID/代际核验及新 canonical 共享投影过滤须一起保留；其他人员不得得到轨迹或内部回执。当前未改变旧历史或正式账号。
- 专用合法在岗警员 / 报案者专号、正常原实际分派/出站/到场/处理/回同局、刷新复用回执、无扣款/旁观者泄漏，需专项正式写许可、当前正式权限及统一 #32，必要时受保护正式接线获批才可执行。不注册人员、不制造新正式案件、不开门禁、不部署本 PR。旧 #822 / #1085 的完整地图与手机归队原范围保留，不能以此源码候选关闭全部交付。
