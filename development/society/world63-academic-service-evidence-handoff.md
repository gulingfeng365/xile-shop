# 学习与实习原始回执复核

基于 `e2e5f95b3c6cff9caa01d19e438744bd7c988f52`。仅限独立合成试点的服务端。未修改官网、原任用与职业目录、时钟、人口、场景、教学、工资或支付入口。现有大学 v1 无需改表。非区属校园继续依赖原负责组复核 `tools/xl32-g08-campus-station.patch`，本批仅在新课次的原有不可变开课回执内增加现场依据。旧开课回执缺项时原成绩单仍可用，扩展复核返回 `null`，不补写旧数据。

## 交接给原负责人

- 大学使用 `readUniversityEvidence({db,scope,purpose,readPermit})`。仅接受 `academicScope` 中的城 2 学业 v1 专库。读取原课表、教师实际到教室和授课回执、学生到场及完整六段授课、教务与助教和研究员的原签到和服务单、走到研究院和上楼的转场记录。按实习原卷和核验回执、答辩、毕业及原 POP 生命周期收据核对资格。原游戏毕业时清除当前专业和实习状态，以当时的实习记录和已归档文凭交叉核对。课后结清四个班次仍可复核。
- 非区属校区使用 `readCampusEvidence({db,scope,slotId,purpose,map,workplaces,readPermit,readSceneArchive})`。按原校区专库标识、真实校址与两处工位、班级独占、签到和一次授课、到场与连续出勤、实训与考试记录复核。试点没有真实到场依据时关闭。
- `readPermit(head,target)` 由会话与学籍负责人提供。每次读取前后独立授权，返回关联的 `head` 六项时间与经济版本、`target` 的 `pilotId,epochId,slot,purpose`、学习者 `id,cid,generation,enrollmentProof`、`approved:true,synthetic:true,formal:false,revision,receipt,expiresAt`。未成年另要本次授权的 `guardianApproved,guardianReceipt,guardianExpiresAt`。不得接受客户端自行提交的姓名、角色、工位或许可对象。批准用途限定为 `school-record`、`internship-review`、`qualification-review`。任一授权失效、角色代际不符、专库标识或版本变化均返回 `null`。
- `readSceneArchive(head,target)` 由原现场负责人返回 `{arrival,attendance}`。按服务器提供的课次、人员及原始到场回执索引取不可变记录。到场记录需有原会话的学习者字段及监护批准、到场时间 `at`、`station`、`receiptId`、`immutable:true`。出勤逐段沿用 `confirmClass` 验证双方身份、班次、坐标、起止和原回执顺序。测试通过实际步行取得场景样本，再由隔离读者提供。正式出勤归档读者仍由原负责人接线。
- 返回记录只用于授权复核。引用号只在同一专库、时期、人员和代际内有效。禁止将记录直接发到前端或用作通用入职凭证。无自动录用、工资、经验或证照。#573 的匿名年度教育模型与单人凭据分离，不向模型回灌单人样本。#561 的城 1 科研与 #567 的城 1 图书角保留各自的任用、实际到岗和审批，不能用城 2 回执代替。图书角资格检查仍要求对应培训证书。

## 本机复验与撤回

```sh
export CITY_NATIONAL=1
export XILE_WORKPLACE_MODULE="$WORKPLACE_MODULE"
git apply --check tools/xl32-g08-campus-station.patch
node tools/xl32-g08-campus-station.qa.mjs
XILE_POP_NATIVE_D1_MODULE="$MINIFLARE" node tools/xl32-g08-campus-station.qa.mjs
XILE_G08_LIBRARY_MODULE="$LIBRARY_QUALIFICATION_MODULE" node tools/xl32-g08-university-evidence.qa.mjs
```

使用 Node 24.22.3。第九组空间模块取自 `2afc83be116fccafe36ca112086d10b9b16499ce`。图书角检查读 #567 `aff34f6852d3e6c101be6428463ff7db09d1bbb1` 的 `development/society/world63-pop-library-qualification.mjs`。去掉该变量只略过图书角衔接断言。

本机独立实测结果

- 六个校区 6/6 完成原场景通勤、任职签到和授课后复核。职校和研究院可复核实习，幼儿园没有毕业证。追加监护许可到期或缺项后，五个未成年样本 5/5 按预期拒绝，完整授权仍能复核。
- 临时本机原生 D1 研究院 1/1。教师步行 114.84 米，学生步行 141.94 米，二楼 60 分钟。一笔签到、一笔授课、一次实习，毕业 84 分。
- 大学 SQLite 原业务操作 174 步，结薪后复核六段各 10 分钟的授课和累计七次过门。实习通过，毕业 84 分，原求职题数由 1 变为 0。资格复核前后时钟、经济版本、勤务数、学生步数与课程版本一致，去掉任一类原始回执拒绝复核。图书角原资格检查拒绝只有文凭的教师和职员申请。仅用合成样本。

撤回时停止调用新读者，恢复本批第八组文件至基点即可。没有新绑定、新表或迁移。未作生产发布或官网验收。
