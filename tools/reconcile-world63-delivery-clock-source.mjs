// Source-only restoration of #579 already-active readout. Never modifies
// a production bundle, route, binding, clock, settlement or data.
import {createHash} from 'node:crypto';
export const deliveryClockSourceBase='1244941bd8146afba4bfbde6c80bc30d13392605';
export const deliveryClockSourcePins=Object.freeze({
  "enterprise": "e137b01a338bf3eaa931b16dca655c4b1b9b8bb8df5a1e05504e2f50763a84e0",
  "society": "742ddc1347bee599f9b44b5adabcbbe8c33b3e284ca044a9880fce473b694d8d",
  "city": "1b2850d57d4b0c15923d7a03d1da94cce97bcf4d11efb836009f3fb66840429c",
  "html": "df34adef95e32df1ffe9223201cb7000c3654d8f374de9a14925ef6b5eb5a369"
});
const enterpriseEdits=Object.freeze([
  [
    "\n\nexport function shopDoorNotice",
    "\nimport {readPublicClock} from './city2d-world-calendar.js';\n\nexport function shopDoorNotice"
  ],
  [
    "export function shopCounter({id,kind,society,button,title,body,actions,modal}){",
    "// Public-clock time is distinct from the ledger's processed instant. The\n// display never creates stock or triggers a transaction; a due but unposted\n// delivery stays explicitly pending. Only extrapolate a fresh accepted anchor.\nexport function deliveryRemainingText(delivery,state,at=performance.now()){\n if(!Number.isSafeInteger(delivery?.due)||delivery.due<0)return '到货时间尚未核实';\n const clock=readPublicClock(state?.clock);\n if(!clock||state?.accepted!==true||!Number.isFinite(state.receivedAt)||!Number.isFinite(at)||at<state.receivedAt)\n  return '世界时钟待同步，无法核对到货时间';\n const rawLeft=delivery.due-clock.worldMs;\n if(rawLeft<=0)return '已到期，待服务器结算';\n if(at-state.receivedAt>30000||state.hidden===true)return '世界时钟待同步，无法核对到货时间';\n if(clock.paused)return '世界已暂停 · 剩余 '+Math.ceil(rawLeft/1000)+' 游戏秒';\n const remaining=rawLeft-(at-state.receivedAt)*clock.rate;\n if(remaining<=0)return '按最新校时预计已到期，待服务器结算';\n return '预计剩余 '+Math.ceil(remaining/(1000*clock.rate))+' 秒（现实时间）';\n}\n\nexport function shopCounter({id,kind,society,button,title,body,actions,modal}){"
  ],
  [
    " let staffingExpanded=false;\n function show(data,notice=''){\n  if(!data)return;",
    " let staffingExpanded=false,deliveryTimer=null;\n const marker=Symbol('delivery-time');\n function show(data,notice=''){\n  clearInterval(deliveryTimer);deliveryTimer=null;\n  if(!data)return;\n  let delivery=null;"
  ],
  [
    "if(d)text.push(d.source+' → '+d.carrier+' · '+d.km+' km · 约 '+Math.max(0,Math.ceil((d.due-data.now)/50000))+' 秒后到货');",
    "if(d){delivery=d;text.push(marker)}"
  ],
  [
    "  add('刷新账目');body.textContent=text.filter(Boolean).join('\\n')",
    "  add('刷新账目');\n  const lines=text.filter(Boolean);\n  if(!delivery){body.textContent=lines.join('\\n');return}\n  const i=lines.indexOf(marker),node=body.ownerDocument.createTextNode('');\n  body.replaceChildren(body.ownerDocument.createTextNode(lines.slice(0,i).join('\\n')+'\\n'),node,\n   body.ownerDocument.createTextNode(i===lines.length-1?'':'\\n'+lines.slice(i+1).join('\\n')));\n  const sameDelivery=d=>d&&d.due===delivery.due&&d.source===delivery.source&&d.carrier===delivery.carrier&&d.km===delivery.km;\n  const update=()=>{\n   if(!modal.open||!node.isConnected){clearInterval(deliveryTimer);deliveryTimer=null;return}\n   const latest=society.tradeSnapshot()?.enterprises?.[id];\n   const prefix=delivery.source+' → '+delivery.carrier+' · '+delivery.km+' km · ';\n   if(latest&&(!latest.mine||!sameDelivery(latest.delivery))){node.textContent=prefix+'服务器账目已更新，请刷新账目';return}\n   let state=null;\n   // Old loaded map adapters cannot establish a fresh clock anchor.\n   if(typeof society.enterpriseDeliveryClock==='function')state=society.enterpriseDeliveryClock();\n   node.textContent=prefix+deliveryRemainingText(delivery,state);\n  };\n  update();if(node.isConnected&&modal.open)deliveryTimer=setInterval(update,500)"
  ]
].map(Object.freeze));
const societyEdits=Object.freeze([
  [
    "let trafficFocusEpoch=0,sceneWakeEpoch=0,sceneWakePending=false,sceneAsleep=false;",
    "let trafficFocusEpoch=0,sceneWakeEpoch=0,sceneWakePending=false,sceneAsleep=false,enterpriseClockAccepted=false;"
  ],
  [
    "const armSceneWake=()=>{sceneWakeEpoch++;sceneWakePending=true;sceneAsleep=true};",
    "const armSceneWake=()=>{sceneWakeEpoch++;sceneWakePending=true;sceneAsleep=true;enterpriseClockAccepted=false};"
  ],
  [
    "   effortClock=world63OwnerPlay||world63ReadOnly?strideClockAnchor(data,effortClockAccepted):null;",
    "   enterpriseClockAccepted=effortClockAccepted;\n   effortClock=world63OwnerPlay||world63ReadOnly?strideClockAnchor(data,effortClockAccepted):null;"
  ],
  [
    "tradeSnapshot:()=>data,officialFarm:",
    "tradeSnapshot:()=>data,enterpriseDeliveryClock:()=>({clock:data?.trafficClock,receivedAt:last,accepted:world63OwnerPlay&&enterpriseClockAccepted&&!!data&&!sceneWakePending&&!sceneAsleep&&!document.hidden,hidden:document.hidden}),officialFarm:"
  ]
].map(Object.freeze));
const sha=s=>createHash('sha256').update(s,'utf8').digest('hex');
function replaceOnce(source,oldValue,newValue){
 if(typeof source!=='string'||source.split(oldValue).length!==2)throw Error('missing/ambiguous delivery-clock source anchor');
 return source.replace(oldValue,()=>newValue);
}
const apply=(source,edits)=>edits.reduce((s,[oldValue,newValue])=>replaceOnce(s,oldValue,newValue),source);
const reverse=(source,edits)=>[...edits].reverse().reduce((s,[oldValue,newValue])=>replaceOnce(s,newValue,oldValue),source);
export function restoreDeliveryClockSources({enterprise,society,city,html}={},expected=deliveryClockSourcePins){
 const inputs={enterprise,society,city,html};
 if(!expected||Object.keys(inputs).some(k=>typeof inputs[k]!=='string'||!expected[k]||sha(inputs[k])!==expected[k]))
  throw Error('delivery-clock source baseline mismatch');
 if(!city.includes("enterpriseDeliveryClock:()=>typeof society.enterpriseDeliveryClock==='function'?society.enterpriseDeliveryClock():null")||
    !city.includes('delivery-clock-v1')||!html.includes('delivery-clock-v1'))
  throw Error('already-existing delivery-clock map or cache composition missing');
 const e=apply(enterprise,enterpriseEdits),s=apply(society,societyEdits);
 if(reverse(e,enterpriseEdits)!==enterprise||reverse(s,societyEdits)!==society)throw Error('source inverse mismatch');
 // Only two approved files can change; all newer shop/food/UI behavior
 // outside the unique anchors, plus the existing map adapter, is preserved.
 return {enterprise:e,society:s,city,html,manifest:{source:expected,output:{enterprise:sha(e),society:sha(s),city:sha(city),html:sha(html)},changed:['site/city2d-enterprise.js','site/city2d-society.js'],reverse:true}};
}
