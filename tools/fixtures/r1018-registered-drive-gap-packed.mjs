// R1018 exact two civilian frontend payloads only, no deployment or network.
// Keep worker.js byte-for-byte. Its existing public online asset is the
// source, and the current reviewed entry opt.patched object overlays it.
import {createHash} from 'node:crypto';
import {gunzipSync,gzipSync} from 'node:zlib';
export const expected={
  "entry": "406b0b6bd3983b89d7d0778abea77268df7fc0c541c73483fbc699204f246bca",
  "worker": "b49e9867a4e01ca90366271f2e4c29452489a88bec52485c795f8bb0ffea2750",
  "out": {
    "/city2d.js": {
      "sourceModule": "world63-map296-entry.mjs",
      "targetModule": "world63-map296-entry.mjs",
      "base": "3de4a019cb553455004e3ab2497eea5d4bde27619a6a0cf22fc4655218e9aaee",
      "newHash": "8821890bda91798c984e91fc538a77d5e5968dd1e396423f4e2e2df12437c674",
      "reverse": "3de4a019cb553455004e3ab2497eea5d4bde27619a6a0cf22fc4655218e9aaee",
      "exact": true,
      "counts": [
        1,
        1,
        1,
        1,
        1,
        1,
        1,
        1,
        1,
        1,
        1,
        1,
        1
      ]
    },
    "/city2d-online.js": {
      "sourceModule": "worker.js",
      "targetModule": "world63-map296-entry.mjs",
      "base": "01db9276a3a71a5d279c036c1504926ac96e2af80e2ed567dd5c964a0dcd9c76",
      "newHash": "0512b3f22ba5ee4f486d1fb7634ea5b04fce35f62d06f577577dfa2ff261d448",
      "reverse": "01db9276a3a71a5d279c036c1504926ac96e2af80e2ed567dd5c964a0dcd9c76",
      "exact": true,
      "counts": [
        1,
        1,
        1
      ]
    }
  }
};
export const patches={
  "/city2d.js": [
    [
      "import {neighborhood,closeDialog,bindDialogDismiss,closeMapDialogs} from './city2d-online.js?v=w63owner2-r149-pr71-presenceAck-r591v1-xlrt-http-scope-v1';",
      "import {neighborhood,closeDialog,bindDialogDismiss,closeMapDialogs} from './city2d-online.js?v=w63owner2-r149-pr71-presenceAck-r591v1-xlrt-http-scope-v1-registered-drive-gap-v1';"
    ],
    [
      "  if(registeredParkAwaitingCurrent()||registeredDepartureAwaitingCurrent()||car&&registeredParkingPending){throttle=0;return}\n  if(reviewedGroundAwaiting()){\n",
      "  if(registeredParkAwaitingCurrent()||registeredDepartureAwaitingCurrent()||car&&registeredParkingPending){throttle=0;return}\n  if(reviewedRegisteredDriveGap()){throttle=0;return}\n  if(reviewedGroundAwaiting()){\n"
    ],
    [
      " if(!rebuilt)return true;\n if(registeredExternalRelease)return false;\n if(!reviewedMapIdentityReady())return false;\n if(mapEntryPainted)return true;\n",
      " if(!rebuilt)return true;\n if(registeredExternalRelease||registeredDriveGap&&registeredDriveGap.stage!=='anchor')return false;\n if(!reviewedMapIdentityReady())return false;\n if(!registeredDriveGap&&mapEntryPainted&&reviewedRegisteredDriveGap())return false;\n if(mapEntryPainted)return true;\n"
    ],
    [
      "  throttle=wheelTurn=0;clearInput();stop();\n  registeredParkingReady=expected.title.key;job.stage='ready';\n  tell('已恢复原登记车辆的最后确认在驾位置，车辆已停稳；可继续驾驶。');\n",
      "  throttle=wheelTurn=0;clearInput();stop();\n  registeredParkingReady=expected.title.key;online.clearRegisteredVehicleTransportGap?.();job.stage='ready';\n  tell('已恢复原登记车辆的最后确认在驾位置，车辆已停稳；可继续驾驶。');\n"
    ],
    [
      " if(reviewedRegisteredReleaseFrame(t))return;\n if(reviewedFrontageFrame(t))return;\n",
      " if(reviewedRegisteredReleaseFrame(t))return;\n if(registeredDriveGap?.stage==='reading'||registeredDriveGap?.stage==='anchor'){\n  syncOfficialVehicleAction();last=t;queueMainFrame();return\n }\n if(reviewedFrontageFrame(t))return;\n"
    ],
    [
      "  if(op==='departRecovered'&&result.me.caravan?.vehicleParking?.status==='driving'&&!specialPermit(garage.selected)){\n   registeredParkingReady=key;await online.refresh()\n  }\n",
      "  if(op==='departRecovered'&&result.me.caravan?.vehicleParking?.status==='driving'&&!specialPermit(garage.selected)){\n   registeredParkingReady=key;if(await online.refresh())online.clearRegisteredVehicleTransportGap?.()\n  }\n"
    ],
    [
      "async function beginRoad(destination,finish=null,expressId=null){\n if(cycleRide){tell('两轮试骑仅在本地街道。请先停稳下车。');return}\n",
      "async function beginRoad(destination,finish=null,expressId=null){\n if(reviewedRegisteredDriveGap()){tell('请先核对原登记车辆位置，再进入城际道路。');return}\n if(cycleRide){tell('两轮试骑仅在本地街道。请先停稳下车。');return}\n"
    ],
    [
      "let registeredFootMode=false,registeredFootPending=false,registeredFootLast=0;\nlet registeredParkAwaiting=null,registeredExternalRelease=null;\nfunction localRegisteredReleaseBlocked(title){\n",
      "let registeredFootMode=false,registeredFootPending=false,registeredFootLast=0;\nlet registeredParkAwaiting=null,registeredExternalRelease=null,registeredDriveGap=null;\nfunction reviewedRegisteredDriveGap(){\n if(registeredDriveGap)return true;\n if(!rebuilt||rebuilt.managed||!car||!parkingTitle()||registeredParkingReady!==drivingRegistered||\n    !reviewedMapIdentityReady()||!mapEntryPainted||waterCommandPending||highwayStartHeld()||registeredParkAwaitingCurrent())return false;\n const scope=rebuilt.session.scope,person=society.tradeSnapshot()?.me,park=person?.caravan?.vehicleParking,key=drivingRegistered;\n // Do not intercept an already committed parking arrival, special water\n // recovery or another transport's independently guarded handoff.\n if(park?.status!=='driving'||online.registeredVehicleTransportInterrupted?.()===false)return false;\n const claim=typeof person?.cid==='string'&&person.cid&&Number.isSafeInteger(person.generation)&&person.generation>0&&\n  park?.status==='driving'&&Number.isSafeInteger(park.revision)&&park.revision>0&&registeredTitle()?.key===key?\n  {scope,key,cid:person.cid,generation:person.generation,revision:park.revision}:null;\n registeredDriveGap={scope,key,claim,stage:'held',offer:null};\n throttle=wheelTurn=yawRate=0;stopParking();resetRamp();clearInput();stop();\n tell('原登记车位置同步中断，已暂停驾驶并保留当前画面。点击「核对车辆位置」，不会自动拉回旧地点。');\n return true;\n}\nasync function reviewRegisteredDriveGap(){\n const hold=registeredDriveGap;\n if(!hold||hold.stage==='reading'||hold.stage==='anchor')return false;\n if(typeof online.registeredVehicleTransportInterrupted!=='function'||typeof online.clearRegisteredVehicleTransportGap!=='function'){\n  tell('车辆位置同步模块需要更新，请刷新后核对原正式车辆位置。');return false\n }\n const session=rebuilt?.session,claim=hold.claim,mayDrive=i=>society.canDrive(i);\n const current=()=>registeredDriveGap===hold&&!!claim&&!document.hidden&&car&&drivingRegistered===claim.key&&\n  session===rebuilt?.session&&session?.scope===claim.scope&&session.scene()==='street'&&!session.locked()&&\n  society.visualReturnScope()===claim.scope&&!society.sessionRejected()&&reviewedMapIdentityReady()&&\n  parkingTitle()&&registeredParkingReady===claim.key&&!registeredExternalRelease;\n const matches=q=>!!q&&q.scope===claim?.scope&&q.title.key===claim?.key&&q.cid===claim.cid&&\n  q.generation===claim.generation&&q.revision===claim.revision;\n const previousOffer=hold.offer;\n if(!current()){tell('无法核实原同一登记车辆，请重新连接读取正式存档；未修改位置。');return false}\n hold.stage='reading';throttle=wheelTurn=0;clearInput();\n try{\n  const q=verifiedOrdinaryDrive(await society.refreshResidents(),claim.scope,mayDrive);\n  if(!matches(q)||!current()){hold.offer=null;tell('原同一车辆位置暂未核实，已保留当前画面，请再次核对或重新连接。');return false}\n  const {x:u,y:v,angle}=q.pose,dim=models[cars[q.title.model]?.[4]];\n  // Exactly the existing presence's integer coordinates and two-decimal yaw.\n  const localAngle=Math.round((bodyYaw%(2*Math.PI))*100)/100;\n  const sameLocal=u===Math.round(x)&&v===Math.round(y)&&Math.abs(Math.atan2(Math.sin(angle-localAngle),Math.cos(angle-localAngle)))<1e-9;\n  if(!sameLocal&&(!previousOffer||!sameOrdinaryDrive(previousOffer,q))){\n   const metres=Math.round(Math.hypot(u-x,v-y)/24);\n   hold.offer=q;tell('原车最后核实的位置与当前画面相差'+(metres?'约 '+metres+' 米':'不到 1 米')+'。再点一次「恢复核实位置」才会回到该位置，不会重新行驶这段路。');return false\n  }\n  if(!sameOrdinaryDrive(q,verifiedOrdinaryDrive(society.tradeSnapshot(),claim.scope,mayDrive))||\n     !dim||!await session.world.ensure(u,v)||!current()||!session.world.ready(u,v)||\n     !clearDriveHull(world,dim,u,v,angle)||\n     !sameOrdinaryDrive(q,verifiedOrdinaryDrive(society.tradeSnapshot(),claim.scope,mayDrive))){\n   hold.offer=null;tell('原车车体位置尚未完成地图核对，未修改当前位置。');return false\n  }\n  // Loading a signed district may take time. Re-read the original owner\n  // after that work, before changing the view or offering any presence.\n  // A genuinely newer same-title location requires a fresh confirmation.\n  const latest=verifiedOrdinaryDrive(await society.refreshResidents(),claim.scope,mayDrive);\n  if(!current()||!sameOrdinaryDrive(q,latest)||!sameOrdinaryDrive(q,verifiedOrdinaryDrive(society.tradeSnapshot(),claim.scope,mayDrive))){\n   hold.offer=matches(latest)&&current()?latest:null;\n   tell('原车位置在核对期间发生变化或暂不可读。未移动，请重新核对并确认。');return false\n  }\n  // An explicit confirmation of a changed last owner position is required.\n  // Do not turn the travel gap into a path or a pedestrian checkpoint.\n  x=u;y=v;heading=bodyYaw=angle;throttle=wheelTurn=yawRate=0;reverse=false;\n  resetRamp();stopParking();streetTransmission.reset();drivingLook.reset();roadContactEpisodes.reset();fixedFixtureCue.reset();\n  driveCameraContactUntil=0;clearInput();lastPaint='';groundView='';canvas.dataset.x=Math.round(x);canvas.dataset.y=Math.round(y);\n  hold.offer=null;hold.stage='anchor';\n  if(!await online.refresh()||!current()){tell('原车同位同步尚未确认，仍保持暂停。');return false}\n  const checked=verifiedOrdinaryDrive(await society.refreshResidents(),claim.scope,mayDrive);\n  if(!current()||!sameOrdinaryDrive(q,checked)||!sameOrdinaryDrive(q,verifiedOrdinaryDrive(society.tradeSnapshot(),claim.scope,mayDrive))||\n     !atOrdinaryDrive(q,{x,y,angle:bodyYaw})||!online.clearRegisteredVehicleTransportGap()){tell('原车位置仍待核实，车辆保持暂停。');return false}\n  registeredDriveGap=null;clearInput();throttle=0;\n  tell('已核实原车辆位置并重新连接。可继续正常驾驶。');return true\n }catch{\n  if(current())tell('原车位置核对暂未完成，已保持暂停驾驶。');\n  return false;\n }finally{\n  if(registeredDriveGap===hold){hold.stage=hold.offer?'offered':'held';throttle=0;clearInput()}\n }\n}\nfunction localRegisteredReleaseBlocked(title){\n"
    ],
    [
      "     sameOrdinaryDrive(q,verifiedOrdinaryDrive(society.tradeSnapshot(),scope,mayDrive))&&atOrdinaryDrive(q,localPose())){\n   registeredParkingReady=key;registeredDepartureAwaiting=null;\n   tell('已重新核对原正式车辆出发位置，可以正常驾驶并保存停车。');return true;\n",
      "     sameOrdinaryDrive(q,verifiedOrdinaryDrive(society.tradeSnapshot(),scope,mayDrive))&&atOrdinaryDrive(q,localPose())){\n   registeredParkingReady=key;online.clearRegisteredVehicleTransportGap?.();registeredDepartureAwaiting=null;\n   tell('已重新核对原正式车辆出发位置，可以正常驾驶并保存停车。');return true;\n"
    ],
    [
      "  if(!await online.refresh()||scope!==society.visualReturnScope()||key!==drivingRegistered||!car)throw Error('position');\n  registeredParkingReady=key;\n }catch(e){\n",
      "  if(!await online.refresh()||scope!==society.visualReturnScope()||key!==drivingRegistered||!car)throw Error('position');\n  registeredParkingReady=key;online.clearRegisteredVehicleTransportGap?.();\n }catch(e){\n"
    ],
    [
      " if(registeredExternalRelease)return;\n if(!on&&!revoked&&highwayStartHeld()){void readHighwayStart();return}\n",
      " if(registeredExternalRelease)return;\n if(reviewedRegisteredDriveGap()){tell('请先核对原登记车辆位置，再使用车辆操作。');return}\n if(!on&&!revoked&&highwayStartHeld()){void readHighwayStart();return}\n"
    ],
    [
      "function syncOfficialVehicleAction(){\n const control=$('vehicle'),label=registeredDepartureAwaitingCurrent()?'核对出发':car?'下车':'上车';\n control.hidden=!car&&!readyOfficialVehicleDoor();\n",
      "function syncOfficialVehicleAction(){\n const control=$('vehicle'),label=registeredDriveGap?(registeredDriveGap.stage==='offered'?'恢复核实位置':registeredDriveGap.stage==='held'?'核对车辆位置':'核对中…'):registeredDepartureAwaitingCurrent()?'核对出发':car?'下车':'上车';\n control.hidden=!car&&!readyOfficialVehicleDoor();\n"
    ],
    [
      " if(registeredPickupPending)return;\n if(car){setCar(false);return}\n",
      " if(registeredPickupPending)return;\n if(registeredDriveGap){void reviewRegisteredDriveGap();return}\n if(car){setCar(false);return}\n"
    ]
  ],
  "/city2d-online.js": [
    [
      "\nexport function neighborhood(position,enabled,onSocial,onTraffic,observeCrop,currentScope=()=>null){\n let socialAt,cropFrame=null,cropRoom='';\n",
      "\n// Transport continuity only, not a vehicle-position receipt. The original\n// owner accepts at most a five-second moving sample interval. Stop new\n// movement before that limit and keep an interrupted interval sticky even\n// when a delayed HTTP success cannot prove that registeredMotion advanced.\nexport function createRegisteredVehicleTransport(now=()=>performance.now(),limit=3500){\n let last=null;\n const age=(scope,at)=>last?.scope===scope&&Number.isFinite(at)&&at>=last.sent?at-last.sent:Infinity;\n return {\n  accepted(scope,sent){\n   const at=now();\n   if(!scope||!Number.isFinite(sent)||!Number.isFinite(at)||at<sent||last?.scope===scope&&sent<last.sent)return;\n   const interrupted=at-sent>=limit||last?.scope===scope&&(last.interrupted||sent-last.sent>=limit);\n   last={scope,sent,interrupted:!!interrupted};\n  },\n  interrupted(scope){\n   if(age(scope,now())>=limit){if(last?.scope===scope)last.interrupted=true;return true}\n   return last.interrupted;\n  },\n  // Only called after the existing original owner has already been checked\n  // and the same-position transport anchor has been requested successfully.\n  clear(scope){\n   if(age(scope,now())>=limit)return false;\n   last.interrupted=false;return true\n  }\n };\n}\nexport function neighborhood(position,enabled,onSocial,onTraffic,observeCrop,currentScope=()=>null){\n const registeredVehicleTransport=createRegisteredVehicleTransport();\n let socialAt,cropFrame=null,cropRoom='';\n"
    ],
    [
      "   active=!result.paused;alias=nextAlias;\n   lastWalkingVehicle=!!sample.vehicle;\n",
      "   active=!result.paused;alias=nextAlias;\n   if(active&&sample.vehicle&&sample.parkingDriving===true)registeredVehicleTransport.accepted(scope,sent);\n   lastWalkingVehicle=!!sample.vehicle;\n"
    ],
    [
      "refresh,walkingFresh,confirmedFooting,confirmCurrentPosition,",
      "refresh,walkingFresh,confirmedFooting,confirmCurrentPosition,registeredVehicleTransportInterrupted:()=>registeredVehicleTransport.interrupted(currentScope()),clearRegisteredVehicleTransportGap:()=>registeredVehicleTransport.clear(currentScope()),"
    ]
  ]
};
const sha=x=>createHash('sha256').update(x,'utf8').digest('hex');
function exact(s,a,b){if(s.split(a).length!==2)throw Error('Unique original anchor missing');return s.replace(a,b)}
export function prepareAsset(name,original){
 const target=expected.out[name],pairs=patches[name];
 if(!target||sha(original)!==target.base)throw Error('Unverified asset: '+name);
 let s=original;for(const[a,b]of pairs)s=exact(s,a,b);
 if(sha(s)!==target.newHash)throw Error('Unexpected candidate '+name);
 let reverse=s;for(const[a,b]of [...pairs].reverse())reverse=exact(reverse,b,a);
 if(reverse!==original)throw Error('Inverse failed '+name);
 return s
}
function extract(source,name){
 const marker=JSON.stringify(name)+':"';
 if(source.split(marker).length!==2)throw Error('Unexpected unique embedded asset '+name);
 const start=source.indexOf(marker),i=start+marker.length,j=source.indexOf('"',i);
 const token=source.slice(start,j+1),raw=gunzipSync(Buffer.from(source.slice(i,j),'base64')).toString('utf8');
 return {token,raw};
}
function encoded(name,source){return JSON.stringify(name)+':'+JSON.stringify(gzipSync(source,{level:9}).toString('base64'))}
export function prepareMapEntry(entry,worker){
 if(sha(entry)!==expected.entry||sha(worker)!==expected.worker)throw Error('Unverified original modules');
 const city=extract(entry,'/city2d.js'),online=extract(worker,'/city2d-online.js');
 if(entry.includes('"/city2d-online.js":"')||entry.lastIndexOf('"patched":{',entry.indexOf(city.token))<0)
  throw Error('Unexpected reviewed static overlay');
 const results={
  '/city2d.js':{original:city.raw,candidate:prepareAsset('/city2d.js',city.raw)},
  '/city2d-online.js':{original:online.raw,candidate:prepareAsset('/city2d-online.js',online.raw)}
 };
 const blob=encoded('/city2d.js',results['/city2d.js'].candidate)+','+encoded('/city2d-online.js',results['/city2d-online.js'].candidate);
 const prepared=exact(entry,city.token,blob);
 if(exact(prepared,blob,city.token)!==entry)throw Error('Module inverse failed');
 return {prepared,results,originalEntry:entry,workerUnchanged:worker};
}
