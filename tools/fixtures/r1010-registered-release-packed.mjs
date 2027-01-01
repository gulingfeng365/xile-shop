// R1010 exact actual nationwide gzip asset preparation, no deployment or network.
// Two payloads only; source text anchors and hashes, never whole live assets.
import {createHash} from 'node:crypto';
import {gunzipSync,gzipSync} from 'node:zlib';
export const expected={
  "entry": "1f67766fc86008615d9696199dcc765132e809794cca417a344c9348a9e59f76",
  "out": {
    "/city2d.js": {
      "base": "1ca3912b0440c25575074e80e4bd5a4df9e1961743746dbda031327362604ec9",
      "newHash": "9484b0c3a29f250b55dfc05d24b496003e39b17a147d4b9b598eb90bd7ee70e7",
      "reverse": "1ca3912b0440c25575074e80e4bd5a4df9e1961743746dbda031327362604ec9",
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
        1
      ]
    },
    "/city2d-society.js": {
      "base": "f47b9f780f4b80d86d996f86ef55a53f389572e5f2a8927d9cd243b33505f6bc",
      "newHash": "763b786641ef953ae1b82472de565699d30493f2e98af9c99a30462422c021a7",
      "reverse": "f47b9f780f4b80d86d996f86ef55a53f389572e5f2a8927d9cd243b33505f6bc",
      "exact": true,
      "counts": [
        1,
        1,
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
      "import {connect,createCityShopCheckout} from './city2d-society.js?v=w63owner2-r477-pop-lifecycle-host-v2-pop-market-v2-pop-retail-v1-farm-cb3541c9a1-sync-ac19345df8-stock-fe30ede898-xl32bus507-7ebf1269b533-delivery-clock-v1-xl32rail507-54fbdc7d3533-catalog-e880d65296cf-catalog-response-15b835371515-zebra-foot-4d0cf160bec8-xl32pack533-b6d4bc03fb4c-outdoorfarm-964c8762cf8d-formalpop657v3-vehicleWater-80952aa7dd34-legacyregistry667v1-formal-clinic-v1-formal-sanitation-v1-formal-household-5afbbdb25913-vehicleRescue-2b2f26ac8c27-formal600k-admission-v1-vehiclePull-aeaea2a7d9ff-municipal649v2-vehicleHaul-6f5d13d80d7b-vehicleRepair-07b6f42e965f-c38-alias-domain-v1-formal-manufacturing-evidence-v1-formal-manufacturing-lots-v1-formal-batch-freight-v1-public-services707v1-formal-economic-pressure-v1-formal-response-diagnostic-v1-rescueAuto-febf80c1c409-formal-income-v1-formal-workforce-capacity-v1-workforce-guard-v2-physical-sites-v1-clinic-availability-v1-obliqueCross1340-development-order-v1-highway-begin-receipt-v1';",
      "import * as societyModule from './city2d-society.js?v=w63owner2-r477-pop-lifecycle-host-v2-pop-market-v2-pop-retail-v1-farm-cb3541c9a1-sync-ac19345df8-stock-fe30ede898-xl32bus507-7ebf1269b533-delivery-clock-v1-xl32rail507-54fbdc7d3533-catalog-e880d65296cf-catalog-response-15b835371515-zebra-foot-4d0cf160bec8-xl32pack533-b6d4bc03fb4c-outdoorfarm-964c8762cf8d-formalpop657v3-vehicleWater-80952aa7dd34-legacyregistry667v1-formal-clinic-v1-formal-sanitation-v1-formal-household-5afbbdb25913-vehicleRescue-2b2f26ac8c27-formal600k-admission-v1-vehiclePull-aeaea2a7d9ff-municipal649v2-vehicleHaul-6f5d13d80d7b-vehicleRepair-07b6f42e965f-c38-alias-domain-v1-formal-manufacturing-evidence-v1-formal-manufacturing-lots-v1-formal-batch-freight-v1-public-services707v1-formal-economic-pressure-v1-formal-response-diagnostic-v1-rescueAuto-febf80c1c409-formal-income-v1-formal-workforce-capacity-v1-workforce-guard-v2-physical-sites-v1-clinic-availability-v1-obliqueCross1340-development-order-v1-highway-begin-receipt-v1-registered-release-ground-v1';\nconst {connect,createCityShopCheckout}=societyModule;"
    ],
    [
      "const rebuildBinding=world63OwnerPlay&&national&&document.getElementById('nationalMapBinding');\nasync function loadRebuild(){\n try{\n  const binding=JSON.parse(rebuildBinding.textContent);\n",
      "const rebuildBinding=world63OwnerPlay&&national&&document.getElementById('nationalMapBinding');\nasync function loadRebuild(){\n if(typeof societyModule.registeredVehicleReleaseReason!=='function'){\n  const note=document.getElementById('world63LoadingText');\n  if(note)note.textContent='车辆交易与地图版本需要同步，请刷新页面。原存档及车辆记录均保留。';\n  throw Error('registered vehicle release gate not loaded');\n }\n try{\n  const binding=JSON.parse(rebuildBinding.textContent);\n"
    ],
    [
      "function reviewedVehiclePresenceAllowed(){\n if(!rebuilt)return true;\n if(!reviewedMapIdentityReady())return false;\n if(mapEntryPainted)return true;\n",
      "function reviewedVehiclePresenceAllowed(){\n if(!rebuilt)return true;\n if(registeredExternalRelease)return false;\n if(!reviewedMapIdentityReady())return false;\n if(mapEntryPainted)return true;\n"
    ],
    [
      " retireMapPickOutsideStreet();\n if(reviewedScopeFrame(t))return;\n if(reviewedFrontageFrame(t))return;\n preparePrivateMotion();prepareFormalEncounter();\n",
      " retireMapPickOutsideStreet();\n if(reviewedScopeFrame(t))return;\n if(reviewedRegisteredReleaseFrame(t))return;\n if(reviewedFrontageFrame(t))return;\n preparePrivateMotion();prepareFormalEncounter();\n"
    ],
    [
      "let registeredPickupAwaiting=null;\nlet registeredFootMode=false,registeredFootPending=false,registeredFootLast=0;\nlet registeredParkAwaiting=null;\nfunction registeredParkAwaitingCurrent(){\n return !!(car&&registeredParkAwaiting&&registeredParkAwaiting.key===drivingRegistered&&registeredParkAwaiting.scope===society?.visualReturnScope());\n",
      "let registeredPickupAwaiting=null;\nlet registeredFootMode=false,registeredFootPending=false,registeredFootLast=0;\nlet registeredParkAwaiting=null,registeredExternalRelease=null;\nfunction localRegisteredReleaseBlocked(title){\n if(!rebuilt||rebuilt.managed||!world63OwnerPlay)return false;\n const key=JSON.stringify([title.city,title.model,title.purchased,title.plate,title.rentedUntil??null]);\n if(registeredExternalRelease||!mapEntryPainted||!reviewedMapIdentityReady())return true;\n return !!(car&&drivingRegistered===key||\n  registeredParked?.key===key&&(registeredPickupPending||registeredParkingPending||registeredParkAwaiting));\n}\nfunction holdReviewedRegisteredRelease(key){\n if(registeredExternalRelease)return;\n registeredExternalRelease={key,scope:rebuilt.session.scope};\n throttle=wheelTurn=0;stop();clearInput();setWaypoint(null);\n holdRebuildFrame('原登记车辆已不再可驾驶，尚无合法下车位置回执。已暂停，未改动脚点。');\n}\nfunction reviewedRegisteredReleaseFrame(t){\n const hold=registeredExternalRelease;\n if(!hold)return false;\n const q=verifiedOrdinaryDrive(society?.tradeSnapshot(),hold.scope,i=>society.canDrive(i));\n if(reviewedMapIdentityReady()&&car&&q?.title.key===hold.key&&drivingRegistered===hold.key&&\n    atOrdinaryDrive(q,{x,y,angle:bodyYaw})){\n  // An exact same-life, same-title, same-pose original owner read can\n  // release an interrupted view. Nothing else invents a new ground point.\n  registeredParked={...q.title,scope:hold.scope,spot:{x,y,heading:bodyYaw}};\n  registeredParkingReady=hold.key;registeredExternalRelease=null;\n  $('registeredExternalReleaseRetry')?.remove();\n  if($('world63LoadingText')?.dataset.waiting==='position-fault'){\n   delete $('world63LoadingText').dataset.waiting;$('world63Loading')?.setAttribute('hidden','');\n   document.body.removeAttribute('data-world63-map-loading');canvas.parentElement.removeAttribute('aria-busy');\n  }\n  clearInput();throttle=0;last=t;syncVehiclePlate();return false\n }\n if(!document.body.hasAttribute('data-world63-map-loading'))\n  holdRebuildFrame('原登记车辆已不再可驾驶，尚无合法下车位置回执。已暂停，未改动脚点。');\n const note=$('world63LoadingText');\n if(note&&!$('registeredExternalReleaseRetry')){\n  const control=button('重新连接，读取正式存档位置',()=>location.reload());\n  control.id='registeredExternalReleaseRetry';note.after(control);\n }\n clearInput();throttle=0;last=t;queueMainFrame();return true\n}\nfunction registeredParkAwaitingCurrent(){\n return !!(car&&registeredParkAwaiting&&registeredParkAwaiting.key===drivingRegistered&&registeredParkAwaiting.scope===society?.visualReturnScope());\n"
    ],
    [
      "}\nfunction setCar(on,direction=0,revoked=false,confirmed=false,verifiedExit=null){\n if(!on&&!revoked&&highwayStartHeld()){void readHighwayStart();return}\n if(!on&&!revoked&&registeredDepartureAwaitingCurrent()){void retryRegisteredDepartureRead();return}\n",
      "}\nfunction setCar(on,direction=0,revoked=false,confirmed=false,verifiedExit=null){\n if(registeredExternalRelease)return;\n if(!on&&!revoked&&highwayStartHeld()){void readHighwayStart();return}\n if(!on&&!revoked&&registeredDepartureAwaitingCurrent()){void retryRegisteredDepartureRead();return}\n"
    ],
    [
      "    }\n   }else if(registeredTitle(registeredParked.model)?.key!==registeredParked.key){\n    if(car&&drivingRegistered)setCar(false,0,true,true);\n    parkedLocations.drop(registeredParked.scope,registeredParked.key);\n    registeredParked=null;\n",
      "    }\n   }else if(registeredTitle(registeredParked.model)?.key!==registeredParked.key){\n    if(car&&drivingRegistered){\n     if(rebuilt&&!rebuilt.managed&&registeredParked.key===drivingRegistered&&registeredParked.scope===rebuilt.session.scope)holdReviewedRegisteredRelease(drivingRegistered);\n     else setCar(false,0,true,true);\n    }\n    parkedLocations.drop(registeredParked.scope,registeredParked.key);\n    registeredParked=null;\n"
    ],
    [
      "   }\n  }\n  if(car&&!society.canDrive(garage.selected)){\n   setCar(false,0,true);\n   garage.parked=null;garage.selected=0;garage.paint=paintFor(garage,0);saveBook();\n",
      "   }\n  }\n  if(car&&!registeredExternalRelease&&!society.canDrive(garage.selected)){\n   setCar(false,0,true);\n   garage.parked=null;garage.selected=0;garage.paint=paintFor(garage,0);saveBook();\n"
    ],
    [
      " const first=residentialUnits(lot).next().value;\n return first?{...first,name:lot.name}:null\n});\nfor(const dialog of document.querySelectorAll('dialog'))bindDialogDismiss(dialog);\naddEventListener('pageshow',()=>{\n",
      " const first=residentialUnits(lot).next().value;\n return first?{...first,name:lot.name}:null\n},localRegisteredReleaseBlocked);\nfor(const dialog of document.querySelectorAll('dialog'))bindDialogDismiss(dialog);\naddEventListener('pageshow',()=>{\n"
    ]
  ],
  "/city2d-society.js": [
    [
      "export function connect(travel,clear,syncMap,online,dispatchCar,cab,resumeOuting,localCity,follow,unitAt){",
      "// Removing a title while its original parking trip is still open destroys\n// the only legal source for the reviewed map's down-car handoff. This is\n// a UI sequencing gate, not a new rental/sale rule or financial operation.\nexport function registeredVehicleReleaseReason(snapshot,command,localReleaseBlocked){\n const title=snapshot?.me?.caravan;\n if(!title||!['returnCar','sellCar'].includes(command?.type)||command.plate!==title.plate)return null;\n // A conventional park is not available after the original owner has\n // revoked eligibility. Preserve original expiry/repair/rescue return\n // rights instead of making the original car permanently unreturnable.\n const expiry=title.rentedUntil??title.insuredUntil,water=title.waterIncident,clock=readPublicClock(snapshot.trafficClock);\n if(specialPermit(title.model)||title.condition===0||water&&(['wading','stalled','rescue-requested'].includes(water.stage)||water.recoveryDeparturePending)||\n    Number.isSafeInteger(clock?.worldMs)&&Number.isSafeInteger(expiry)&&expiry<=clock.worldMs)return null;\n if(title.vehicleParking?.status==='driving'||localReleaseBlocked?.(title)===true)\n  return '请先停稳，并完成正式停车和下车位置核对，再办理还车或转让。当前未提交交易。';\n if(typeof localReleaseBlocked!=='function'&&title.vehicleParking?.footHead)\n  return '车辆停车位置门禁需要更新，请刷新页面后再办理还车或转让。当前未提交交易。';\n return null;\n}\nexport function connect(travel,clear,syncMap,online,dispatchCar,cab,resumeOuting,localCity,follow,unitAt,localReleaseBlocked){"
    ],
    [
      "    if(rental)action(intro,'还车，不退当日租金','returnCar',{plate:car.plate});",
      "    const releaseReason=world63OwnerPlay&&registeredVehicleReleaseReason(data,{type:rental?'returnCar':'sellCar',plate:car.plate},localReleaseBlocked);\n    if(releaseReason)el(intro,'p',releaseReason);\n    else if(world63OwnerPlay&&car.vehicleParking?.status==='driving'&&((rental?car.rentedUntil:car.insuredUntil)<=readPublicClock(data.trafficClock)?.worldMs||car.condition===0))\n     el(intro,'p','原车辆已经不可正常办理停车。按既有规则还车或转让不会产生新的下车位置；地图只能重新核对原正式存档。');\n    if(rental)action(intro,'还车，不退当日租金','returnCar',{plate:car.plate},!!releaseReason);"
    ],
    [
      "      action(intro,'确认转让 '+yuan(minimum),'sellCar',{plate:car.plate,minimum});",
      "      action(intro,'确认转让 '+yuan(minimum),'sellCar',{plate:car.plate,minimum},!!releaseReason);"
    ],
    [
      "     }else button(intro,'转让收回 '+yuan(minimum),()=>{offer=car.plate;render()});",
      "     }else button(intro,'转让收回 '+yuan(minimum),()=>{offer=car.plate;render()},!!releaseReason);"
    ],
    [
      "  if(world63ReadOnly&&command)return societyCommandFailure(command,'全国地图目前只读，未提交操作。',true);",
      "  if(world63ReadOnly&&command)return societyCommandFailure(command,'全国地图目前只读，未提交操作。',true);\n  const releaseReason=world63OwnerPlay&&registeredVehicleReleaseReason(data,command,localReleaseBlocked);\n  if(releaseReason){notice.textContent=releaseReason;return societyCommandFailure(command,releaseReason,true)}"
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
export function prepareMapEntry(entry){
 if(sha(entry)!==expected.entry)throw Error('Unverified original entry');
 let prepared=entry;const results={};
 for(const name of Object.keys(patches)){
  const pattern=new RegExp(JSON.stringify(name).replace(/[.*+?^$\\{}()|[\]\\]/g,"\\$&")+':"([A-Za-z0-9+/=]+)"','g'),matches=[...entry.matchAll(pattern)];
  if(matches.length!==1)throw Error('Unexpected embedded asset '+name);
  const b64=matches[0][1],raw=gunzipSync(Buffer.from(b64,'base64')).toString('utf8');
  const candidate=prepareAsset(name,raw);results[name]={original:raw,candidate};
  prepared=exact(prepared,b64,gzipSync(candidate,{level:9}).toString('base64'));
 }
 return {prepared,results,originalEntry:entry}
}

