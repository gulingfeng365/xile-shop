# 全国工作与家庭生活复核 · 第 90 日

[296 区汇总](districts.csv) · [全国汇总与核账结果](summary.json) · [复核脚本](../national-coverage.mjs) · [断言测试](../national-coverage.test.mjs)

以下明细由服务端与 SQLite 共享的居民日程模型生成，使用 `c38-local-day-v15` 的单日结果。63 市、296 区、18,138 个聚居点覆盖全国 **25,000,000 个居民槽、13,227,834 户、768,678 个单位**。开局已有 **11,791,445** 人任职，第 90 日有 **12,500,002** 人在职。槽号只在该模拟内定位居民，不能当作正式 CID 或身份索引序号。模型记录不授予任职、工资、居住、通行或交易权利，也不证明在线玩家看到了这些居民。

## 从区查到聚居点

在区汇总中找到区代码，按下表打开对应明细。范围按文件中的全国槽号顺序排列。各行首槽、末槽均为全国一基且含两端，首尾相接覆盖 1 至 25,000,000。工作、出行和消费按居住地汇总，岗位容量按工作地统计。单位可能跨点经营，按区核算一次。

| 区表数据行 | 首区 | 末区 | 聚居点明细 |
|---|---|---|---:|
| 1–37 | YD-BC-01-D01 | YD-CG-04-D01 | [2,011 行](places-01.csv) |
| 38–74 | YD-CG-04-D02 | YD-HT-01-D03 | [2,360 行](places-02.csv) |
| 75–111 | YD-HT-01-D04 | YD-JC-03-D02 | [2,559 行](places-03.csv) |
| 112–148 | YD-JC-03-D03 | YD-JH-05-D03 | [2,394 行](places-04.csv) |
| 149–185 | YD-JH-05-D04 | YD-SY-03-D01 | [2,089 行](places-05.csv) |
| 186–222 | YD-SY-03-D02 | YD-XL-XLC-NW | [2,710 行](places-06.csv) |
| 223–259 | YD-XL-XLC-SQ | YD-YJ-02-D05 | [2,131 行](places-07.csv) |
| 260–296 | YD-YJ-03-D01 | YD-YL-05-D04 | [1,884 行](places-08.csv) |

## 三个 30 日周期

[开局储蓄](wallets.json) · [90 日日账](history.csv) · [第一个月](month-30.json) · [第二个月](month-60.json) · [第三个月](month-90.json)

| 模拟日 | 按人加权的家庭等价收入基尼 | S80/S20 | 当期中位数 | 全月家庭收入为零的人 |
| --- | ---: | ---: | ---: | ---: |
| 1–30 | 0.246157 | 4.086426 | 387.78 | 0 |
| 31–60 | 0.226045 | 3.890944 | 434 | 0 |
| 61–90 | 0.222543 | 3.841590 | 442 | 0 |

沿用旧计价和每 30 个模拟日一个月的规则。开局储蓄由 C38 收入分档推算，后续收入来自实发工资、返还、养老金和补助，扣除缴费。分区合并收入组后计算全国分布。未成年人的年龄细分仅有估计。第三个月的基尼低于开局参照 0.249，S80/S20 高于参照 3.63。不能据此宣称长期分布已经符合波兰水平。按波兰日常购买力重估的 XL5 情景单独验收。

## 第 90 日与累计餐食

