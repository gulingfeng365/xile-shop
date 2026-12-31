# 接驳与票价对照

本目录按已签地图的站口与路程试算，价格未作为正式扣款授权。市内按每段实际服务和地铁闸内行程区分。地铁换线后合并乘车米数，步行、候车和室内楼梯不收费。地铁每 10 公里 1 币，最高 5 币。公交和电车每次 1 币。一次付费产生一次 60 个交通运行分钟的跨方式接驳优惠，减 1 币，优惠用完不再续期。市内月支出试算上限 36 币。交通时钟暂停时优惠期限不消耗，封顶按正式世界显示的本地月份重算。

城际服务单列。高铁、普铁、民航的试算单价按整币向上取整。K102 目前按既有免费规则，目录收录线路不等于已有可售班次。与旧方案对照时保留 528 币的家庭月可支配收入基准，乘客可在表格中调整。

在重建目录运行以下命令，在空目录中保留站口到大厅和反程的 60 份结果。电子表格使用 xlsxwriter 写入，openpyxl 和 zipfile 重新读取并校验。

```sh
export CITY_NATIONAL=1
work=$(mktemp -d)
node transit-terminal-audit.mjs rail-map "$work/trips.json"
node mobility/measure.mjs "$work/trips.json" "$work/compare.json"
python3 mobility/summary.py "$work/compare.json" "$work/compare.xlsx"
node --test-reporter=tap mobility/fares.test.mjs
```

地图参照、计价与账务各自有独立边界。读入设计文件和打开「票价」均不创建票、座位、现金流水或角色余额。
