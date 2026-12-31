// G10 one-line UI-only correction; no production operation or shared source write.
// The publisher applies the same exact splice to the live Society asset and
// its existing cache chain, after verifying the full current module hash.
const CONTEXT_BEFORE = "   if(world63OwnerPlay&&wet&&['wading','stalled','rescue-requested'].includes(wet.stage)){\n"+
 "    el(intro,'p',wet.stage==='rescue-requested'?(wet.depotRecoveredAt!=null?'车辆已实际回库，待维修':wet.shoreRecoveredAt!=null?'车辆已实际拖出水，待拖运回库及维修':wet.dispatch?.stage==='pulling'?'清障车正在实际牵引':wet.dispatch?.stage==='arrived'?'清障车已到干岸，等待实际回收':wet.dispatch?.stage==='enroute'?'清障车实际行驶途中':wet.dispatch?.stage==='claimed'?'救援单已认领，待清障车出发':'待实际救援 · 车辆仍停在原水域'):'车辆涉水 · 已停驶，保留真实耐久损失');\n";
const OLD_LINE = "    el(intro,'p',wet.shoreRecoveredAt!=null?'车辆当前停在实际干岸位置，车况未自动恢复。':'请安全下车并步行或游泳回到入水点干岸。已登记申请不会自动移动车辆。');\n";
const NEW_LINE = "    el(intro,'p',wet.stage==='rescue-requested'&&wet.depotRecoveredAt!=null?'车辆当前停在实际车库接收车位，车况未自动恢复。':wet.shoreRecoveredAt!=null?'车辆当前停在实际干岸位置，车况未自动恢复。':'请安全下车并步行或游泳回到入水点干岸。已登记申请不会自动移动车辆。');\n";
const CONTEXT_AFTER = "    if(wet.stage!=='rescue-requested')button(intro,'申请车辆水域救援',async()=>{\n";
export function composeRescueDepotLabel(source, {reverse=false}={}) {
 if(typeof source!=='string') throw new TypeError('Expected exact Society JavaScript source');
 const from=reverse?NEW_LINE:OLD_LINE,to=reverse?OLD_LINE:NEW_LINE;
 const anchor=CONTEXT_BEFORE+from+CONTEXT_AFTER;
 const opposite=CONTEXT_BEFORE+to+CONTEXT_AFTER;
 const start=source.indexOf(anchor);
 if(start<0||source.indexOf(anchor,start+anchor.length)!==-1||source.includes(opposite))
  throw new Error('Expected exactly one current rescue label anchor; refuse ambiguous or stale asset');
 const at=start+CONTEXT_BEFORE.length;
 return source.slice(0,at)+to+source.slice(at+from.length);
}
