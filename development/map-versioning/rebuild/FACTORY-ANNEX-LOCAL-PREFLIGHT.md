# 原制造厂近距专用装卸空间第一轮（source only, #29）
真实全国签图14,596 manufacturing-workshop，296区、2,745 settlements，2,477 settlements不足4厂；所有原spec 1092×692 game units（45.5×28.83m），每原block一厂，81厂原块包含 station/terminal附件。#2450原地parcel均未满足完整装卸+转向。绝不改变原建筑、产权、角色、存档、工位或原站。

复用#2465的原签图/原land owners及原现选613院商、1822学校、20机场、779次出口、21站点几何、63货站q。保留全部原blocks及先前unsigned child所有几何。此轮只逐原厂在±6原网格以内、原同settlement、真实landIndex/siteConstraints及所有既有与已选保留中选唯一近距原路边几何。每厂16×28m独立预留，同一候选不复用给其他厂、不假定共享容量；实际扫掠、送货路径、产权、道口、工业用地、消防交通仍需原owner审查。没有改变旧厂，31个原厂的同块早先院商候选raw不同，单独保留joint review，不擅自覆盖。候选不是现有土地、建成、迁移或合法运营。

Node24.24.0实际296/296全源静态完成，14,596原厂全部逐一：7,123个近距独立几何候选；7,442个此有限边界未找到；31个先前联合候选需审；65,271个预筛后的实际候选逐项进一步核验，不是独立空地数。296每区均至少1候选，候选并非全局最优，也不说明余下土地不存在。下一步必须扩大真实同原settlement合法候选、或真实共享工业园装卸/运输设计；共享按实际同时装卸/转向吞吐、地权及道路合法性核算，绝不将同一场址重复为各厂虚假独立容量。

完整确定性静态stdout JSON无LF SHA b0c089e27079c103d3dc5d0996ddd0932f285a2e226ac8f7afcef1d316d6f396 。本次summary JSON包含296个实际district raw hash、真实计数及 gzip(base64) 完整选中 q 每区清单（不是产权登记或签图）；保全这些预留，不能重用与后续候选冲突。若需要原厂ID逐条完整配对，在同确切源输入运行工具 full 模式；与当前full hash及296区各row SHA核对即可。未运行隔离游戏、未签图、未写正式、未部署。所有 mayActivate=false。

## V2 五站优先单一纠正（不重搜/不覆盖其他原候选）
#2463后额外五站11附楼q，真实报告 raw SHA 93313ec7d73ed1b0674f41f39663f13a1bb21bf9751b6084315d3d8c2af9e89b。实际全部7123 q与11q核对仅一冲突：YD-XL2-01-D01 xlb-yd-xl2-01-main-0001-36v 原建议[7107,16036,1,2]。单区全重算会连锁改变另一工厂，已拒绝；V2锁原112其他选择与295区，只对该厂按同原±6、原地/原安全核验，25候选检查找到替代[7099,16039,1,2]，距原门218.40m，原真实工位96、原8bay、原区块、地址不变。V2原完整修复报告 `evidence/factory-annex-rail-campus-repair-v2.json` raw SHA bc6614e5942f8ddc3d4acc0417e71ead6edbc8d4305ab0b1d83d77b1e20126aa，原district raw SHA 0dd44d63…→e77dbcd1…，其他所有选项/295真实原区证据原样；summary V1和原全量sha 保留历史，组合时仅按V2确切一行替代，不声称重做其他区。工具 repair 模式精确重演。仍全7123独立候选，7442有限未解，31联合待审，全部非正式土地/实际经营。

## V3 学校200候选优先的精确工业修复
共同源#2465 V2 exact 973b90ab2bbe021985ff2281fe7e9580bc3b9ed1，`evidence/industrial-annex-school-reconcile-v1.json` SHA c6157f889b216eda4e9a133d1330075ff0ef76d007934b77e2868d35337c2c1d。实际200学校q与当前厂7123/货站63交叉14区26厂、1货站。原26厂22同原±6独立替代、4明确school-priority-unresolved；其他7097个独立候选原样（仅此前单一站点V2另有精确修复）。货站唯一已在共同proof替代，当前63。现工厂7119独立规划,7446未解（含4校优先）,31联合待审；原全部14,596厂/原ID、工位、停车、地块现役未修改。**当前完整选中q** `evidence/factory-annex-current-reservations-v3.json` raw SHA 6e74b12b92d3e1b8831a9baedd73206adf7ed4c462b0b4ec58e455fe0eea46ca，原V1 compact和V2 repair保留历史，非当前q。当前296区raw hash（14区共同修订+1区五站单一修订）及gzip q在新报告。真实全7119+63+200+11与2机场新厅/shaft4rect冲突0。静态未启用，非正式地权/交通/实际服务。
