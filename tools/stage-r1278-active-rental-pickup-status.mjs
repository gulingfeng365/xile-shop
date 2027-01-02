// R1278 actual mounted society source; exact leaf unchanged from R1269.
// Independent active lease status, optional previously reviewed prepayment labels.
import {createHash} from 'node:crypto';
const hash=s=>createHash('sha256').update(s).digest('hex');
export const originalSHA='8be5677395b29613f89832b6ca3a87b372b7454ce6a0a20c934042ff2a8be390',originalBytes=423677;
export const variants=Object.freeze({active:{sha:'f2f42da3d7e3def9dfe281a0d0dc4824ce0901bb074c9101da3596055ec43af0',bytes:427603},joint:{sha:'a1ea50290f970d65568c69a50841a4a779ae7ebe14f2dbcf63631993988bef37',bytes:427807}});
export const activeSpans=[
  [
    "export function recentMarketQuoteRead(at,now){return Number.isFinite(at)&&Number.isFinite(now)&&at>=0&&now>=at&&now-at<=30000}\n",
    "export function recentMarketQuoteRead(at,now){return Number.isFinite(at)&&Number.isFinite(now)&&at>=0&&now>=at&&now-at<=30000}\n// Only an admitted ordinary own-overview GET can describe the saved\n// rental parking field. A missing field or stale read is not a known empty bay.\nexport function activeRentalPickupNotice(snapshot,title,previous,context={}){\n if(context.owner!==true||context.readOnly===true||snapshot?.me?.caravan!==title||!title||\n    !Number.isSafeInteger(title.rentedUntil)||title.rentedUntil<=0||\n    !Number.isSafeInteger(title.purchased)||title.purchased<0||title.purchased>=title.rentedUntil||typeof title.plate!=='string'||!title.plate||\n    !Number.isSafeInteger(title.model)||!Number.isSafeInteger(title.city)||title.waterIncident?.recoveryDeparturePending===true||\n    ['wading','stalled','rescue-requested'].includes(title.waterIncident?.stage)||\n    title.vehicleParking!=null)return null;\n // A confirmed expired rental keeps the original return-only display path.\n if(Number.isSafeInteger(context.worldMs)&&context.worldMs>=title.rentedUntil)return null;\n const pending='正式提车位置待同步，当前未核实正式车位；公共货运入口不保证可以立即提车。';\n const current=context.ready===true&&typeof context.scope==='string'&&/^[a-f0-9]{64}$/.test(context.scope)&&\n  snapshot.preview===false&&snapshot.readOnly===true&&snapshot.visualReturnScope===context.scope&&\n  typeof snapshot.me.cid==='string'&&!!snapshot.me.cid&&snapshot.me.cid===context.cid&&Number.isSafeInteger(context.generation)&&context.generation>0&&\n  Number.isSafeInteger(snapshot.worldVersion)&&snapshot.worldVersion>0&&Number.isSafeInteger(context.worldMs)&&context.worldMs>=title.purchased&&\n  Number.isSafeInteger(context.scene)&&context.scene>=0&&Number.isSafeInteger(context.traffic)&&context.traffic>=0&&\n  Number.isSafeInteger(context.city)&&context.city>=0&&typeof context.crew==='string'&&!!context.crew&&\n  previous?.snapshot===snapshot&&previous.scope===context.scope&&previous.cid===context.cid&&\n  previous.generation===context.generation&&previous.scene===context.scene&&previous.traffic===context.traffic&&\n  previous.city===context.city&&previous.crew===context.crew&&recentMarketQuoteRead(previous.at,context.now);\n if(!current)return pending;\n return Object.hasOwn(title,'vehicleParking')&&title.vehicleParking===null\n  ?'最近一次已核实本人租约：正式停车位置记录为空，尚未核实正式提车位；公共货运入口不保证可以立即提车。'\n  :'最近一次已核实本人租约未提供正式停车位置；当前提车位置待核实，公共货运入口不保证可以立即提车。';\n}\n"
  ],
  [
    "let marketComparisonTick=null;",
    "let marketComparisonTick=null,rentalPickupStatusTick=null;"
  ],
  [
    "updateIndustryControls=null;marketComparisonTick=null;",
    "updateIndustryControls=null;marketComparisonTick=null;rentalPickupStatusTick=null;"
  ],
  [
    "   if(rental)el(intro,'p',rentalTimeText(car.rentedUntil,data,{\n    official:world63OwnerPlay||world63ReadOnly,offline:navigator.onLine===false\n   }));\n   else if(car.invoice)el(intro,'p',(car.paid?'二手车 · 过户总价 ':'自有车 · 购入总价 ')+yuan(car.paid??car.invoice.total)+' · '+(insurance?'保险到期':'保险剩余 '+Math.ceil((car.insuredUntil-data.now)/86400000)+' 天'));",
    "   if(rental)el(intro,'p',rentalTimeText(car.rentedUntil,data,{\n    official:world63OwnerPlay||world63ReadOnly,offline:navigator.onLine===false\n   }));\n   else if(car.invoice)el(intro,'p',(car.paid?'二手车 · 过户总价 ':'自有车 · 购入总价 ')+yuan(car.paid??car.invoice.total)+' · '+(insurance?'保险到期':'保险剩余 '+Math.ceil((car.insuredUntil-data.now)/86400000)+' 天'));\n   if(world63OwnerPlay&&!world63ReadOnly&&rental&&car.vehicleParking==null){\n    const rentalStatus=el(intro,'p','');rentalStatus.setAttribute('role','status');\n    // Pure presentation on the existing tab9 read/tick cadence. No retry,\n    // navigation, position assignment or transaction can originate here.\n    rentalPickupStatusTick=()=>{try{\n     if(!dialog.open||tab!==9||!rentalStatus.isConnected||data?.me?.caravan!==car){rentalStatus.hidden=true;return}\n     const text=activeRentalPickupNotice(data,car,lastVerifiedOverview,{\n      owner:world63OwnerPlay,readOnly:world63ReadOnly,scope:visualReturnScope,cid:data?.me?.cid,generation:roleGeneration(data),\n      scene:sceneWakeEpoch,traffic:trafficFocusEpoch,city,crew:overviewCrew(),now:performance.now(),worldMs:readPublicClock(data.trafficClock)?.worldMs,\n      ready:mapScopeReadState==='confirmed'&&!sessionRejected&&!overviewRecovery&&!overviewAuthRejected&&!busy&&!pending&&!commandQueue.length&&\n       !visualReturnPending&&!sceneWakePending&&!sceneAsleep&&!document.hidden&&navigator.onLine!==false});\n     rentalStatus.hidden=!text;if(rentalStatus.textContent!==(text??''))rentalStatus.textContent=text??'';\n    }catch{rentalStatus.hidden=true}};\n    rentalPickupStatusTick();\n   }"
  ],
  [
    "refreshPresentation:()=>marketComparisonTick?.()",
    "refreshPresentation:()=>{marketComparisonTick?.();rentalPickupStatusTick?.()}"
  ],
  [
    "  updateIndustryControls?.();\n  try{\n   for(const update of receiptReads)update();",
    "  updateIndustryControls?.();rentalPickupStatusTick?.();\n  try{\n   for(const update of receiptReads)update();"
  ],
  [
    "   clinicFlight=null;clinic?.release?.(clinic.accepted===true);\n   updateIndustryControls?.();",
    "   clinicFlight=null;clinic?.release?.(clinic.accepted===true);\n   updateIndustryControls?.();rentalPickupStatusTick?.();"
  ]
];
export const priorPrepaymentSpans=[
  [
    "使用现有原耽银行、原汽车业务报价和原登记车位。不会自动开户、扣款或召唤汽车。",
    "使用现有原耽银行和原汽车业务报价；本页未核实正式提车位或车辆位置。不会自动开户、扣款或召唤汽车。"
  ],
  [
    "日租仅取得使用权；全款购车走原本人车辆登记。交车、实际到场、提车和停车仍由原服务端核验。家庭成员共享、驾照和自动购车是另行验证的权限。",
    "日租仅取得使用权；全款购车走原本人车辆登记。支付成功不代表已有可提车的正式车位，交车、实际到场、提车和停车仍由原服务端核验。家庭成员共享、驾照和自动购车是另行验证的权限。"
  ],
  [
    "'车主仍为'+address(city,8).name+'，日租只取得使用权。'",
    "'车主仍为'+address(city,8).name+'，日租只取得使用权。本页未核实正式提车位或车辆实际位置；即使到达货运站公共入口，也不保证立即可提车。'"
  ]
];
function apply(s,spans){for(const [a,b] of spans){if(s.split(a).length!==2)throw Error('ambiguous exact source anchor');s=s.replace(a,b)}return s}
function inverse(s,spans){return apply(s,[...spans].reverse().map(([a,b])=>[b,a]))}
export function stageActiveRentalPickupStatus(raw,variant='active'){
 if(typeof raw!=='string'||Buffer.byteLength(raw)!==originalBytes||hash(raw)!==originalSHA||!Object.hasOwn(variants,variant))throw Error('wrong R1278 exact society parent');
 const active=apply(raw,activeSpans),selected=variant==='active'?active:apply(active,priorPrepaymentSpans);
 if(inverse(active,activeSpans)!==raw||variant==='joint'&&(apply(apply(raw,priorPrepaymentSpans),activeSpans)!==selected||
    inverse(inverse(selected,priorPrepaymentSpans),activeSpans)!==raw||inverse(inverse(selected,activeSpans),priorPrepaymentSpans)!==raw)||
    hash(selected)!==variants[variant].sha||Buffer.byteLength(selected)!==variants[variant].bytes)throw Error('candidate pin or exact inverse');
 return selected
}
