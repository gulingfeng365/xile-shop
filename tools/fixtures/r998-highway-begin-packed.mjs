// Exact R998 deployed nationwide map embedded asset preparation; no network
// or upload. Use only with the current verified map entry. This changes
// the two payloads, not any deployment metadata.
import {createHash} from 'node:crypto';
import {gunzipSync,gzipSync} from 'node:zlib';
const expected={"entry":"a3204caa3e1e1fe7b7431aeec4fb20940e91dab9e05ccb9681b754715e0d3aea","city":{"original":"dfd7b2cb2c33a9c4f9e72b58b98701338bc5c3a746cc27dc284939390b546d12","candidate":"1d07eba003421f234ae9376793f26ecb1b75ae4fb621a2dd23c39f67bc69098b"},"society":{"original":"7e941992af766a1b77112831dcb4b3d9c5dcb528cc77e695f03cc215fbbe6d60","candidate":"2148870b5501d18d829ff55dda0b894937858cf2bb2350fe090f4d201dbb2464"}};
export const cityPatches=[
  [
    "if(registeredParkAwaitingCurrent()||registeredDepartureAwaitingCurrent()||car&&registeredParkingPending){throttle=0;return}",
    "if(highwayStartHeld()||registeredParkAwaitingCurrent()||registeredDepartureAwaitingCurrent()||car&&registeredParkingPending){throttle=0;return}"
  ],
  [
    "let nextRegisteredRoad=null;\nasync function beginRoad",
    "let nextRegisteredRoad=null,highwayStartPending=null;\nfunction highwayStartHeld(){return !!(highwayStartPending&&car&&drivingRegistered===highwayStartPending.key)}\nfunction currentHighwayStart(hold){\n return hold&&highwayStartPending===hold&&car&&!roadTrip&&drivingRegistered===hold.key&&\n  hold.scope===society?.visualReturnScope()&&!society.sessionRejected()&&\n  x===hold.x&&y===hold.y&&bodyYaw===hold.angle\n}\nfunction highwayStartIdentity(snapshot,hold,read=false){\n const me=snapshot?.me,generation=me?.generation??snapshot?.life?.generation;\n return !!(me&&me.cid===hold.cid&&generation===hold.generation&&\n  (read?snapshot.visualReturnScope===hold.scope:snapshot.visualReturnScope==null||snapshot.visualReturnScope===hold.scope))\n}\nfunction highwayStartClaim(route,finish,destination,expressId,key){\n const snapshot=society?.tradeSnapshot(),me=snapshot?.me,scope=society?.visualReturnScope(),generation=me?.generation??snapshot?.life?.generation;\n if(!scope||snapshot?.visualReturnScope!==scope||typeof me?.cid!=='string'||!me.cid||!Number.isSafeInteger(generation)||generation<1||\n   me.highwayJourney||![x,y,bodyYaw,route?.at,route?.side].every(Number.isFinite)||key!==drivingRegistered||\n   !reviewedMapIdentityReady()||society.sessionRejected())return null;\n return {scope,cid:me.cid,generation,key,request:crypto.randomUUID(),x,y,angle:bodyYaw,route,finish,destination,expressId:expressId??null}\n}\nfunction highwayStartReceipt(snapshot,hold,read=false){\n const j=snapshot?.me?.highwayJourney;\n if(!currentHighwayStart(hold)||!highwayStartIdentity(snapshot,hold,read)||!j||j.id!==hold.request||j.scope!==hold.scope||j.vehicle!==hold.key||\n   j.x!==Math.round(hold.x)||j.y!==Math.round(hold.y)||j.to!==hold.destination||(j.expressId??null)!==hold.expressId||\n   !Number.isFinite(j.entryAt)||Math.abs(j.entryAt-hold.route.at)>=1||j.at!==j.entryAt||j.side!==hold.route.side||\n   !Number.isSafeInteger(j.last)||j.last<0||!Array.isArray(j.paid)||j.paid.length||j.speed!==0||j.etc!==false)return null;\n const p=hold.route.point(j.at,j.side);\n return p&&[p.x,p.y,p.heading].every(Number.isFinite)&&Math.hypot(p.x-hold.x,p.y-hold.y)<=65?j:null\n}\nfunction highwayStartPanel(hold){\n if(!currentHighwayStart(hold)||$('highwayStartReceiptPanel'))return;\n const box=document.createElement('aside');box.id='highwayStartReceiptPanel';box.style.cssText='position:fixed;top:19%;left:50%;transform:translateX(-50%);width:min(310px,84vw);padding:14px;background:#103e40;color:white;z-index:2000;text-align:center';\n const copy=document.createElement('p');copy.textContent='正式驶入道路的结果尚未核实，车辆暂停原入口，不会自动重复申请。';\n box.append(copy,button('只读核对驶入结果',()=>{void readHighwayStart(hold)}));worldViewport.append(box)\n}\nfunction releaseHighwayStart(hold){\n if(!currentHighwayStart(hold))return false;\n highwayStartPending=null;roadPosting=false;$('highwayStartReceiptPanel')?.remove();return true\n}\nfunction completeHighwayStart(hold,journey,recovered=false){\n if(!releaseHighwayStart(hold))return false;\n const route=hold.route;\n route.official=true;route.journey=journey.id;route.etc=journey.etc;route.issue=()=>false;\n route.at=journey.at;route.entryAt=journey.entryAt;route.side=journey.side;route.lastCheckpoint=performance.now();\n activateHighway(route,hold.finish);\n if(recovered){\n  const p=route.point(route.at,route.side);[x,y]=[p.x,p.y];heading=bodyYaw=p.heading;\n  tell('已核对原申请，车辆位于正式道路入口。');\n  // Re-anchor the existing road's clock at the same verified entrance before\n  // any changed driving sample, never repeat the original begin.\n  void syncHighway(route)\n }\n return true\n}\nasync function readHighwayStart(hold=highwayStartPending){\n if(roadPosting||!currentHighwayStart(hold))return false;\n roadPosting=true;\n try{\n  const fresh=await society.refreshResidents();\n  if(!currentHighwayStart(hold)||!highwayStartIdentity(fresh,hold,true))return false;\n  const journey=highwayStartReceipt(fresh,hold,true);\n  if(journey)return completeHighwayStart(hold,journey,true);\n  if(hold.refused&&!fresh.me.highwayJourney){\n   const message=hold.error||'正式驶入申请未获准，车辆仍在原合法入口。';\n   if(releaseHighwayStart(hold)){tell(message);return true}\n  }\n  tell('原驶入申请结果还未核实。车辆暂停，未重复提交。');return false\n }catch{if(currentHighwayStart(hold))tell('正式记录暂不可读，车辆暂停，未重复提交。');return false}\n finally{if(highwayStartPending===hold)roadPosting=false}\n}\nasync function beginRoad"
  ],
  [
    "if(!national||indoor()||bridgeRide||cab||roadTrip)return;\n const route=motorway",
    "if(!national||indoor()||bridgeRide||cab||roadTrip||roadPosting||highwayStartPending)return;\n const route=motorway"
  ],
  [
    "roadPosting=true;\n  try{\n   await online.refresh();\n   const reply=await society.compete({type:'highwayJourney',op:'begin',vehicle:key,to:destination,expressId,at:route.at,etc:false});\n   const journey=reply?.me?.highwayJourney;\n   if(!journey){tell(reply?.error||'正式城际行程未建立。');return}\n   route.official=true;route.journey=journey.id;route.etc=journey.etc;route.issue=()=>false;\n   route.at=journey.at;route.entryAt=journey.entryAt;route.side=journey.side;route.lastCheckpoint=performance.now()\n  }finally{roadPosting=false}",
    "const hold=highwayStartClaim(route,finish,destination,expressId,key);\n  if(!hold){tell('当前原角色、行程和车辆未核实；未申请驶入正式道路。');return}\n  highwayStartPending=hold;roadPosting=true;clearInput();throttle=0;\n  let sent=false;\n  try{\n   const present=await online.refresh();\n   if(!currentHighwayStart(hold))return;\n   if(present!==true){if(releaseHighwayStart(hold))tell('实际入口位置暂未同步，未提交驶入申请。');return}\n   sent=true;\n   const reply=await society.compete({type:'highwayJourney',op:'begin',request:hold.request,vehicle:key,to:destination,expressId,at:route.at,etc:false});\n   if(!currentHighwayStart(hold))return;\n   const journey=highwayStartReceipt(reply,hold);\n   if(journey){completeHighwayStart(hold,journey);return}\n   hold.refused=reply?.commandOutcome==='rejected'&&reply.error!=='已有城际行程，请先恢复';hold.error=reply?.error;\n  }catch{\n   if(currentHighwayStart(hold)&&!sent){if(releaseHighwayStart(hold))tell('实际入口尚未同步，未提交驶入申请。');return}\n  }finally{if(highwayStartPending===hold)roadPosting=false}\n  if(currentHighwayStart(hold)){highwayStartPanel(hold);void readHighwayStart(hold)}\n  return"
  ],
  [
    "function setCar(on,direction=0,revoked=false,confirmed=false,verifiedExit=null){\n if(!on&&!revoked&&registeredDepartureAwaitingCurrent())",
    "function setCar(on,direction=0,revoked=false,confirmed=false,verifiedExit=null){\n if(!on&&!revoked&&highwayStartHeld()){void readHighwayStart();return}\n if(!on&&!revoked&&registeredDepartureAwaitingCurrent())"
  ],
  [
    "if(highwayStartHeld()||registeredParkAwaitingCurrent()||registeredDepartureAwaitingCurrent()||car&&registeredParkingPending){throttle=0;return}",
    "if(highwayStartHeld()){throttle=0;if(!document.hidden&&!roadPosting)highwayStartPanel(highwayStartPending);return}\n  if(registeredParkAwaitingCurrent()||registeredDepartureAwaitingCurrent()||car&&registeredParkingPending){throttle=0;return}"
  ],
  [
    "hold.scope===society?.visualReturnScope()&&!society.sessionRejected()&&",
    "hold.scope===society?.visualReturnScope()&&!society.sessionRejected()&&!document.hidden&&"
  ],
  [
    "me.highwayJourney||![x,y,bodyYaw,route?.at,route?.side].every(Number.isFinite)||key!==drivingRegistered||",
    "me.highwayJourney||document.hidden||![x,y,bodyYaw,route?.at,route?.side].every(Number.isFinite)||key!==drivingRegistered||"
  ],
  [
    "return {scope,cid:me.cid,generation,key,request:crypto.randomUUID(),x,y,angle:bodyYaw,route,finish,destination,expressId:expressId??null}",
    "return {scope,cid:me.cid,generation,key,request:crypto.randomUUID(),x,y,angle:bodyYaw,route,finish,destination,expressId:expressId??null,notSent:true}"
  ],
  [
    "if(hold.refused&&!fresh.me.highwayJourney){\n   const message=hold.error||'正式驶入申请未获准，车辆仍在原合法入口。';",
    "if((hold.refused||hold.notSent)&&!fresh.me.highwayJourney){\n   const message=hold.notSent?'原驶入申请未提交，车辆仍在原合法入口。':hold.error||'正式驶入申请未获准，车辆仍在原合法入口。';"
  ],
  [
    "sent=true;\n   const reply=await society.compete({type:'highwayJourney',op:'begin'",
    "sent=true;hold.notSent=false;\n   const reply=await society.compete({type:'highwayJourney',op:'begin'"
  ],
  [
    "return {scope,cid:me.cid,generation,key,request:crypto.randomUUID(),x,y,angle:bodyYaw,route,finish,destination,expressId:expressId??null,notSent:true}",
    "const request=crypto.randomUUID();\n if(society.highwayBeginRequestId?.({type:'highwayJourney',op:'begin',request})!==request)return null;\n return {scope,cid:me.cid,generation,key,request,x,y,angle:bodyYaw,route,finish,destination,expressId:expressId??null,notSent:true}"
  ],
  [
    "const hold=highwayStartClaim(route,finish,destination,expressId,key);\n  if(!hold)",
    "if(typeof society?.highwayBeginRequestId!=='function'){tell('正式道路连接版本尚未同步。请刷新页面，未提交驶入申请。');return}\n  const hold=highwayStartClaim(route,finish,destination,expressId,key);\n  if(!hold)"
  ]
];
export const societyPatches=[
  [
    "'请先核对正式车辆及当前角色','请驾驶实际车辆到现场，等待位置同步','已有城际行程，请先恢复',",
    "'请先核对正式车辆及当前角色','请驾驶实际车辆到现场，等待位置同步','已有城际行程，请先恢复',\n '无效城际路线','没有有效道路','当前车型没有核实道路尺寸','请到已核实的真实高速入口',"
  ],
  [
    "function societyCommandFailure(command,error,rejected=false){",
    "// An original highway begin may carry this one locally generated request\n// identifier so a later owner read can verify that very action, not another\n// tab's journey. All other ordinary request IDs retain their old generation.\nexport function highwayBeginRequestId(command){\n return command?.type==='highwayJourney'&&command.op==='begin'&&typeof command.request==='string'&&\n  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(command.request)?command.request:null\n}\nfunction societyCommandFailure(command,error,rejected=false){"
  ],
  [
    "request:command.type==='stride'?command.request??crypto.randomUUID():crypto.randomUUID()",
    "request:command.type==='stride'?command.request??crypto.randomUUID():highwayBeginRequestId(command)??crypto.randomUUID()"
  ],
  [
    "},compete:a=>!a&&busy?null:sync(a),canDrive,street:incident.street",
    "},highwayBeginRequestId,compete:a=>!a&&busy?null:sync(a),canDrive,street:incident.street"
  ]
];
const sha=s=>createHash('sha256').update(s,'utf8').digest('hex');
function exact(s,a,b){if(s.split(a).length!==2)throw Error('Expected unique source anchor');return s.replace(a,b)}
function apply(original,patches,expectedHash){
 if(sha(original)!==expectedHash.original)throw Error('Wrong original asset');
 let s=original;for(const[a,b]of patches)s=exact(s,a,b);
 if(sha(s)!==expectedHash.candidate)throw Error('Wrong candidate asset');
 let reverse=s;for(const[a,b]of [...patches].reverse())reverse=exact(reverse,b,a);
 if(reverse!==original)throw Error('Not reversible');
 return s;
}
export function prepareCity(original){
 const importLine=original.match(/import[^\n]*?from ['"][^'"]*city2d-society\.js\?v=[^'"]+['"];?/g);
 if(importLine?.length!==1)throw Error('Exact society import not found');
 const updated=importLine[0].replace(/(city2d-society\.js\?v=[^'"]+)(['"])/,"$1-highway-begin-receipt-v1$2");
 return apply(original,cityPatches.concat([[importLine[0],updated]]),expected.city);
}
export function prepareSociety(original){return apply(original,societyPatches,expected.society)}
export function prepareMapEntry(entry){
 if(sha(entry)!==expected.entry)throw Error('Wrong original entry');
 const extract=(name)=>{const re=new RegExp(JSON.stringify(name).replace(/[.*+?^$\\{}()|[\]\\]/g,"\\$&")+':"([A-Za-z0-9+/=]+)"','g'),m=[...entry.matchAll(re)];if(m.length!==1)throw Error('Unique asset not found');return {name,b64:m[0][1],raw:gunzipSync(Buffer.from(m[0][1],'base64')).toString('utf8')}};
 const c=extract('/city2d.js'),s=extract('/city2d-society.js'),city=prepareCity(c.raw),society=prepareSociety(s.raw);
 const patched=exact(exact(entry,c.b64,gzipSync(city,{level:9}).toString('base64')),s.b64,gzipSync(society,{level:9}).toString('base64'));
 return {patched,city,society,originalEntry:entry};
}
export {expected};
