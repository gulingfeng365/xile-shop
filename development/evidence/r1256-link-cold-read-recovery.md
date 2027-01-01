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

## V2 independent review correction: owner scope, real ground and no local freeze
Original R1256 session inTransit(r) equates pose and held, which made cold held/no-pose a transit scene and disabled local movement; travel() also early rejects fault and calls flush() before reading. V2 explicitly keeps a reviewed original street foot visible during this unknown state, permits its existing local movement queue/journal, but blocks any move write/flush or new transport action until the true original combined owner state is resolved. It does not turn a known true trip into free movement. Existing link/air/metro poses remain genuine travel. Actual existing `exchange('pose',null,false,AbortSignal)` is same-origin default GET (no method/body, unlike explicit POST requests), If-Match actual pin, no-store, no travel/flush/restore; 8s abort and bounded retry, no synthetic action. Verify actual original ordinaryLocalLife hash, scope and pin via verifiedMovementRead, exact current saved object/sequence/point/motion time, current street/position and draft length/guide before/after, same original current link sequence/clock/pose and no competing air/metro/parking. UI's original context.counter.identity() must equal session.scope throughout; current actual city2d identity implementation uses live authenticated society.visualReturnScope(), rejects hidden/rejected sessions. A delayed read crossing any local movement or scene/role change is discarded; next read uses unchanged original owner. If no active transport, release only the link mirror, preserve local tail for ordinary real position save; never restore to old foot. If a true same-owner trip appears, preserve existing speculative walking journal, do not submit its tail as an official walk during that actual transit; maintain actual journey until original destination/receipt confirms landing. Same actual live trip actions/clock/fare/receipt unchanged; no replay of unknown write. Existing genuine link landing fault receives automatic original read-only recoverLinkLandingFault; no bypass of its original landing receipt or direction. A mismatched genuine other-page position without exact owner proof remains pending, not fabricated or overridden.
Leaf V2 adds exact local UI scope/life/pin/scene/position/seq/page read fences, refuses stale reads/identity and null old mirror, no manual sync button. Existing genuine link/rail timing and action controls preserved. Game removes old fallback manual transport verification button only for link; original air path unaffected. Actual ground renderer uses localMovementAllowed for the cold pending case, and normal owner auto writes remain blocked during unknown/active link. No formal transaction/pin/price/permission/seat changed.
V2 source-only static transforms were applied to the exact live raw leaf/session/game/city, rebuilt both imports and both normal/retry city pins, and inversely restored every original. No Node runtime syntax or actual official play performed here.
```json
{
  "entry": "fd8e048b973702a152567c25374820149d8633d8de3c0f1b531085d2331d3e6e",
  "leaf": [
    "84ede4e62698bbfaa4a833f498774c1b0575a666cc79734ded0d202f33668c14",
    "f36ade91f9a11c182dbde8108ab488979c28e0566dd862f54496b068c5881590"
  ],
  "session": [
    "9df10f4395876a542e360294efaae80c864ff2c42b563269c779a875ba1dc737",
    "e1680cecf4af6983429fcccc25258cb43a94e1ae86d795265e888335df309fa8"
  ],
  "game": [
    "f33cf235d21f5572195e16fce6269100c8128757b0cd1871c1105176de60f171",
    "7150c60706523a12518eecd3e199bcc31a0c2f6cb75e22940c29b95b3c2c9530"
  ],
  "city": [
    "9cd7539bb9b8b5754c5561206917f92c861d7f12cfa6aa051d0f98afed16e42d",
    "51df4c8b747b830c08e2de4dea9d3dc4ccf96208149392822cedf6a0d4b5097a"
  ],
  "cityPins": 2,
  "cityInverse": true,
  "edits": [
    17,
    15,
    4
  ]
}
``
Separate actual official QA6 report from root: nearest metro shortcut walk from Renxin Hospital to 喜乐银杏机场城市候机厅, refresh position persists but old hospital bookmark remains and actual auto navigation stops. That is a distinct source issue (nearest-station shortcut must persist true chosen door intent) not evidence of purchased/boarded unknown transit recovery; no change in this candidate. Formal acceptance must separately verify this entrance behavior and the actual cold/ambiguous link owner case. Rail special scope remains expired; no live travel or test action by this agent.