- 1,783,757 人轮休，95 人代班，3,666,157 人求职。10,716,340 人出勤，21,432,680 段通勤，领薪 17,877,249 班。公交乘客 8,820 人。每个聚居点均有在职、通勤和消费，1 个聚居点没有零售餐包采购人。
- 4,444,467 人采购餐包，7,134,331 人买菜，259,365 人前往餐馆（含陪同），23,206 名配送员送达 58,807 单。工作餐 9,790,358 份、学校餐 5,144,151 份、社区餐 1,303,759 份、自炊 17,118,420 份、堂食 202,989 份、外卖 77,177 份。餐包、厨房配料、家庭余粮和实际进食分列。
- 第 90 日全国所有人至少一份，仍缺 710,741 份。模型将未成年人一天目标设为一份，其他人两份。90 日累计 391 人次全天零份，分布在 16 天，单日最多 49 人，无连续 7 天零份。累计未满足 44,271,004 份，按现有结账规则全部归为预算不足。此处人次可重复，无法推断现实饥饿或营养摄入。
- 街面查询曾在有食堂午餐又堂食的家庭抛出错误。闭日账以家庭为单位记餐，第二份的轮转顺序未必对应付费者。展示时以已付款的午餐和餐桌席位为准，只允许同户成年人之间调换第二份的归属。未成年人、是否吃过、总份数、余额和闭日摘要均不变。三个月末逐点回放已复验。

## 复算

在 `development/society/offline-district-cycle` 下使用 Node.js 24。第一条仅用仓库内的聚合证据。其余命令在独立新目录写入隔离模型，每个时期结束后关库再复制，保留旧月末。最后两步为只读复核。

```sh
export CITY_NATIONAL=1
node --test --test-isolation=none national-{coverage,period-audit,household-audit,evening,dining,history}.test.mjs
dir=$(mktemp -d)
node national-run.mjs "$dir/first.db" 1 30 > "$dir/first.jsonl"
cp "$dir/first.db" "$dir/second.db"
node national-run.mjs "$dir/second.db" 31 60 > "$dir/second.jsonl"
cp "$dir/second.db" "$dir/third.db"
node national-run.mjs "$dir/third.db" 61 90 > "$dir/third.jsonl"
node national-history.mjs 90 "$dir"/{first,second,third}.jsonl | cmp national-coverage/history.csv -
node national-period-audit.mjs "$dir/third.db" 90 "$dir"/{first,second,third}.jsonl
node national-coverage.mjs "$dir/third.db" 90 national-coverage --check
```

日结时逐户和逐单位比较前一日余额及饥饿次序。闭日后重读只能独立复算当日回执和汇总，无法复原每个已进食者此前的连续日数。日报与区表通过 `headsSha256` 交叉核对。汇总文件不能取代原始存档。

## 同一首月在隔离 Workerd 上的复验

[首月逐日摘要及重放结果](workerd.json) 来自 868ecf43 的独立构建，临时 Miniflare 4.20260730.0、R2 与内存测试服务。执行时间 2415.62 秒，1 项通过、0 跳过。原生命令在仓库根执行。以下变量分别指向上述同版本的第一月日表、月末核账输出、本地构建目录和 Miniflare 模块入口。不得接正式存储。

```sh
CITY_NATIONAL=1 NATIONAL_LIFE_HOST=1 NATIONAL_LIFE_DAYS=30 \
  NATIONAL_LIFE_REFERENCE="$dir/first.jsonl" NATIONAL_PERIOD_PROOF="$dir/period30.json" \
  NATIONAL_LIFE_BUILD="$build" MINIFLARE_PACKAGE="$miniflare" \
  node --test --test-isolation=none development/society/world63-national-life-workerd.test.mjs
```

每天验收 296 区、37 组，重发闭日请求并复读全国汇总。30 次均返回相同闭日摘要。每日汇总逐项对照 SQLite，首月重新读取与重复关账得到同一份月表。共 25,000,000 人、13,227,834 户。期间家庭收入 7,251,878,902 旧币，零收入家庭覆盖人数为 0。等价收入中位数 387.78，基尼系数 0.24615727，S80/S20 为 4.08642573。未作 PLN 重估。家庭收入不等同于劳动者税前工资。

仅第 29 日有 24 人全天零份。其余 29 天每人均至少一份。这不能证明每个人都吃足两份。未达目标的份数及原因见 [90 日日表](history.csv)。以上复验覆盖第一月，第二月和第三月当前仅有 SQLite 全量对账。未绑定生产存储，也未在正式玩家上结算。
