// Exact R1260 raw city2d leaf source-only, original departure read continuation only.
import{createHash}from'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex'),check=(v,m)=>{if(!v)throw Error(m)};
export const pins=Object.freeze({
  "source": "acf96f511108d7930749ecdf7174daaee00ee0c14e60213e3665917e0109e156",
  "candidate": "33dc689dd6ea7519e17fb21731b8e8b29db4dc4ce73af80b1807dffb2612ee31",
  "sourceLen": 915186,
  "candidateLen": 917470,
  "edits": [
    {
      "start": 182759,
      "end": 182851,
      "beforeSHA": "f5a755268762745bd23cb4bf2a673e4b44b9d2ab7aa9918ad255170355e580c9",
      "afterSHA": "f165e31b88104199d1ca87992791c8c2d71ab87dd730886ef437cda2023debe1",
      "label": "automatic frame read only"
    },
    {
      "start": 551983,
      "end": 556638,
      "beforeSHA": "108d6b52e327cbd55dd185f66ff2c8f47503b290dfa47ffb8d25c85ce6dea976",
      "afterSHA": "68e7948d332f95949658f4108f4103ccd90cb1b8869861ca35789f030240dbae",
      "label": "original departure read and frame pump"
    },
    {
      "start": 568667,
      "end": 568947,
      "beforeSHA": "065c0e6b4981155dc6ac2348c135da589f4b99d5f82d78a78e8d076639d2c859",
      "afterSHA": "d277007203aa1cf2b20aa5c4efa46cd183ca631b5c8a9eb356ab804808476308",
      "label": "prevent no-claim new mount and remove manual retry shortcut"
    },
    {
      "start": 584962,
      "end": 585520,
      "beforeSHA": "ea966ade6887953794a92c9c835f3bc0624bda7b32f18b2109a481ab52889047",
      "afterSHA": "651c1f67ff95cf978cdd184a76a6cd8b7634a23cf7392cfab53db360dbdc783b",
      "label": "remove original manual departure button"
    },
    {
      "start": 908846,
      "end": 909059,
      "beforeSHA": "5c6842f3c5cc6c290defa4f081427c82191a1bbaef3fbb7c2fcb2a33de0bec22",
      "afterSHA": "39e210a8c3605e351e492f23fdb6c423279de27d0fb5ba5fb6e2bf65d98a8715",
      "label": "remove street duplicate manual departure button"
    }
  ],
  "inverse": true,
  "entrySource": "50367d898220a616a9f016aa5f6bb1bf1af66e414903c12aa1c1d227b23e8724",
  "originalPoseHelperSource": "798699137d565acf6014ce37048ff662b935c2681624917ef574cab4ceedd3f9"
});
export const edits=Object.freeze([
  {
    "start": 182759,
    "end": 182851,
    "before": "  if(registeredDepartureAwaitingCurrent()||car&&registeredParkingPending){throttle=0;return}",
    "after": "  if(registeredDepartureAwaitingCurrent()){pumpRegisteredDepartureRead();throttle=0;return}\n  if(car&&registeredParkingPending){throttle=0;return}",
    "label": "automatic frame read only"
  },
  {
    "start": 551983,
    "end": 556638,
    "before": "function registeredDepartureAwaitingCurrent(){return !!(car&&registeredDepartureAwaiting&&registeredDepartureAwaiting.key===drivingRegistered)}\nasync function readRegisteredDeparture(hold){\n const {scope,key,claim}=hold;\n const current=()=>registeredDepartureAwaiting===hold&&scope===society?.visualReturnScope()&&key===drivingRegistered&&car&&\n  !society.sessionRejected()&&reviewedMapIdentityReady();\n const localPose=()=>({x,y,angle:bodyYaw}),mayDrive=i=>society.canDrive(i);\n if(!claim||!current())return false;\n try{\n  const fresh=await society.refreshResidents();\n  if(hold.refused===true){\n   // The original command did not grant departure. Clear only the local\n   // mounted view after both original owners still agree on the exact old\n   // parked title/revision and unchanged pre-mount walking point.\n   const session=rebuilt?.session,ground=claim.ground,point=ground?.point,saved=session?.saved();\n   const q=current()&&verifiedUnstartedRegisteredDeparture(fresh,claim,localPose(),mayDrive);\n   if(!q||session?.scope!==scope||session.locked()||session.scene()!=='street'||\n      !Array.isArray(point)||point.length!==2||!point.every(Number.isFinite)||\n      saved?.scene!=='street'||saved.seq!==ground.seq||!point.every((v,i)=>v===saved.point[i]&&v===session.street()[i])||\n      !session.ready(...point)||!walkable(...point,0)||!rebuilt.world.ground().clear(point,point)||\n      pedestrianVehicleBlocked(roadBodies,...point,...point)||\n      !verifiedUnstartedRegisteredDeparture(society.tradeSnapshot(),claim,localPose(),mayDrive))return false;\n   registeredDepartureAwaiting=null;\n   setCar(false,0,false,true,{x:point[0],y:point[1]});\n   if(car){registeredDepartureAwaiting=hold;return false}\n   if(x!==point[0]||y!==point[1])return false;\n   tell('原车辆没有正式出发，已恢复本人原核实步行位置，请重新确认上车。');return true;\n  }\n  const q=current()&&verifiedRegisteredDeparture(fresh,claim,localPose(),mayDrive);\n  if(q&&await online.refresh()&&current()&&\n     sameOrdinaryDrive(q,verifiedOrdinaryDrive(society.tradeSnapshot(),scope,mayDrive))&&atOrdinaryDrive(q,localPose())){\n   registeredParkingReady=key;online.clearRegisteredVehicleTransportGap?.();registeredDepartureAwaiting=null;\n   tell('已重新核对原正式车辆出发位置，可以正常驾驶并保存停车。');return true;\n  }\n }catch{}\n return false;\n}\nasync function retryRegisteredDepartureRead(){\n if(!registeredDepartureAwaitingCurrent()||registeredParkingPending)return;\n registeredParkingPending=true;throttle=0;clearInput();\n try{\n  if(!await readRegisteredDeparture(registeredDepartureAwaiting)&&registeredDepartureAwaitingCurrent())\n   tell('原车辆出发尚未确认，已保留车辆和原步行位置。请重新核对或重新连接，不重复提交出发。');\n }finally{registeredParkingPending=false}\n}\nasync function beginRegisteredParkingMotion(){\n const title=parkingTitle(),scope=society?.visualReturnScope(),key=drivingRegistered,permit=registeredPickupPermit;\n if(!title||!scope||registeredParkingPending||!permit||permit.key!==key||permit.scope!==scope)return;registeredPickupPermit=null;registeredParkingPending=true;registeredParkingReady=null;\n let issued=false,refused=false;\n try{\n  if(rebuilt?.session.scope===scope&&!permit.claim){\n   registeredDepartureAwaiting={scope,key,claim:null,refused:true};\n   tell('原正式提车位置尚未核实，未提交出发。请重新连接核对原步行位置。');return;\n  }\n  if(!await online.refresh()||scope!==society?.visualReturnScope()||!car||key!==drivingRegistered)throw Error('position');\n  issued=true;\n  const result=await society.compete({type:'vehicleParking',op:'depart',plate:title.plate,purchased:title.purchased,scope,pickupId:permit.id});\n  const accepted=result?.me?.caravan?.vehicleParking?.status==='driving';\n  refused=!accepted&&knownRegisteredDepartureRefusal(result?.error);\n  if(!accepted||scope!==society.visualReturnScope()||key!==drivingRegistered||!car)throw Error(result?.error||'position');\n  if(!await online.refresh()||scope!==society.visualReturnScope()||key!==drivingRegistered||!car)throw Error('position');\n  registeredParkingReady=key;online.clearRegisteredVehicleTransportGap?.();\n }catch(e){\n  if(rebuilt?.session.scope===scope&&car&&key===drivingRegistered){\n   // An actual reviewed permit is never permission for provisional driving\n   // after its original departure command was refused or remains unknown.\n   registeredDepartureAwaiting={scope,key,claim:permit.claim,refused:refused||!issued};\n   if(!await readRegisteredDeparture(registeredDepartureAwaiting)&&registeredDepartureAwaitingCurrent())\n    tell('原车辆出发尚未核实，已暂停驾驶。点击「核对出发」只读核对，不会重新提交。');\n   return;\n  }\n  if(car&&key===drivingRegistered){if(/该车位.*其他.*车辆/.test(e.message)){setCar(false,0,false,true);tell(e.message)}else tell('车辆可继续本次行驶；正式停车出发位置尚未核验，临时离车不能保证跨刷新。')}\n }\n finally{registeredParkingPending=false}\n}\n",
    "after": "function registeredDepartureAwaitingCurrent(){return !!(car&&registeredDepartureAwaiting&&registeredDepartureAwaiting.key===drivingRegistered)}\nasync function readRegisteredDeparture(hold){\n const {scope,key,claim}=hold;\n const current=()=>registeredDepartureAwaiting===hold&&scope===society?.visualReturnScope()&&key===drivingRegistered&&car&&\n  rebuilt?.session?.scope===scope&&typeof hold.map==='string'&&/^[a-f0-9]{64}$/.test(hold.map)&&hold.map===rebuilt?.session?.pin?.manifestDigest&&\n  !society.sessionRejected()&&reviewedMapIdentityReady();\n const localPose=()=>({x,y,angle:bodyYaw}),mayDrive=i=>society.canDrive(i);\n if(!claim||!current())return false;\n try{\n  const fresh=await society.refreshResidents();\n  if(hold.refused===true){\n   // The original command did not grant departure. Clear only the local\n   // mounted view after both original owners still agree on the exact old\n   // parked title/revision and unchanged pre-mount walking point.\n   const session=rebuilt?.session,ground=claim.ground,point=ground?.point,saved=session?.saved();\n   const q=current()&&verifiedUnstartedRegisteredDeparture(fresh,claim,localPose(),mayDrive);\n   if(!q||session?.scope!==scope||session.locked()||session.scene()!=='street'||\n      !Array.isArray(point)||point.length!==2||!point.every(Number.isFinite)||\n      saved?.scene!=='street'||saved.seq!==ground.seq||!point.every((v,i)=>v===saved.point[i]&&v===session.street()[i])||\n      !session.ready(...point)||!walkable(...point,0)||!rebuilt.world.ground().clear(point,point)||\n      pedestrianVehicleBlocked(roadBodies,...point,...point)||\n      !verifiedUnstartedRegisteredDeparture(society.tradeSnapshot(),claim,localPose(),mayDrive))return false;\n   registeredDepartureAwaiting=null;\n   setCar(false,0,false,true,{x:point[0],y:point[1]});\n   if(car){registeredDepartureAwaiting=hold;return false}\n   if(x!==point[0]||y!==point[1])return false;\n   tell('原车辆没有正式出发，已恢复本人原核实步行位置，请重新确认上车。');return true;\n  }\n  const q=current()&&verifiedRegisteredDeparture(fresh,claim,localPose(),mayDrive);\n  if(q&&await online.refresh()&&current()&&\n     sameOrdinaryDrive(q,verifiedOrdinaryDrive(society.tradeSnapshot(),scope,mayDrive))&&atOrdinaryDrive(q,localPose())){\n   registeredParkingReady=key;online.clearRegisteredVehicleTransportGap?.();registeredDepartureAwaiting=null;\n   tell('原正式车辆出发已后台确认，可以正常驾驶并保存停车。');return true;\n  }\n }catch{}\n return false;\n}\n// Only the original departure receipt can release the held cabin. This\n// background continuation never submits depart again or changes input.\nfunction mayPumpRegisteredDeparture(hold,context){\n const c=hold?.claim;\n return !!c&&!!context&&hold===context.hold&&context.current&&context.authorityReady&&!context.hidden&&context.online&&\n  !context.busy&&!hold.autoBusy&&hold.scope===context.scope&&hold.key===context.key&&\n  c.scope===hold.scope&&c.key===hold.key&&typeof c.cid==='string'&&c.cid===context.cid&&\n  Number.isSafeInteger(c.generation)&&c.generation>0&&c.generation===context.generation&&\n  context.session?.scope===hold.scope&&typeof hold.map==='string'&&/^[a-f0-9]{64}$/.test(hold.map)&&hold.map===context.map&&\n  c.pose&&Number.isSafeInteger(c.pose.x)&&Number.isSafeInteger(c.pose.y)&&Number.isFinite(c.pose.angle)&&atOrdinaryDrive(c,context.pose)&&Number.isFinite(context.now)&&context.now>=(hold.autoAfter??0);\n}\nfunction pumpRegisteredDepartureRead(){\n const hold=registeredDepartureAwaiting;\n if(!registeredDepartureAwaitingCurrent()||!hold?.claim||!society||!rebuilt?.session)return;\n const me=society.tradeSnapshot()?.me,session=rebuilt.session,now=performance.now();\n const context={hold,current:registeredDepartureAwaitingCurrent(),authorityReady:!society?.sessionRejected()&&reviewedMapIdentityReady(),\n  hidden:document.hidden,online:globalThis.navigator?.onLine!==false,busy:registeredParkingPending,scope:society?.visualReturnScope(),\n  key:drivingRegistered,cid:me?.cid,generation:me?.generation,session,map:session?.pin?.manifestDigest,pose:{x,y,angle:bodyYaw},now};\n if(!mayPumpRegisteredDeparture(hold,context))return;\n hold.autoBusy=true;hold.autoDelay=Math.min(15000,Number.isFinite(hold.autoDelay)&&hold.autoDelay>=1000?hold.autoDelay*2:1000);\n hold.autoAfter=now+hold.autoDelay;\n void(async()=>{\n  try{await readRegisteredDeparture(hold)}\n  catch{}finally{\n   hold.autoBusy=false;\n   if(registeredDepartureAwaiting===hold)hold.autoAfter=performance.now()+hold.autoDelay;\n  }\n })();\n}\nasync function beginRegisteredParkingMotion(){\n const title=parkingTitle(),scope=society?.visualReturnScope(),key=drivingRegistered,permit=registeredPickupPermit;\n const departureSession=rebuilt?.session,departureMap=departureSession?.pin?.manifestDigest;\n if(!title||!scope||registeredParkingPending||!permit||permit.key!==key||permit.scope!==scope)return;registeredPickupPermit=null;registeredParkingPending=true;registeredParkingReady=null;\n let issued=false,refused=false;\n try{\n  if(rebuilt?.session.scope===scope&&!permit.claim){\n   registeredDepartureAwaiting={scope,key,claim:null,refused:true,map:departureMap};\n   tell('原正式提车起点缺少当前地图凭据，未提交出发。');return;\n  }\n  if(!await online.refresh()||scope!==society?.visualReturnScope()||!car||key!==drivingRegistered)throw Error('position');\n  issued=true;\n  const result=await society.compete({type:'vehicleParking',op:'depart',plate:title.plate,purchased:title.purchased,scope,pickupId:permit.id});\n  const accepted=result?.me?.caravan?.vehicleParking?.status==='driving';\n  refused=!accepted&&knownRegisteredDepartureRefusal(result?.error);\n  if(!accepted||scope!==society.visualReturnScope()||key!==drivingRegistered||!car)throw Error(result?.error||'position');\n  if(!await online.refresh()||scope!==society.visualReturnScope()||key!==drivingRegistered||!car)throw Error('position');\n  registeredParkingReady=key;online.clearRegisteredVehicleTransportGap?.();\n }catch(e){\n  if(rebuilt?.session.scope===scope&&car&&key===drivingRegistered){\n   // An actual reviewed permit is never permission for provisional driving\n   // after its original departure command was refused or remains unknown.\n   registeredDepartureAwaiting={scope,key,claim:permit.claim,refused:refused||!issued,map:departureMap};\n   if(!await readRegisteredDeparture(registeredDepartureAwaiting)&&registeredDepartureAwaitingCurrent())\n    tell('原车辆出发回执正在后台核实，保留原位，不重复提交。');\n   return;\n  }\n  if(car&&key===drivingRegistered){if(/该车位.*其他.*车辆/.test(e.message)){setCar(false,0,false,true);tell(e.message)}else tell('车辆可继续本次行驶；正式停车出发位置尚未核验，临时离车不能保证跨刷新。')}\n }\n finally{registeredParkingPending=false}\n}\n",
    "label": "original departure read and frame pump"
  },
  {
    "start": 568667,
    "end": 568947,
    "before": " if(registeredExternalRelease)return;\n if(reviewedRegisteredDriveGap()){tell('请先核对原登记车辆位置，再使用车辆操作。');return}\n if(!on&&!revoked&&highwayStartHeld()){void readHighwayStart();return}\n if(!on&&!revoked&&registeredDepartureAwaitingCurrent()){void retryRegisteredDepartureRead();return}",
    "after": " if(registeredExternalRelease)return;\n if(on&&!car&&!registeredPickupFallback&&registeredPickupPermit&&registeredPickupPermit.scope===society?.visualReturnScope()&&\n    rebuilt?.session?.scope===registeredPickupPermit.scope&&!registeredPickupPermit.claim){\n  registeredPickupPermit=null;tell('提车地图会话已变化，未提交出发，保留本人步行位置。');return\n }\n if(reviewedRegisteredDriveGap()){tell('请先核对原登记车辆位置，再使用车辆操作。');return}\n if(!on&&!revoked&&highwayStartHeld()){void readHighwayStart();return}\n if(!on&&!revoked&&registeredDepartureAwaitingCurrent()){tell('原车辆出发回执正在后台核实。');return}",
    "label": "prevent no-claim new mount and remove manual retry shortcut"
  },
  {
    "start": 584962,
    "end": 585520,
    "before": "function syncOfficialVehicleAction(){\n const control=$('vehicle'),label=registeredDriveGap?(registeredDriveGap.stage==='offered'?'恢复核实位置':registeredDriveGap.stage==='held'?'核对车辆位置':'核对中…'):registeredDepartureAwaitingCurrent()?'核对出发':car?'下车':'上车';\n control.hidden=!car&&!readyOfficialVehicleDoor();\n if(label!=='下车')control.removeAttribute('data-car-exit');\n if(control.textContent!==label)control.textContent=label;\n}\nfunction useOfficialMapVehicleAction(){\n if(registeredPickupPending)return;\n if(registeredDriveGap){void reviewRegisteredDriveGap();return}",
    "after": "function syncOfficialVehicleAction(){\n const control=$('vehicle'),departurePending=registeredDepartureAwaitingCurrent(),label=registeredDriveGap?(registeredDriveGap.stage==='offered'?'恢复核实位置':registeredDriveGap.stage==='held'?'核对车辆位置':'核对中…'):car?'下车':'上车';\n control.hidden=departurePending||!car&&!readyOfficialVehicleDoor();\n if(departurePending||label!=='下车')control.removeAttribute('data-car-exit');\n if(control.textContent!==label)control.textContent=label;\n}\nfunction useOfficialMapVehicleAction(){\n if(registeredPickupPending||registeredDepartureAwaitingCurrent())return;\n if(registeredDriveGap){void reviewRegisteredDriveGap();return}",
    "label": "remove original manual departure button"
  },
  {
    "start": 908846,
    "end": 909059,
    "before": " if(car||streetTramRide||silverRide){\n  host.removeAttribute('data-public-transit-boarding');\n  host.hidden=false;board.hidden=false;board.textContent=registeredDepartureAwaitingCurrent()?'核对出发':'下车';\n  return;\n }",
    "after": " if(car||streetTramRide||silverRide){\n  host.removeAttribute('data-public-transit-boarding');\n  host.hidden=board.hidden=registeredDepartureAwaitingCurrent();board.textContent='下车';\n  return;\n }",
    "label": "remove street duplicate manual departure button"
  }
].map(Object.freeze));
export function composeR1260DepartureAutomaticRead(original){
 check(typeof original==='string'&&original.length===pins.sourceLen&&sha(original)===pins.source,'actual exact R1260 city2d leaf');
 let c='',cursor=0;const places=[];
 for(const [i,e]of edits.entries()){
  const pin=pins.edits[i];check(e.start>=cursor&&e.start===pin.start&&e.end===pin.end&&sha(e.before)===pin.beforeSHA&&sha(e.after)===pin.afterSHA&&original.slice(e.start,e.end)===e.before&&original.indexOf(e.before)===e.start&&original.lastIndexOf(e.before)===e.start,'overlap or exact source anchor');
  c+=original.slice(cursor,e.start);places.push({...e,at:c.length});c+=e.after;cursor=e.end;
 }
 c+=original.slice(cursor);let inverse=c;for(const e of places.reverse())inverse=inverse.slice(0,e.at)+e.before+inverse.slice(e.at+e.after.length);
 check(c.length===pins.candidateLen&&sha(c)===pins.candidate&&inverse===original,'exact candidate and inverse');return c;
}
