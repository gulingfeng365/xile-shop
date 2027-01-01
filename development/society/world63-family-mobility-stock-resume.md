# 全国原车籍断点续查

#29 与 #32 的持有方离线工具。适用已批准的不可变原库单文件快照。沿用原 `readStockFile` 同一读事务、当前成员及两路车籍核验，未增加 HTTP、定时器、远端连接、生产数据库脚本或建表步骤。原有一次完整读取仍可独立使用。

## 使用

原库副本应来自同一时刻的完整快照，含原索引和已审核的真实数据。不得将仍在写入的文件或正在使用 WAL、共享内存及回滚日志的文件当作独立快照。新命令额外使用一个专用本地私有进度目录和一次任务专用的随机 32 字节密钥。密钥通过环境变量 `FAMILY_STOCK_PROGRESS_KEY` 提供 64 位十六进制文本。续查必须使用同一密钥，禁止提交密钥、进度文件或原库。不要复用平台和生产凭据。

```sh
# 首次最多处理一万户，目录不存在则按本机用户私有权限创建
CITY_NATIONAL=1 node tools/world63-family-mobility-stock-resume.mjs "$SNAPSHOT" "$MANIFEST" "$PROGRESS" 10000
# 再次执行，从最后完整家庭之后继续，省略户数上限则读至完成
CITY_NATIONAL=1 node tools/world63-family-mobility-stock-resume.mjs "$SNAPSHOT" "$MANIFEST" "$PROGRESS"
# 不需保存进度时沿用原命令
CITY_NATIONAL=1 node tools/world63-family-mobility-stock.mjs "$SNAPSHOT" "$MANIFEST"
```

启动时流式核对文件摘要及原库头、原人口区界、核验源码、清单、地图和世界版本。每次重启均需通读文件字节，并在原户号索引定位一次已完成的整户数。运行中按同一索引连续读取，每次最多 32 户，默认每 4096 户和主动停止时保存进度。崩溃后只需重查尚未保存的批次。文件名仅含完成户数。进度仅存各区聚合计数、范围摘要与完整性校验，无原户号、序号、车牌、坐标或账户。采用私有目录、文件落盘及原子硬链接，需支持这些操作的本地文件系统。并发写同一进度时必须逐项一致，不能覆盖不同结果。

中途只返回 `processed` 和 `done:false`。完整结果按 296 区和 63 城分组。未接入者、未关联家庭、未知登记、已核实无车、实际自有车、租赁和合法停车分别计量。没有足额真实证据时 `nationwideOwnedVehicles`、`mapVehicles` 各自保留 null。`writes:0` 表示对原库零写入。任何进度、统计或一致性校验均不授予资产权限。更换快照、版本、密钥或发现异常时停用原进度，使用新的私有目录从头核对。撤回工具不需要还原任何原库数据。

## 隔离复核

按[原库组装](world63-family-mobility-release.md)配置 `FAMILY_REGION_ROOT`。从仓库根目录运行

```sh
export CITY_NATIONAL=1 FAMILY_MOBILITY_INTEGRATION=1
FAMILY_NPC_ALL_CITIES=1 node tools/fixtures/world63-family-mobility-stock-resume.test.mjs
FAMILY_INDEX_LOAD=1 node development/society/world63-family-vehicle-feed-core.test.mjs
node tools/world63-family-mobility-national.mjs
```

跨进程案例在一个 63 城隔离原库中独立验真两宗购车与 61 户空登记。并发接续同一进度，最终各区、各城和全国结果逐项等于原完整读取，原库字节未变。另覆盖进度篡改、错误密钥、原库替换和不完整快照。60 万条匿名索引负载只检验定位与验重。2,500 万人范围完整遍历只检验人口定位和 C38 模型。两者均不会签发车籍。
