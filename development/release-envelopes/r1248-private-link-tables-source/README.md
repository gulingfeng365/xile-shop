# R1248 正式区域公交私有表接入前置（仅源码，不发布）
当前地图 pin `xl-map-02-05f56dbbb7a3b6f9ac5af2f9` / `306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27`、24单位/米。R1248 实际 source runtime SHA `bfe1c8b48906de58c6fb66ba8af9b4d4e0bc6a7b6fe08406b57113b202609562`、modern entry SHA `a01a5b32c30aea9a2509a3acb1c1b7eeb10bc47be8cadc7a9717aff0c585c5a8`。当前链接所有者 `Rb` 默认 `Ib=null`；rural pin 缺失；现役 entry 没有 linkTables；gM→MY→Gw 未承接独立审核表。Gw 已有 cw/sw、Rb/cl、wi nearby/inspect/resolve、Aw 持久化 tableDigest 和旧在途校验，绝不另造公交所有者、站牌、车辆、车票或权限。官方 QA6 已在南书旧坊·西门西行选19路到西园西行，原 native 可见选线但 formal nearby 返回公交0站，根因是 formal table 默认未启。不能据此推断19路 formal siteId、真正可乘、票价或班次。

原 #1651 [bus-pin.mjs](https://github.com/gulingfeng365/xile-shop/blob/9c6c2217750f0dbd2ecf666a394e3f9157e74d86/development/map-versioning/rebuild/links/bus-pin.mjs) 存在同图 detached 354,466B candidate manifest c1db7e10a77d0612adad4ac4a3976c83d8579fd7692036043580dd8bcfae676f，但显式 default null；该摘要不构成审定，不写入新工具默认值。原 travel-release.json 的真实发布范围是 metro directory, rail, tram and air visits。未找到原独立审定包；当前三个R2桶不是原地图 Assets binding，不能拿R2临时对象充当真实运营文件；原私有表无浏览器直取入口。

## 最小输入与静态构建
1. 原运营/资产持有人提供同当前 signed map、独立审定的 `links-bus-pin.json`（原 raw bytes 与独立审核SHA）、原运营发布审定报告 bytes 与独立 SHA，和被 manifest 引用的全部原包文件（`links/bus-map/manifest.json`, c-XX.json, r-XXXX.json；乡村另用原 survey.json 对应的 rural table）。用原 #1651 `table-assets.mjs PACKAGE APPROVAL APPROVAL_SHA` 得实际物理文件全集、总字节与 objectDigest；不执行原离线 game/Workerd 或建新地图。已知候选 manifest 并非实际资产证据，全部引用对象数量、总字节、19路的合法精确站ID现在未知。若原包缺失，不为匹配旧摘要重新造站表，不使用旧地图 fallback。
2. 同一实际原包的每个原对象由 `table-assets` 逐字 SHA 验证；原独立 operator review 还必须核实其线路、原道路和对应 original current dispatcher（不能只凭旧版本地图 pin），及容量、票务、实际候车点。原 table-assets module SHA `2a50e92e5c769e71f337fadbf61c7a39945e7b34dd0f525cd0f6dffd8657e07f`、function SHA `206149fbfe7a3053a36124a511a10411a2f2d987329c54d686eab2edf041926b`，从独立 #1651 exact ref 取经核对的原函数；此分支不复制原 validator。原 verifier module 及其相对依赖应由发布持有人核对原 checkout。
3. 独立原发布者准备本工具的 source handoff（**非授权文件**，其原始字节与可信 SHA 独立提供），格式：
   - format: world63-private-link-source-handoff-v1；pin: 完整 actualMapPin。
   - active 和 prior 均为数组；每项只含 family（busTablePin 或 ruralTablePin）、approvalSha、inventoryObjectDigest、operatorReviewSha。prior 是各原合法在途持有的保留表，禁止丢失对应旧资产；同类型只有一个 active pin。若现有正式在途仍持有任何旧表，必须把对应原审定表和全部文件保留为 prior；原发布者负责从正式回执核实集合完整，工具不读取任何角色数据，不凭空宣称无在途。每项真实文件入口分别传 `{approvalBytes,operatorReviewBytes,read(key)}`。review 是从独立审核记录生成的交接索引，工具只校验 bytes/对照，不具备判断审核者授权的能力。
   - target: 来源审定中真实唯一的 city、siteId、from、to、service、routeName、point(原world coords)、routeObjectDigest；针对本故障必须核对“南书旧坊·西门西行→西园西行”原19路的准确同段。没有实际值不传，本轮没有伪造。工具在已哈希 city index 中找唯一 siteId/name/point、在同 manifest 哈希的原 group gzip 对照站名ID、原坐标、真实相邻调用方向与 service/routeName。该检查只证明静态内容匹配，不证明当前实车、位置或售票。
   - 使用 `composeR1248PrivateLinkTables({runtime,entry,reviewBytes,trustedReviewSha,packages,inventoryVerifier:tableAssets})`。无 review 时两原模块逐字返回、不启用；部分/缺失输入报错不产出。不支持任意页面或玩家指定配置。真实资产审核齐全才给精确候选与 SHA，**仍需专项正式资源、发布者互斥及官网完整验收**。
