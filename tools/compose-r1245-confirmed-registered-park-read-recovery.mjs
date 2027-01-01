import { createHash } from 'node:crypto';
// Static source composer only. No game launch, no upload, no owner writes.
const PIN = Object.freeze({
 city:'ea4f54dd6b11afc9d87e6b861889d80e07e24849e17c1135bed5536cf17ebbd4',
 session:'f60586aac77d11054d4b0c5f4ba3155f037297dcc412953df913427db1691eda'
});
const sha=s=>createHash('sha256').update(s).digest('hex');
const must=(x,m)=>{if(!x)throw Error(m)};
function unique(s,a,b){
 const i=s.indexOf(a);
 must(i>=0&&s.indexOf(a,i+a.length)===-1,'nonunique replacement: '+a.slice(0,100));
 return s.slice(0,i)+b+s.slice(i+a.length);
}
const cityEdits=[
 ["if(registeredParkAwaitingCurrent()){tell('车辆已停车或等待原停车回执，请先核对合法下车侧门。');return}","if(registeredParkAwaitingCurrent()){tell(registeredParkReceiptNotice());return}"],
 ["if(!on&&car&&confirmed&&!revoked&&!verifiedExit&&registeredParkAwaitingCurrent()){tell('车辆已停车，请核对原下车侧门。');return}","if(!on&&car&&confirmed&&!revoked&&!verifiedExit&&registeredParkAwaitingCurrent()){tell(registeredParkReceiptNotice());return}"],
 ["if(!current()||fresh?.visualReturnScope!==scope)throw Error('先核对原停车回执，暂不能下车');","if(!current()||fresh?.visualReturnScope!==scope)throw Error('原停车回执尚未确认，未重复提交停车');"],
 ["else throw Error('原停车结果尚未确认，请刷新记录核对，不重复提交。');","else throw Error(registeredParkReceiptNotice());"],
 ["if(!await rebuilt.session.confirmRegisteredPark(p)||!current())throw Error('地图下车位置尚未确认，车辆已停车，请重新核对');","if(!await rebuilt.session.confirmRegisteredPark(p)||!current())throw Error(registeredParkReceiptNotice());"],
 [" if(!title||!scope||registeredParkingReady!==key||registeredParkingPending)return;\n if(throttle>8)", " if(!title||!scope||registeredParkingReady!==key||registeredParkingPending||registeredParkAwaitingCurrent()&&registeredParkAwaiting.autoBusy)return;\n if(throttle>8)"],
 ["  if(registeredParkAwaitingCurrent()||registeredDepartureAwaitingCurrent()||car&&registeredParkingPending){throttle=0;return}",
  "  if(registeredParkAwaitingCurrent()){pumpRegisteredParkReceiptRead();throttle=0;return}\n  if(registeredDepartureAwaitingCurrent()||car&&registeredParkingPending){throttle=0;return}"],
 [" if(throttle>8){tell('请先实际刹车停稳，再办理正式停车。');return}",
  " if(Math.abs(throttle)>8){tell('请先实际刹车停稳，再办理正式停车。');return}"],
 ["   if(reviewed)registeredParkAwaiting={key,scope};",
  "   if(reviewed)registeredParkAwaiting=makeRegisteredParkReceiptHold(key,scope,title);"],
 ["function parkingArrivalOffered(){",`// A committed original park may lose its map-handoff reply. Never replay
// the parking command or its ambiguous handoff. Read their exact receipts
// in the original life/scope at the actually stopped car; leave the
// original ordinary exit action remains distinct from location-sync,\n// for unresolved or nonmatching authoritative data.
function registeredParkReceiptNotice(){
 return registeredParkAwaiting?.autoClaim?'原停车手续尚未完成，自动读取实际下车回执，不重复提交。':'原停车回执的同一身份资料未核实，保留当前位置，不重复提交。';
}
function makeRegisteredParkReceiptHold(key,scope,title){
 const session=rebuilt?.session,me=society.tradeSnapshot()?.me,q=me?.caravan?.vehicleParking;
 const valid=session?.scope===scope&&session.scene()==='street'&&typeof me?.cid==='string'&&!!me.cid&&
   Number.isSafeInteger(me.generation)&&me.generation>0&&q?.status==='driving'&&
   Number.isSafeInteger(q.revision)&&q.revision>0&&q.revision<Number.MAX_SAFE_INTEGER&&
   [x,y,bodyYaw].every(Number.isFinite)&&registeredTitle()?.key===key&&
   me.caravan?.plate===title.plate&&me.caravan?.purchased===title.purchased;
 return {key,scope,autoClaim:valid?Object.freeze({session,cid:me.cid,generation:me.generation,
  revision:q.revision+1,plate:title.plate,purchased:title.purchased,
  x:Math.round(x),y:Math.round(y),angle:Math.round((bodyYaw%(2*Math.PI))*100)/100}):null,
  autoAfter:0,autoDelay:1200};
}
function currentRegisteredParkReceiptHold(hold){
 const claim=hold?.autoClaim,me=society?.tradeSnapshot()?.me,t=parkingTitle();
 return !!(claim&&hold===registeredParkAwaiting&&registeredParkAwaitingCurrent()&&
  !document.hidden&&globalThis.navigator?.onLine!==false&&!society.sessionRejected()&&reviewedMapIdentityReady()&&
  mapEntryPainted&&rebuilt?.session===claim.session&&claim.session.scene()==='street'&&
  registeredParkingReady===hold.key&&registeredTitle()?.key===hold.key&&
  me?.cid===claim.cid&&me.generation===claim.generation&&t?.plate===claim.plate&&t?.purchased===claim.purchased&&
  !registeredExternalRelease&&!waterCommandPending&&!highwayStartHeld()&&
  Math.round(x)===claim.x&&Math.round(y)===claim.y&&
  Math.round((bodyYaw%(2*Math.PI))*100)/100===claim.angle);
}
function originalCommittedParkReceipt(value,hold){
 const claim=hold.autoClaim,me=value?.me,t=me?.caravan,q=t?.vehicleParking,p=q?.pose,d=q?.footHead;
 if(!claim||value?.visualReturnScope!==hold.scope||me?.cid!==claim.cid||me.generation!==claim.generation||
  t?.plate!==claim.plate||t?.purchased!==claim.purchased||q?.revision!==claim.revision||
  !['parked','stopped'].includes(q?.status)||!p||![p.x,p.y,p.angle].every(Number.isFinite)||
  Math.hypot(p.x-claim.x,p.y-claim.y)>2||
  Math.abs(Math.atan2(Math.sin(p.angle-claim.angle),Math.cos(p.angle-claim.angle)))>1e-9||
  d?.seq!==0||!Array.isArray(d.position)||d.position.length!==2||!d.position.every(Number.isSafeInteger))return null;
 return {status:q.status,x:p.x,y:p.y,angle:p.angle,door:[...d.position]};
}
function sameOriginalParkReceipt(a,b){
 return !!(a&&b&&a.status===b.status&&a.x===b.x&&a.y===b.y&&a.angle===b.angle&&
  a.door[0]===b.door[0]&&a.door[1]===b.door[1]);
}
function pumpRegisteredParkReceiptRead(){
 const hold=registeredParkAwaiting;
 if(registeredParkingPending||hold?.autoBusy||!currentRegisteredParkReceiptHold(hold)||performance.now()<hold.autoAfter)return;
 hold.autoAfter=performance.now()+hold.autoDelay;
 hold.autoDelay=Math.min(30000,hold.autoDelay*2);
 hold.autoBusy=true;
 void (async()=>{
  try{
   const q=originalCommittedParkReceipt(await society.refreshResidents(),hold);
   if(!q||!currentRegisteredParkReceiptHold(hold))return;
   // Only a confirmed map handoff can finish this recovery. A still-pending
   // marker must not result in a second POST from this read-only path.
   const session=hold.autoClaim.session;
   if(!await session.confirmRegisteredPark(q.door,null,true,()=>currentRegisteredParkReceiptHold(hold)&&sameOriginalParkReceipt(q,originalCommittedParkReceipt(society.tradeSnapshot(),hold)))||!currentRegisteredParkReceiptHold(hold)||
     !sameOriginalParkReceipt(q,originalCommittedParkReceipt(society.tradeSnapshot(),hold)))return;
   x=q.x;y=q.y;heading=bodyYaw=q.angle;
   setCar(false,0,false,true,{x:q.door[0],y:q.door[1]});
   if(car)return;
   registeredParkingReady=null;registeredParkAwaiting=null;
   tell('原停车和下车回执已经自动核实，已从实际侧门下车。');
  }catch{}finally{
   hold.autoBusy=false;
   if(registeredParkAwaiting===hold)hold.autoAfter=performance.now()+hold.autoDelay;
  }
 })();
}
function parkingArrivalOffered(){`]
];
const sessionEdits=[
 ["          fault='原停车后的角色位置已改变，请重新连接核对当前位置。';return false","          if(!readOnly)fault='原停车后的角色位置已改变，请重新连接核对当前位置。';return false"],
 ["        await restore(before);confirmedLocalPark={seq:p.seq,point:[...p.point]};return true;","        if(readOnly){\n          if(!stillReadOnly()||savedLocationNotice(before,p)?.unresolved||await restore(before,stillReadOnly)===false||!readCurrent())return false;\n        }else await restore(before);\n        confirmedLocalPark={seq:p.seq,point:[...p.point]};return true;"],
 ["  async function confirmRegisteredPark(expected=null,first=null){\n    if(locked||fault||riding()||metro.pose()||metro.pending()||saved.scene!=='street')return false;\n    locked=true;\n    try{\n      if(!await flush())return false;",
  "  async function confirmRegisteredPark(expected=null,first=null,readOnly=false,readCurrent=()=>true){\n    if(locked||fault||riding()||metro.pose()||metro.pending()||saved.scene!=='street')return false;\n    if(readOnly&&(first!==null||!point(expected)||sending||steps.length||typeof readCurrent!=='function'||!readCurrent()))return false;\n    const originalSaved=saved,stillReadOnly=()=>!readOnly||saved===originalSaved&&readCurrent();\n    locked=true;\n    try{\n      if(!readOnly&&!await flush())return false;"],
 ["      const before=first??await exchange('pose'),p=bind(before),seq=p.seq;",
  "      const before=first??(readOnly?await automaticPositionRead():await exchange('pose')),p=bind(before),seq=p.seq;\n      if(!stillReadOnly())return false;"],
 ["      if(seq!==saved.seq||!same(p.point,saved.point))return false;\n      // Keep only this original, tiny acknowledgement alive on navigation.",
  "      if(readOnly||seq!==saved.seq||!same(p.point,saved.point))return false;\n      // Keep only this original, tiny acknowledgement alive on navigation."]
];
export function composeR1245RegisteredParkConfirmedRead({city,session}){
 must(sha(city)===PIN.city&&sha(session)===PIN.session,'not exact R1245 owner sources');
 const transformed=(s,edits)=>edits.reduce((v,[a,b])=>unique(v,a,b),s);
 const rollback=(s,edits)=>[...edits].reverse().reduce((v,[a,b])=>unique(v,b,a),s);
 const nextCity=transformed(city,cityEdits),nextSession=transformed(session,sessionEdits);
 must(rollback(nextCity,cityEdits)===city&&rollback(nextSession,sessionEdits)===session,'inverse mismatch');
 return {city:nextCity,session:nextSession,original:PIN,candidate:{city:sha(nextCity),session:sha(nextSession)},
  exactInverse:true,rollback:({city,session})=>({city:rollback(city,cityEdits),session:rollback(session,sessionEdits)})};
}
