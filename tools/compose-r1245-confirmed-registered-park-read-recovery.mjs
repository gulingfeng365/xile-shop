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
 ["function setCar(on,direction=0,revoked=false,confirmed=false,verifiedExit=null,nativeSampled=false){","function setCar(on,direction=0,revoked=false,confirmed=false,verifiedExit=null,nativeSampled=false,originalParkCommit=null){"],
 ["  stillPickup=boardingFoot&&drivingRegistered?.startsWith?.('combat:')?","  // The original verified parked receipt can be committed only after all\n  // existing setCar refusal branches above. No mounted pose has changed.\n  let verifiedParkCommit=null,verifiedParkCache=null;\n  if(originalParkCommit!==null){\n   const {hold,receipt}=originalParkCommit;\n   if(on||!car||revoked||!confirmed||!verifiedExit||!normalExit||wet||arrival||stillExit||\n      !currentRegisteredParkReceiptHold(hold)||\n      !sameOriginalParkReceipt(receipt,originalCommittedParkReceipt(society.tradeSnapshot(),hold))||\n      normalExit.x!==receipt.door[0]||normalExit.y!==receipt.door[1]||\n      verifiedExit.x!==receipt.door[0]||verifiedExit.y!==receipt.door[1])return false;\n   verifiedParkCommit=receipt;\n  }\n  stillPickup=boardingFoot&&drivingRegistered?.startsWith?.('combat:')?"],
 ["  if(!on&&car&&inTunnel(world.at(x,y),x,y,heading)){","  if(!on&&car&&!verifiedParkCommit&&inTunnel(world.at(x,y),x,y,heading)){"],
 ["    const spot={x,y,heading};\n    if(registeredParked?.key===drivingRegistered){\n     registeredParked.spot=spot;\n     if(registeredParked.scope)parkedLocations.put(registeredParked.scope,drivingRegistered,spot);\n    }","    const spot=verifiedParkCommit?{x:verifiedParkCommit.x,y:verifiedParkCommit.y,heading:verifiedParkCommit.angle}:{x,y,heading};\n    if(registeredParked?.key===drivingRegistered){\n     if(verifiedParkCommit)verifiedParkCache={record:registeredParked,key:drivingRegistered,scope:registeredParked.scope,spot};\n     else{\n      registeredParked.spot=spot;\n      if(registeredParked.scope)parkedLocations.put(registeredParked.scope,drivingRegistered,spot);\n     }\n    }"],
 ["    else if(normalExit){x=normalExit.x;y=normalExit.y}","    else if(normalExit){x=normalExit.x;y=normalExit.y;if(verifiedParkCommit)heading=verifiedParkCommit.angle}"],
 ["  if(!on){registeredParkingReady=null;registeredPickupPermit=null;registeredParkAwaiting=null;registeredDepartureAwaiting=null;void online?.refresh?.()}","  if(verifiedParkCommit){\n   // Only the actual released vehicle and exact owner door may settle the\n   // local display/cache and held receipt. A rejected setCar never reaches\n   // this branch and cannot move the mounted position.\n   if(car||drivingRegistered!==null||x!==verifiedParkCommit.door[0]||y!==verifiedParkCommit.door[1])return false;\n   if(verifiedParkCache&&registeredParked===verifiedParkCache.record){\n    registeredParked.spot=verifiedParkCache.spot;\n    if(verifiedParkCache.scope)parkedLocations.put(verifiedParkCache.scope,verifiedParkCache.key,verifiedParkCache.spot);\n   }\n  }\n  if(!on){registeredParkingReady=null;registeredPickupPermit=null;registeredParkAwaiting=null;registeredDepartureAwaiting=null;void online?.refresh?.()}"],
 ["  }else if(parkingTitle())void beginRegisteredParkingMotion();\n}\nfunction jumpHeight(t){","  }else if(parkingTitle())void beginRegisteredParkingMotion();\n  if(verifiedParkCommit)return true;\n}\nfunction jumpHeight(t){"],
 ["async function saveRegisteredParking(){\n const title=parkingTitle(),scope=society?.visualReturnScope(),key=drivingRegistered;\n if(!title||!scope||registeredParkingReady!==key||registeredParkingPending)return;\n if(throttle>8){tell('请先实际刹车停稳，再办理正式停车。');return}\n registeredParkingPending=true;throttle=0;clearInput();\n stop();setWaypoint(null);if(autoTrip)cancelAutoTrip();\n const current=()=>scope===society?.visualReturnScope()&&key===drivingRegistered&&car;\n const reviewed=rebuilt?.session.scope===scope;\n try{\n  let saved=null;\n  const awaiting=registeredParkAwaiting?.key===key&&registeredParkAwaiting.scope===scope;\n  if(reviewed&&awaiting){\n   const fresh=await society.refreshResidents();\n   if(!current()||fresh?.visualReturnScope!==scope)throw Error('先核对原停车回执，暂不能下车');\n   const t=fresh?.me?.caravan;\n   if(t?.plate!==title.plate||t?.purchased!==title.purchased)throw Error('车辆权属已经变化');\n   if(['parked','stopped'].includes(t.vehicleParking?.status))saved=t.vehicleParking;\n   else throw Error('原停车结果尚未确认，请刷新记录核对，不重复提交。');\n  }\n  if(!saved){\n   if(!await online.refresh()||!current())throw Error('正在核对车辆实际位置，请稍后重试');\n   await new Promise(r=>setTimeout(r,300));\n   if(!await online.refresh()||!current())throw Error('停车位置尚未停稳核验');\n   if(reviewed)registeredParkAwaiting={key,scope};\n   const result=await society.compete({type:'vehicleParking',op:'park',plate:title.plate,purchased:title.purchased,scope});\n   saved=result?.me?.caravan?.vehicleParking;\n   if(!['parked','stopped'].includes(saved?.status)||!saved.pose||!current()){\n    // A confirmed normal rejection may use the original action again after\n    // correcting the bay; an ambiguous reply must never repeat the park.\n    if(reviewed&&result?.error&&!result.error.includes('操作结果未确认')&&\n       /车位|未停稳|核验/.test(result.error))registeredParkAwaiting=null;\n    throw Error(result?.error||'实际停车位尚未核验，请驶入标线车位或正式提车场');\n   }\n  }\n  if(!saved?.pose||Math.hypot(x-saved.pose.x,y-saved.pose.y)>2)throw Error('停车回执与当前车身位置不一致');\n  const nativeDoor=saved.footHead?.position;\n  let exit=Array.isArray(nativeDoor)&&nativeDoor.length===2&&nativeDoor.every(Number.isSafeInteger)?{x:nativeDoor[0],y:nativeDoor[1]}:null;\n  if(reviewed){\n   const p=nativeDoor;\n   if(!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite))throw Error('原所有者尚未确认合法下车侧门');\n   if(!await rebuilt.session.confirmRegisteredPark(p)||!current())throw Error('地图下车位置尚未确认，车辆已停车，请重新核对');\n   exit={x:p[0],y:p[1]};\n  }\n  x=saved.pose.x;y=saved.pose.y;heading=bodyYaw=saved.pose.angle;\n  setCar(false,0,false,true,exit);\n  if(car)throw Error('车辆已停车，但下车尚未确认');\n  registeredParkingReady=null;registeredParkAwaiting=null;\n  tell(saved.status==='stopped'?'已在实际侧门下车，车辆临停在原处。此处不是正式车位。':'已保存实际停车位置，刷新后仍从原车位提车。');\n }catch(e){if(car&&key===drivingRegistered)tell(e.message||'停车确认失败，请驶入合法车位后重试。')}\n finally{registeredParkingPending=false}\n}\n","async function saveRegisteredParking(){\n const title=parkingTitle(),scope=society?.visualReturnScope(),key=drivingRegistered;\n if(!title||!scope||registeredParkingReady!==key||registeredParkingPending)return;\n // Repeated normal exit clicks on this original park cannot issue another\n // map handoff; the existing user-requested exit remains pending and its\n // frame-driven continuation is the sole first-attempt owner.\n if(registeredParkAwaitingCurrent()){pumpRegisteredParkReceiptRead(false);tell(registeredParkReceiptNotice());return}\n if(Math.abs(throttle)>8){tell('请先实际刹车停稳，再办理正式停车。');return}\n registeredParkingPending=true;throttle=0;clearInput();\n stop();setWaypoint(null);if(autoTrip)cancelAutoTrip();\n const current=()=>scope===society?.visualReturnScope()&&key===drivingRegistered&&car;\n const reviewed=rebuilt?.session.scope===scope;\n try{\n  if(!await online.refresh()||!current())throw Error('正在核对车辆实际位置，请稍后重试');\n  await new Promise(r=>setTimeout(r,300));\n  if(!await online.refresh()||!current())throw Error('停车位置尚未停稳核验');\n  let hold=null;\n  if(reviewed){\n   hold=makeRegisteredParkReceiptHold(key,scope,title);\n   if(!hold.autoClaim)throw Error('原停车身份未核实，未提交停车；保留实际位置。');\n   registeredParkAwaiting=hold;\n  }\n  const result=await society.compete({type:'vehicleParking',op:'park',plate:title.plate,purchased:title.purchased,scope});\n  const saved=result?.me?.caravan?.vehicleParking;\n  if(!['parked','stopped'].includes(saved?.status)||!saved.pose||!current()){\n   // The same original normal definitive rejection rules are unchanged.\n   if(reviewed&&registeredParkAwaiting===hold&&result?.error&&!result.error.includes('操作结果未确认')&&\n     /车位|未停稳|核验/.test(result.error))registeredParkAwaiting=null;\n   throw Error(result?.error||'实际停车位尚未核验，请驶入标线车位或正式提车场');\n  }\n  if(!saved?.pose||Math.hypot(x-saved.pose.x,y-saved.pose.y)>2)throw Error('停车回执与当前车身位置不一致');\n  const nativeDoor=saved.footHead?.position;\n  const exit=Array.isArray(nativeDoor)&&nativeDoor.length===2&&nativeDoor.every(Number.isSafeInteger)?{x:nativeDoor[0],y:nativeDoor[1]}:null;\n  if(reviewed){\n   const q=originalCommittedParkReceipt(society.tradeSnapshot(),hold);\n   if(!q||!exit||q.status!==saved.status||q.x!==saved.pose.x||q.y!==saved.pose.y||\n    q.angle!==saved.pose.angle||q.door[0]!==exit.x||q.door[1]!==exit.y||\n    !await finishRegisteredParkReceipt(hold,q,true))throw Error(registeredParkReceiptNotice());\n   return;\n  }\n  x=saved.pose.x;y=saved.pose.y;heading=bodyYaw=saved.pose.angle;\n  setCar(false,0,false,true,exit);\n  if(car)throw Error('车辆已停车，但下车尚未确认');\n  registeredParkingReady=null;registeredParkAwaiting=null;\n  tell(saved.status==='stopped'?'已在实际侧门下车，车辆临停在原处。此处不是正式车位。':'已保存实际停车位置，刷新后仍从原车位提车。');\n }catch(e){if(car&&key===drivingRegistered)tell(e.message||'停车确认失败，请驶入合法车位后重试。')}\n finally{registeredParkingPending=false}\n}\n"],
 ["if(registeredParkAwaitingCurrent()){tell('车辆已停车或等待原停车回执，请先核对合法下车侧门。');return}","if(registeredParkAwaitingCurrent()){tell(registeredParkReceiptNotice());return}"],
 ["if(!on&&car&&confirmed&&!revoked&&!verifiedExit&&registeredParkAwaitingCurrent()){tell('车辆已停车，请核对原下车侧门。');return}","if(!on&&car&&confirmed&&!revoked&&!verifiedExit&&registeredParkAwaitingCurrent()){tell(registeredParkReceiptNotice());return}"],
 ["  if(registeredParkAwaitingCurrent()||registeredDepartureAwaitingCurrent()||car&&registeredParkingPending){throttle=0;return}",
  "  if(registeredParkAwaitingCurrent()){pumpRegisteredParkReceiptRead();throttle=0;return}\n  if(registeredDepartureAwaitingCurrent()||car&&registeredParkingPending){throttle=0;return}"],
 ["function parkingArrivalOffered(){",`// A committed original park may lose its map-handoff reply. Never replay
// the parking command or its ambiguous handoff. Read their exact receipts
// in the original life/scope at the actually stopped car. The ordinary
// exit action remains distinct from position-sync and cannot repost.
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
  handoffAttempted:false,autoAfter:0,autoDelay:1200};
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
  d?.seq!==0||!Array.isArray(d.position)||d.position.length!==2||!d.position.every(Number.isSafeInteger)||
  Object.keys(d).length!==2||!Object.hasOwn(d,'position')||!Object.hasOwn(d,'seq'))return null;
 // R1245 actor overview intentionally projects ONLY foot position/seq;
 // the original private park/map owner alone validates full receipt id,
 // parking revision, title, server epoch and topology. An expanded schema
 // requires a separately reviewed contract, not an inferred grant.
 return {status:q.status,x:p.x,y:p.y,angle:p.angle,door:[...d.position]};
}
function sameOriginalParkReceipt(a,b){
 return !!(a&&b&&a.status===b.status&&a.x===b.x&&a.y===b.y&&a.angle===b.angle&&
  a.door[0]===b.door[0]&&a.door[1]===b.door[1]);
}
// Exactly the genuine original exit intent may claim the existing owner's
// first handoff dispatch. A failed/ambiguous acknowledgement can never
// clear this phase or create another POST in this hold.
async function finishRegisteredParkReceipt(hold,q,allowInitialHandoff){
 const sameCurrent=()=>currentRegisteredParkReceiptHold(hold)&&
  sameOriginalParkReceipt(q,originalCommittedParkReceipt(society.tradeSnapshot(),hold));
 if(!sameCurrent())return false;
 const claimDispatch=()=>{
  if(allowInitialHandoff!==true||hold.handoffAttempted!==false||!sameCurrent())return false;
  hold.handoffAttempted=true;return true;
 };
 const first=allowInitialHandoff===true&&hold.handoffAttempted===false;
 const session=hold.autoClaim.session;
 if(!await session.confirmRegisteredPark(q.door,null,!first,sameCurrent,first?claimDispatch:null)||!sameCurrent())return false;
 // setCar owns the actual physical transition. Never adjust the mounted
 // pose or clear the receipt hold before its final authorized gate.
 const mounted={x,y,heading,bodyYaw,key:drivingRegistered,model:garage.selected,paint:garage.paint};
 const restoreMounted=()=>{
  // A late synchronous UI error may occur after accepted setCar began.
  // Restore only this still-mounted original role, never a new role or
  // a character who really stepped out of the vehicle at the owner door.
  const me=society.tradeSnapshot()?.me,claim=hold.autoClaim;
  if(car&&registeredParkAwaiting===hold&&rebuilt?.session===claim.session&&
   society.visualReturnScope()===hold.scope&&me?.cid===claim.cid&&me.generation===claim.generation&&
   (drivingRegistered===mounted.key||drivingRegistered===null)){
    x=mounted.x;y=mounted.y;heading=mounted.heading;bodyYaw=mounted.bodyYaw;
    drivingRegistered=mounted.key;garage.selected=mounted.model;garage.paint=mounted.paint;
  }
 };
 let accepted;
 try{accepted=setCar(false,0,false,true,{x:q.door[0],y:q.door[1]},false,{hold,receipt:q})}
 catch{restoreMounted();return false}
 if(accepted!==true||car||drivingRegistered!==null||x!==q.door[0]||y!==q.door[1]){restoreMounted();return false}
 tell('原停车和下车回执已经自动核实，已从实际侧门下车。');return true;
}
function pumpRegisteredParkReceiptRead(allowInitialHandoff=true){
 const hold=registeredParkAwaiting;
 if(registeredParkingPending||hold?.autoBusy||!currentRegisteredParkReceiptHold(hold)||performance.now()<hold.autoAfter)return;
 hold.autoAfter=performance.now()+hold.autoDelay;
 hold.autoDelay=Math.min(30000,hold.autoDelay*2);
 hold.autoBusy=true;
 void (async()=>{
  try{
   const q=originalCommittedParkReceipt(await society.refreshResidents(),hold);
   if(!q||!currentRegisteredParkReceiptHold(hold))return;
   await finishRegisteredParkReceipt(hold,q,allowInitialHandoff);
  }catch{}finally{
   hold.autoBusy=false;
   if(registeredParkAwaiting===hold)hold.autoAfter=performance.now()+hold.autoDelay;
  }
 })();
}
function parkingArrivalOffered(){`]
];
const sessionEdits=[
 ["  async function confirmRegisteredPark(expected=null,first=null){\n    if(locked||fault||riding()||metro.pose()||metro.pending()||saved.scene!=='street')return false;\n    locked=true;\n    try{\n      if(!await flush())return false;\n      const bind=r=>{\n        if(!r?.ok||!r.journey?.ok||r.journey.pose||inTransit(r.air)||inTransit(r.link))\n          throw Error('parking owner unavailable');\n        const p=verifiedMovementRead(r);\n        if(p.scene!=='street'||p.seq<saved.seq)throw Error('parking owner changed');\n        return p;\n      };\n      const before=first??await exchange('pose'),p=bind(before),seq=p.seq;\n      if(before.parkArrivalPending!==true){\n        // The original parking handoff advances the old ground once.\n        // Finding its endpoint again after other walking is not that same\n        // receipt. Only a handoff already confirmed by this local session\n        // may be read again at the exact unchanged same sequence.\n        const exact=expected&&same(p.point,expected),repeat=confirmedLocalPark&&\n          p.seq===saved.seq&&p.seq===confirmedLocalPark.seq&&same(p.point,confirmedLocalPark.point)&&same(p.point,saved.point);\n        if(p.seq>saved.seq&&(p.seq!==saved.seq+1||!exact)){\n          fault='原停车后的角色位置已改变，请重新连接核对当前位置。';return false\n        }\n        if(!exact||p.seq!==saved.seq+1&&!repeat)return false;\n        await restore(before);confirmedLocalPark={seq:p.seq,point:[...p.point]};return true;\n      }\n      if(seq!==saved.seq||!same(p.point,saved.point))return false;\n      // Keep only this original, tiny acknowledgement alive on navigation.\n      // A slow response must not monopolize the read-only recovery loop.\n      let reply=null,timer;\n      try{\n        if(first&&!nativeHeadCurrent())return false;\n        const post=exchange('pose',{action:'handoff',pin,seq,points:[]},!!first);\n        reply=first?await Promise.race([\n          post,\n          new Promise(resolve=>{timer=setTimeout(()=>resolve(null),8000)})\n        ]):await post;\n      }\n      catch(e){\n        if(e?.status===401||e?.status===403)throw e;\n        // A lost write response is indeterminate; never resend the POST.\n      }finally{clearTimeout(timer)}\n      if(reply?.scope!=null&&reply.scope!==scope)throw Error('parking owner changed');\n      let confirmed=null;\n      if(reply?.ok===true||reply?.pose){\n        // The actual POST replies with ground, not the full journey view.\n        // Bind its exact observed foot before a separate read-only GET.\n        const observed=verified(reply);\n        if(observed.scene!=='street'||observed.seq<seq||observed.seq>seq+1||\n           observed.seq===seq&&!same(observed.point,p.point)||\n           reply.ok===true&&observed.seq!==seq+1)return false;\n        // The owner can pause after the first GET. Only its explicit\n        // unchanged negative reply can permit one new check on this page.\n        // Never infer a refusal from storage, a timeout or an old GET.\n        if(first&&reply.ok===false&&reply.reason==='arrival-unconfirmed'&&\n           observed.seq===seq&&Number.isSafeInteger(observed.motionMs)&&\n           observed.motionMs===p.motionMs&&p.motionMs===saved.motionMs&&\n           retriedHandoff!==saved)refusedHandoff=saved;\n        if(observed.seq===seq+1){\n          if(expected&&!same(observed.point,expected))return false;\n          confirmed=observed;\n        }\n      }\n      // A stale HTTP 200 rejection can mean another page already consumed\n      // the same original parking arrival. Read once and adopt only the\n      // currently confirmed ground, never an assumed new parking receipt.\n      const snapshot=first?await automaticPositionRead():await exchange('pose'),next=bind(snapshot);\n      if(snapshot.parkArrivalPending===true||next.seq!==seq+1||\n          expected&&!same(next.point,expected)||confirmed&&!same(next.point,confirmed.point))return false;\n      await restore(snapshot);confirmedLocalPark={seq:next.seq,point:[...next.point]};return true;\n    }finally{locked=false}\n  }\n","  async function confirmRegisteredPark(expected=null,first=null,readOnly=false,readCurrent=()=>true,claimDispatch=null){\n    if(locked||fault||riding()||metro.pose()||metro.pending()||saved.scene!=='street')return false;\n    // Native arrival's existing first-snapshot path is independent. A\n    // registered parking call with no snapshot must be guarded even when\n    // reading an already-confirmed handoff; it cannot dispatch unguarded.\n    const guarded=readOnly===true||typeof claimDispatch==='function';\n    if(first===null&&!guarded)return false;\n    if(guarded&&(first!==null||!point(expected)||sending||steps.length||typeof readCurrent!=='function'||!readCurrent()))return false;\n    const originalSaved=saved,stillCurrent=()=>!guarded||saved===originalSaved&&readCurrent();\n    locked=true;\n    try{\n      if(!guarded&&!await flush())return false;\n      const bind=r=>{\n        if(!r?.ok||!r.journey?.ok||r.journey.pose||inTransit(r.air)||inTransit(r.link))\n          throw Error('parking owner unavailable');\n        const p=verifiedMovementRead(r);\n        if(p.scene!=='street'||p.seq<saved.seq)throw Error('parking owner changed');\n        return p;\n      };\n      const before=first??(guarded?await automaticPositionRead():await exchange('pose')),p=bind(before),seq=p.seq;\n      if(!stillCurrent())return false;\n      if(before.parkArrivalPending!==true){\n        // The original parking handoff advances the old ground once.\n        // Finding its endpoint again after other walking is not that same\n        // receipt. Only a handoff already confirmed by this local session\n        // may be read again at the exact unchanged same sequence.\n        const exact=expected&&same(p.point,expected),repeat=confirmedLocalPark&&\n          p.seq===saved.seq&&p.seq===confirmedLocalPark.seq&&same(p.point,confirmedLocalPark.point)&&same(p.point,saved.point);\n        if(p.seq>saved.seq&&(p.seq!==saved.seq+1||!exact)){\n          if(!guarded)fault='原停车后的角色位置已改变，请重新连接核对当前位置。';return false\n        }\n        if(!exact||p.seq!==saved.seq+1&&!repeat)return false;\n        if(guarded){\n          if(!stillCurrent()||savedLocationNotice(before,p)?.unresolved||await restore(before,stillCurrent)===false)return false;\n          if(saved.seq!==p.seq||!same(saved.point,p.point))return false;\n          // restore has committed this exact old-owner checkpoint. Record\n          // it even if the car UI becomes temporarily unavailable now; a\n          // later read may finish the UI at this same receipt, not repost.\n          confirmedLocalPark={seq:p.seq,point:[...p.point]};return readCurrent();\n        }\n        await restore(before);confirmedLocalPark={seq:p.seq,point:[...p.point]};return true;\n      }\n      if(readOnly||seq!==saved.seq||!same(p.point,saved.point)||!stillCurrent())return false;\n      // Keep only this original, tiny acknowledgement alive on navigation.\n      // A slow response must not monopolize the read-only recovery loop.\n      let reply=null,timer;\n      try{\n        if(first&&!nativeHeadCurrent())return false;\n        // Claim synchronously at the actual dispatch boundary, after the\n        // original owner GET and exact local saved-head validation. Once\n        // claimed, even a throw or timeout can only be handled by reads.\n        if(guarded&&(!stillCurrent()||typeof claimDispatch!=='function'||claimDispatch()!==true))return false;\n        const post=exchange('pose',{action:'handoff',pin,seq,points:[]},!!first);\n        reply=first||guarded?await Promise.race([\n          post,\n          new Promise(resolve=>{timer=setTimeout(()=>resolve(null),8000)})\n        ]):await post;\n      }\n      catch(e){\n        if(e?.status===401||e?.status===403)throw e;\n        // A lost write response is indeterminate; never resend the POST.\n      }finally{clearTimeout(timer)}\n      if(reply?.scope!=null&&reply.scope!==scope)throw Error('parking owner changed');\n      let confirmed=null;\n      if(reply?.ok===true||reply?.pose){\n        // The actual POST replies with ground, not the full journey view.\n        // Bind its exact observed foot before a separate read-only GET.\n        const observed=verified(reply);\n        if(observed.scene!=='street'||observed.seq<seq||observed.seq>seq+1||\n           observed.seq===seq&&!same(observed.point,p.point)||\n           reply.ok===true&&observed.seq!==seq+1)return false;\n        // The owner can pause after the first GET. Only its explicit\n        // unchanged negative reply can permit one new check on this page.\n        // Never infer a refusal from storage, a timeout or an old GET.\n        if(first&&reply.ok===false&&reply.reason==='arrival-unconfirmed'&&\n           observed.seq===seq&&Number.isSafeInteger(observed.motionMs)&&\n           observed.motionMs===p.motionMs&&p.motionMs===saved.motionMs&&\n           retriedHandoff!==saved)refusedHandoff=saved;\n        if(observed.seq===seq+1){\n          if(expected&&!same(observed.point,expected))return false;\n          confirmed=observed;\n        }\n      }\n      // A stale HTTP 200 rejection can mean another page already consumed\n      // the same original parking arrival. Read once and adopt only the\n      // currently confirmed ground, never an assumed new parking receipt.\n      const snapshot=first||guarded?await automaticPositionRead():await exchange('pose'),next=bind(snapshot);\n      if(!stillCurrent())return false;\n      if(snapshot.parkArrivalPending===true||next.seq!==seq+1||\n          expected&&!same(next.point,expected)||confirmed&&!same(next.point,confirmed.point))return false;\n      if(guarded){\n        if(savedLocationNotice(snapshot,next)?.unresolved||!stillCurrent()||await restore(snapshot,stillCurrent)===false)return false;\n        if(saved.seq!==next.seq||!same(saved.point,next.point))return false;\n        confirmedLocalPark={seq:next.seq,point:[...next.point]};return readCurrent();\n      }\n      await restore(snapshot);confirmedLocalPark={seq:next.seq,point:[...next.point]};return true;\n    }finally{locked=false}\n  }\n"]
];
const regressionDefinitions=Object.freeze([
 'Same-claim repeated exit only calls read-only pump; no new park/owner POST.',
 'Initial user-authorized exit can claim exactly one dispatch after authentic same-owner parked receipt and exact current saved head; no preflight flag.',
 'Lost/timeout/throw or pending marker after dispatch: attempt remains true; all later paths read-only.',
 'First preflight failure before dispatch may continue original user intent once, never invent receipt.',
 'Wrong current role/revision/door/pose/head and stale tile-load result do not overwrite position or create fault.',
 'Exact map restore committed before UI change records local receipt marker; later same-seq read can finish UI without repost.',
 'Native first-snapshot handoff branch remains distinct, existing authority unchanged.',
 'Private parking foot-head metadata is not projected in R1245 actor overview; any shape drift fails closed.',
 'Reverse parking at absolute speed over original threshold is disallowed.',
 'Rejected setCar never receives a pre-mutated mounted pose; exact original server spot and door are committed only after final existing refusal gate.',
 'Local parking cache/held receipt can clear only once actual unmount, released title and exact authoritative door are confirmed.'
]);
function validateCandidateSource(city,session){
 const count=(s,a)=>s.split(a).length-1,at=(s,a)=>s.indexOf(a);
 session=session.slice(at(session,'  async function confirmRegisteredPark('),at(session,'  // A generic native trip may already have committed'));
 must(count(city,'hold.handoffAttempted=true;return true;')===1&&count(city,'handoffAttempted:false,autoAfter:0')===1,
  'one monotonic attempt write and one initial creation');
 must(count(city,'pumpRegisteredParkReceiptRead(false);tell(registeredParkReceiptNotice());return')===1,
  'same claim exit read-only');
 must(at(city,'if(registeredParkAwaitingCurrent()){pumpRegisteredParkReceiptRead(false)')<
  at(city,"const result=await society.compete({type:'vehicleParking',op:'park'"),
  'repeated exit returns before existing parking write');
 const dispatch="if(guarded&&(!stillCurrent()||typeof claimDispatch!=='function'||claimDispatch()!==true))return false;\n        const post=exchange('pose',{action:'handoff',pin,seq,points:[]},!!first);";
 must(count(session,dispatch)===1,'phase claimed at exact existing POST dispatch');
 must(count(session,"if(readOnly||seq!==saved.seq||!same(p.point,saved.point)||!stillCurrent())return false;")===1&&
  count(session,'if(first===null&&!guarded)return false;')===1,'read-only and unguarded dispatch rejected');
 must(count(session,"confirmedLocalPark={seq:p.seq,point:[...p.point]};return readCurrent();")===1&&
  count(session,"confirmedLocalPark={seq:next.seq,point:[...next.point]};return readCurrent();")===1,
  'idempotent marker committed before UI current return');
 must(count(session,"await restore(before,stillCurrent)===false")===1&&count(session,"await restore(snapshot,stillCurrent)===false")===1&&
  count(session,"if(!guarded)fault='原停车后的角色位置已改变，请重新连接核对当前位置。'")===1,'no stale restore or new fault');
 const finish=city.slice(at(city,'async function finishRegisteredParkReceipt('),at(city,'function pumpRegisteredParkReceiptRead('));
 must(!finish.includes('x=q.x')&&!finish.includes('heading=bodyYaw')&&count(finish,'try{accepted=setCar(')===1&&
  count(finish,'if(accepted!==true||car||drivingRegistered!==null||x!==q.door[0]||y!==q.door[1]){restoreMounted();return false}')===1&&
  count(finish,'catch{restoreMounted();return false}')===1,'no pre-mutation on refusal');
 const set=city.slice(at(city,'function setCar('),at(city,'function jumpHeight('));
 must(at(set,'let verifiedParkCommit=null')>at(set,'if(!movedExit)')&&
  at(set,'let verifiedParkCommit=null')<at(set,'stillPickup=boardingFoot')&&
  at(set,'if(car||drivingRegistered!==null||x!==verifiedParkCommit.door[0]||y!==verifiedParkCommit.door[1])return false;')<at(set,'registeredParked.spot=verifiedParkCache.spot')&&
  at(set,'registeredParked.spot=verifiedParkCache.spot')<at(set,'if(!on){registeredParkingReady=null;')&&
  at(set,'if(!on){registeredParkingReady=null;')<at(set,'if(verifiedParkCommit)return true;'), 'physical acceptance precedes local cache and receipt finalization');
 return regressionDefinitions;
}
export function composeR1245RegisteredParkConfirmedRead({city,session}){
 must(sha(city)===PIN.city&&sha(session)===PIN.session,'not exact R1245 owner sources');
 const transformed=(s,edits)=>edits.reduce((v,[a,b])=>unique(v,a,b),s);
 const rollback=(s,edits)=>[...edits].reverse().reduce((v,[a,b])=>unique(v,b,a),s);
 const nextCity=transformed(city,cityEdits),nextSession=transformed(session,sessionEdits);
 must(rollback(nextCity,cityEdits)===city&&rollback(nextSession,sessionEdits)===session,'inverse mismatch');
 return {city:nextCity,session:nextSession,original:PIN,candidate:{city:sha(nextCity),session:sha(nextSession)},
  exactInverse:true,sourceRegressions:validateCandidateSource(nextCity,nextSession),rollback:({city,session})=>({city:rollback(city,cityEdits),session:rollback(session,sessionEdits)})};
}