4. 实际部署资源只能由持有人将原 bytes 按原 inventory 的 objects[].source→key 安放至现有私有 XL_MAP_296_ASSETS 的 bundle.prefix + `links/bus-map/v-<manifest SHA>/`（或 rural 对应目录）。逐对象比对 bytes，digest 和同 source pin。原 signed map bundle/digest、原 resource allowlist、旧入口、原授权、时钟、钱包、角色存档均不变；通过 existing owner private read 路径，禁止 public fetch。entry 只加一个独立 host-only linkTables 配置；MY 只对 Gw (link owner) 传，Jx航空完全不变。实际原 owner 仍做正式可达、步行候车、上车、付费、班车、座位、原到站和落地校验。原 runtime `Ib=null` 不改。

## 本次静态证据与回退
`previewR1248PrivateLinkHost(runtime)` 仅提供四处可逆原坐标 diff，用于静态复审，不修改实际 entry：
```json
{
  "originalRuntime": "bfe1c8b48906de58c6fb66ba8af9b4d4e0bc6a7b6fe08406b57113b202609562",
  "originalEntry": "a01a5b32c30aea9a2509a3acb1c1b7eeb10bc47be8cadc7a9717aff0c585c5a8",
  "disabledByteExact": true,
  "incompleteRejected": true,
  "previewRuntime": "1ac27e23e6b44bfb9e2c6faba62623e771bcff5d7c4622b8f0d1554e8aa859d8",
  "previewBytes": 2212717,
  "syntax": 0,
  "exactInverse": true,
  "edits": [
    {
      "start": 2050654,
      "end": 2050721,
      "beforeSha256": "6627643fb9e7a147370c44ef323a1e4578aa83a9a83a3c6cbfe4458a8d634e15",
      "afterSha256": "7d9bdfa62ad11ca6fea02e3417abdeef4f5d1dc1439317707062cc946b079aaa"
    },
    {
      "start": 2057521,
      "end": 2057582,
      "beforeSha256": "2ad8f70ea11c49ad3abc99cd16b8b6a75cab6b3dbdf76ec2f9db858bfe691028",
      "afterSha256": "76d3170de2a2610035c382ce14956eba1bc036de9a4e661262d4783c915c3f29"
    },
    {
      "start": 2148450,
      "end": 2148592,
      "beforeSha256": "75ec857213538ece425126d079bc43309f86b4ea2645055414a635c691c0b291",
      "afterSha256": "0a007ea2db732c2e5c3cc221a2a32b5c04690661eee983652935eae238f121c7"
    },
    {
      "start": 2149837,
      "end": 2149892,
      "beforeSha256": "53f091cab756461c35b7cc9bdb3df35ece2cff4ac17be2d8dd7ff599bc0de979",
      "afterSha256": "7df5a0aaa373d1f84911d11433250ea32ecef31b0a232fee666f3cf8786e1a2c"
    }
  ]
}
```
默认两原模块完整字节一致，部分数据拒绝；完整 runtime preview 的 Node static syntax exit0，原 source exact inverse。未以任何虚构数据模拟运行、未构建缺失 manifest、未验证19路、未创建任何正式记录、未部署。
回退不得直接拔除仍载有在途 receipt 的表。新表停止新候车，再在原 cw() priorBusTables 保存同 digest 原对象和旧在途合法履约；必须确认所有相关旅程结束后方可回到无表状态（需要 root 独立审核，不用删除玩家存档、交易或旧资产）。官网真验收且仅用授权实际测试角色：核对同 signed map、正式 nearby 返回该真实站、inspect唯一line、核验既有 fare、实际走到同地点、wait、原车到站开门、board、随车、到站下车、落地及刷新；失败保持原状态并交回原 owner，不可只凭静态文本通过。
