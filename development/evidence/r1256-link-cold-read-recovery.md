# 現役原交通冷启动未知状态自动只读恢复 (#29 / #1477)
当前正式 modern entry `fd8e048b973702a152567c25374820149d8633d8de3c0f1b531085d2331d3e6e` 下原 link-game `84ede4e62698bbfaa4a833f498774c1b0575a666cc79734ded0d202f33668c14`，原正常地铁、铁路线原 owner/state/票务保持不变。#1477旧R859全包不复用，#1726已合并的原 native rail/Metro2 arrival receipt逻辑仍在现役（原独立旧测试不作本轮验收）。正式 rail binding timetable-v1，专号scope结构完整但已过期；未读取账号标识，未发车、购票、结算或部署。
## 确认源码缺口
现役 leaf 的 received() 在冷启动/丢请求应答时 linkRecoveryPending 或 held无有效pose，会设置 held=true且 page='hold'，此时 journey=null；step() 早退，resume() 也只在journey存在时读取。于是冷启动未知旅程无法自行取得原owner GET，唯一途径是手动“重新同步”按钮，与用户要求自动位置恢复冲突。此为现役静态确认的控制流缺陷，未冒称官网实际复现。
## 候选修复
- 冷启动/未知原在途状态 held&&没有本地journey时，既有单busy、可见帧自动 send(null) 原read-only sync，每次至少650ms，失败1~30s有界退避；隐藏不轮询，回来立即原GET。只有真实已核原owner reply可恢复。空网络回执不可从旧本地镜像确认成功。无新owner、状态或坐标，不用旧图，不重复上车/下车/结算/扣款/POST。
- 去掉手动位置/交通同步按钮，替换为自动核对状态；普通候车、确认同班、票务、合法原到站确认、下车、出站、ack仍按原操作；已存在行程时原计时及read-only恢复不变。真实在途/未核归属仍由原owner保护，不凭本地假位置解锁。
- Exact source composer 仅11个leaf anchors；game更新唯一leaf import cache suffix，city2d正常+retry两条 game suffix，全部可逆。原map、worker、session和其余资产无需改动。
```json
{
  "entry": "fd8e048b973702a152567c25374820149d8633d8de3c0f1b531085d2331d3e6e",
  "leaf": [
    "84ede4e62698bbfaa4a833f498774c1b0575a666cc79734ded0d202f33668c14",
    "c37c1fa159a494f2120ef4ee539213e08ff9aabeb9afe556fba33b320180da6f"
  ],
  "game": [
    "f33cf235d21f5572195e16fce6269100c8128757b0cd1871c1105176de60f171",
    "5558ff09a5e8f6d726eeb68dcd75003c5b65e8220924e59e3eed4f9918b5135a"
  ],
  "city": [
    "9cd7539bb9b8b5754c5561206917f92c861d7f12cfa6aa051d0f98afed16e42d",
    "6bc9940cb93a6a0265e065bc91acad97fef75520e41f7ab30aee94fe2c60053b"
  ],
  "inverse": true,
  "gamePin": true,
  "cityPin": true,
  "syntax": "EvalError: Code generation from strings disallowed for this context",
  "edits": 11
}
```
以上由正式 Worker content/v2 只读解包原资产，静态纯字符串转换及逆转、SHA核对。宿主禁止动态代码生成，未运行Node语法检查，未运行游戏。部署前集成者需在实际当前source再次核对/重算cache链与正式候选包；不可拿此当官网验收。
## 最短官方验收（原有合法权限）
1. 使用现有地铁授权正式专号：真实签图入口进站、同线路/同班真实上车，记下脱敏班次/原收据/位置/序；刷新后原ride同班、进度自然推进、不新扣费。到站开门实际下车、步行出口、刷新确认为原目标街面而非旧起点。
2. 普铁/高铁同流程，从真实当前签图已核候车入口开始；铁路专号旧 scope 已过期，须获得当前准确目标的实际授权，不扩资格/价格或伪造排班。
3. 对确实存在的官方冷启动/未知读状态检查：可见页面自动GET，无“重新同步”键，无重复写；真实已有旅行恢复原收据，真实无旅行保持原街面；切页回来同样自动读，失联期间不冒称已到站。保留原 owner 及历史证据，记录实际首次失败步骤。
