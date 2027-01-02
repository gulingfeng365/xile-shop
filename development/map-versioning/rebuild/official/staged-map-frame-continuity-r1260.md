# R1260 双签图 view 的原位暂存修复（源码预备）
#29 / #32 / #2582，避免 `stageMapChange` 旧非铁路分支按新门点或同名室中心移动已到达的角色。该 native function 在现役 packed module 中实际存在；在所读 packed module 内未发现 `.stageMapChange(` 调用，因此不是已证现役官网运行故障，也不以此发布或验收。
 
- 原 `pose-host.mjs` stageMapChange 拥有已验证旧/新 view。原已接受 indoor position 只有旧/新完整 lot（含永久 ID、district、spec、rect/parcel、real doorway/threshold 等）完全一致、双方原授权 floor visit 可在完全同一点成立并且整个可见物理 plan 与授权 unit set 一致时，才沿原 point/door/level 保留。不得按房号找新中心、走廊入口、电梯或候选建筑门点替换。若不一致，cancel候选地图，已有原记录恢复，并不改、删、跳跃或要求重新定位。原合法权限撤销仍由普通 original read 路径处理，不在切图时伪造撤权。
- 原已接受 exact public doorstep 仅核对原/新相同门点，不能把旧 footprint 位置瞬移到新门；普通附近街点不改变，已有 admin-source-location 保持；其他原 guard/clock/transport/owner/cancel/revoke 与正常 move/save/read/recover 逐字未变。新的未初始化角色默认入口仍是原规则。
- 原 #2547 真实 signed manifest SHA306a19c7… 296行 vs 候选原摘要全部匹配，却仅3区整个 raw相同、293区不同，按 district digest 不能当全国 indoor 完整证。静态真源在 YD-XL-06-D01 三个原恢复 public lot（district-5-0/-3/-4）逐一原完整16字段 sameRecord=true，说明逐 lot 真双源可验证；这不是私人位置、授权或正式验收。
- 当前 cold parent→child `journeyRevision` 并不持有真正旧 view；`wrapNational.readAsset` 只授权当前 prefix。不得另加未验证旧图资源读口或用新 floor 默认入口、同数值证明旧 frame。未来仅在真实原持有人提供已签 parent source、旧/新 renderer closure 精确兼容、原室内身份/权限和实体 room/door/point、原同一位置 CAS 时才可接入；#2582 gate 当前阻断未证新图启用。此改动不触冷迁移、不挂旧图、不改变正式位置或资产。
 
## 本轮证据
真实 R1260 packed 原 module SHA bfe1c8b48906de58c6fb66ba8af9b4d4e0bc6a7b6fe08406b57113b202609562 (2,212,509 B)，三处唯一 anchor 仅静态替换后 SHA 467ac4bd4dbfc0317871037b09aee7a8d5cf5a5577de62337e31aad23625d8bf (2,212,094 B)，完整逆回原 bytes 成功。见 companion JSON exact replacement pairs。实际检查仅源码语法、旧测试契约源码语法、静态 seam 7/7（精确 fractional point 原样、访问失效、plan改变、unit grants改变、移门、改spec、换ID），未运行 isolated game、未执行历史模拟测试、未检查整个 packed candidate 的 Node parse。现役官方运行、部署、真实新图写入、完整图上线和所有原持有人均未验收。保留旧历史回归测试源码但更正其错误旧期望（允许切图传送到新门/中心），不以该历史隔离测试作为发布依据。
