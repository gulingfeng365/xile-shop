# 隔离住宅存档与降级演练

当前只注册 v1。运行 `node --test tools/city2d-build-{model,migrate}.test.mjs` 检查基线、双向映射、缺失资产、重号、未知版本和 SQLite 回滚。测试不联网，也不需要运行预览服务。

## 基线与读取

- `site/city2d-build-model.js` 是冻结的 v1 实现。测试锁定其 SHA-256（d32d3671b1160b8e7a438e634df19f8ba88bb9a7901461a9721c6c9676d45150）。下一版应另建模块并保留旧依赖和测试，不可直接改写 v1 后替换摘要。
- `site/city2d-build-migrate.js` 导出的 `restore(unit,diff,assets)` 读取 JSON 解析后的差分。`null` 表示 v1 未修改户型。没有档案时同样传入 null。服务器在同一事务中按套号读取 trial_assets，保留已售记录。无 trial_asset_units 映射的资产归 home:1:101，其余必须对应 home:1:102 或自建楼层的存档。购买或出售后再次读取最新登记核对。省略 assets 只适用于离线几何读取。
- 读取时检查原模板家具编号和品类，额外家具必须是已登记、未售出的 UUID。收纳仍计入所有资产。再编码核对多余字段、重复行和无效删除。未知版本或异常数据应中止整个事务并保留原档。
- trial_assets 没有品类字段，旧表也没有签名。合法坐标替换、购入家具品类替换或持有人改写等仅靠图纸无法追溯。独立保管的可信摘要可发现备份后这些变化。摘要本身不能证明首次备份前的来源。

## 双向映射

`makeRegistry(v1, candidate)` 接收带 version、generate、delta、decode、validate 的编解码器。差分须携带 v，空差分的代际由调用方明确指定。测试中的 99 仅是内存夹具，使用改名的编号、不同默认墙纸和完整快照，未进入运行注册表。

`registry.remap(unit,diff,assets,from,to,ids)` 先还原源图，再按 ids（旧编号到新编号）逐一映射完整模板，包括已拆墙。源与目标的模板须一一对应且家具品类一致。保留玩家自建墙、购买 UUID、收纳状态、房间标签、材质和绝对坐标。遇到目标重号或不适配几何即拒绝。按目标编码后立即读回并按编号核对整图。反向调用交换版本并反转映射表。测试验证降级后原差分一致。此接口只处理稳定编号变化，涉及单位、坐标系或房间标签语义变化须另行评审。

## 自建楼层与历史

- trial_blueprints 保存每个地块的连续修订。逐版核对 construct、remodel、remove 和试建者身份。所有非拆除记录均用 plotError 校验 v1 外壳，拆除行必须保留且 plan 为 SQL NULL。同址重建使用新建筑 UUID。
- 自建套号为 `site:<建筑 UUID>:<从 1 开始的层数>`。用该建筑对应楼层最近的有效外壳和按套归集的资产调用服务端 restoreSuite。套内资产持有人须与试建者一致。未知版本、缺失外壳、跨户错配或遗失有效资产时终止备份。
- 减层或拆楼后保留 trial_build 修订号，diff 必须是 JSON 文本 `null`，关联资产只能是已售状态，并且该层必须曾经存在。恢复副本保留这些历史行，避免同址重建沿用旧楼装修。trial_build 只存末次装修，无法恢复过去每次室内操作。

## SQLite 逻辑备份

只接受 `/tmp/build-*/文件名.sqlite` 隔离目录内的临时试玩库。先在权限为 0700 的新目录中用隔离预览产生 trial_build 和 trial_assets 表，或只产生 trial_blueprints 表，关闭该预览。以下示例假设在同一 shell 内设置了临时目录变量 d，库名为 trial.sqlite。

```sh
tool=tools/city2d-build-backup.mjs
digest=$(node "$tool" backup "$d/trial.sqlite" "$d/before.sqlite")
node "$tool" verify "$d/before.sqlite" "$digest"
node "$tool" rollback "$d/before.sqlite" "$digest" "$d/recovered.sqlite"
node "$tool" verify "$d/recovered.sqlite" "$digest"
```

源库只读，在同一快照运行完整性检查和模型还原。SHA-256 覆盖按主键排序的住宅差分、资产、套号映射和全部建筑历史。存在建筑历史时按以上顺序计算四个数组的摘要。没有建筑历史时沿用旧摘要格式，含映射的三组数组或无映射的两组数组。把摘要保存在独立可信位置。回滚从已核验备份创建全新的逻辑副本，拒绝覆盖任何已存在路径。若失败，保留原档与备份，停止切换。不会回写运行库或迁移生产数据。

该副本不含用户、登录、回执、余额、世界时钟及其他表，因此只可复核住宅和建筑档案，不能替代整个试玩世界或单独覆盖发生后续交易的资产记录。演练结束按临时目录生命周期清理，禁止提交库或档案。
