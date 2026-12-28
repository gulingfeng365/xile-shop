// Pure domain guard for a separately approved short-lived QA1 helmet check.
// No HTTP entry, login, account registration, data write or receipt creation.
// The actual authenticated owner and native world CAS must mint the capability,
// re-evaluate the guard on the current role, and run the existing armory action.
import {armorTiers} from '../../site/city2d-gear-catalog.js';
import {sceneVitals} from './player-scene-condition.mjs';

export const qaHelmetAuthority=Symbol('QA1 ordinary protective helmet domain authorization');
const item=armorTiers['helmet-lv1'],model=item.id;
const host='qa1.xn--fjqs1p.shop',maxWindow=5*60*1000;
const own=(o,k)=>Object.hasOwn(o,k);
const plain=o=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&
 (Object.getPrototypeOf(o)===Object.prototype||Object.getPrototypeOf(o)===null);
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const text=s=>typeof s==='string'&&s.length>0&&s.length<=160&&s.trim()===s;
const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
const exact=(o,keys)=>plain(o)&&Object.keys(o).length===keys.length&&keys.every(k=>own(o,k));
const clone=o=>JSON.parse(JSON.stringify(o));
const stable=o=>JSON.stringify(o,(_key,value)=>plain(value)?Object.fromEntries(Object.keys(value).sort().map(k=>[k,value[k]])):value);
const same=(a,b)=>stable(a)===stable(b);
const denied=reason=>({ok:false,reason});
const phases=['issue','stow','reequip'],ops=['issue','stow','issue'];
const staged=new WeakMap();
const helmetRecord=()=>({key:model,max:item.max,durability:item.max,slot:item.slot,level:item.level});
const neutralArmory=()=>({items:{},parts:0,selected:null,reputation:100,records:[],
 ammo:0,ammoByType:{},gear:{owned:{},worn:{}}});
const validGrant=(g,now)=>exact(g,['startsAt','expiresAt','actor','scene','phase','requests','allowEmptyInitialization','allowPassiveUnassignedCall','passiveCallHash'])&&
 nat(now)&&nat(g.startsAt)&&nat(g.expiresAt)&&g.startsAt<=now&&now<g.expiresAt&&g.expiresAt-g.startsAt<=maxWindow&&
 exact(g.actor,['host','uid','cid','generation'])&&g.actor.host===host&&text(g.actor.uid)&&text(g.actor.cid)&&
 nat(g.actor.generation)&&g.actor.generation>=1&&
 exact(g.scene,['room','x','y','radius'])&&g.scene.room==='street'&&Number.isSafeInteger(g.scene.x)&&
 Number.isSafeInteger(g.scene.y)&&nat(g.scene.radius)&&g.scene.radius<=32&&phases.includes(g.phase)&&typeof g.allowEmptyInitialization==='boolean'&&
 (!g.allowEmptyInitialization||g.phase==='issue')&&typeof g.allowPassiveUnassignedCall==='boolean'&&
 (g.allowPassiveUnassignedCall?typeof g.passiveCallHash==='string'&&/^[a-f0-9]{64}$/.test(g.passiveCallHash):g.passiveCallHash===null)&&
 exact(g.requests,phases)&&Object.values(g.requests).every(uuid)&&
 new Set(Object.values(g.requests).map(x=>x.toLowerCase())).size===3;
const commandFor=(g,step)=>({type:'armory',op:ops[step],model,request:g.requests[phases[step]]});
function validReceipt(r,g,step,version,worldMs){
 const command=commandFor(g,step);
 return exact(r,['actor','request_id','command','delta','version','world_ms'])&&r.actor===g.actor.uid&&r.request_id===command.request&&r.command===JSON.stringify(command)&&
 r.delta===0&&nat(r.version)&&r.version>0&&r.version<=version&&nat(r.world_ms)&&r.world_ms<=worldMs;
}
function receiptSequence(receipts,g,step,version,worldMs){
 if(!exact(receipts,phases))return false;
 let prior=null;
 for(let i=0;i<phases.length;i++){
  const row=receipts[phases[i]];
  if(i<step&&row==null||i>step&&row!==null)return false;
  if(row!==null){
   if(!validReceipt(row,g,i,version,worldMs)||prior&&(row.version<=prior.version||row.world_ms<prior.world_ms))return false;
   prior=row;
  }
 }
 return true;
}
const overrideFields=['ride','railJourney','metro2Journey','busRide','tram','serverDrive','coastRide',
 'incident','combatKnockdown','combatInjuredAt','combatRecoverAt','waterRescue','lakeExposure','sceneHazard','privatePoliceService','policeDispatch','policeReturn','policeTrace'];
// Only the unassigned original report is passive. The outer authenticated
// grant separately verifies the actual canonical call SHA at every CAS.
// This pure predicate never supplies or interprets that hash as authority.
function passiveCallAllowed(p,g,worldMs){
 if(p.work?.policeDispatch!=null||p.work?.policeReturn!=null||p.work?.policeTrace!=null||p.work?.privatePoliceService!=null)return false;
 const c=p.policeCall;
 if(!g.allowPassiveUnassignedCall)return c==null;
 return exact(c,['at','kind','status','location','subjectScope','number'])&&c.kind==='help'&&c.status==='awaiting-review'&&
  nat(c.at)&&c.at>0&&c.at<=worldMs&&nat(c.number)&&c.number>0&&
  Array.isArray(c.subjectScope)&&c.subjectScope.length===2&&c.subjectScope[0]===g.actor.generation&&c.subjectScope[1]===g.actor.cid&&
  exact(c.location,['room','x','y'])&&text(c.location.room)&&Number.isSafeInteger(c.location.x)&&Number.isSafeInteger(c.location.y);
}
function quiescent(p,g,uid,worldMs){
 if(!plain(p)||uid!==g.actor.uid||p.cid!==g.actor.cid||p.generation!==g.actor.generation||
  p.deceased||p.suspended||p.lifeStatus!=null&&!['active','alive'].includes(p.lifeStatus)||
  overrideFields.some(k=>own(p,k)&&p[k]!==null&&p[k]!==undefined)||!passiveCallAllowed(p,g,worldMs)||
  p.armory?.case!=null||p.armory?.selected!=null||p.effort?.running===true||
  !plain(p.bag)||!plain(p.xp)||!Number.isFinite(p.energy)||p.energy<0||p.energy>100||!Array.isArray(p.history))return false;
 // The existing domain's default health/natural shield remains dynamic.
 try{
  const v=sceneVitals(p);
  return Number.isFinite(v.health)&&v.health>0&&v.health<=100&&(!g.allowPassiveUnassignedCall||v.health===100)&&Number.isFinite(v.natural)&&v.natural>=0;
 }catch{return false}
}
function validContainers(p){
 const a=p.armory,v=p.vitals;
 if(a!=null){
  if(!plain(a)||!plain(a.items)||!plain(a.ammoByType)||!nat(a.parts)||!nat(a.ammo)||!Array.isArray(a.records)||
   a.gear!=null&&(!plain(a.gear)||!plain(a.gear.owned)||!plain(a.gear.worn)))return false;
 }
 if(v!=null&&(!plain(v)||v.armor!=null&&!plain(v.armor)||v.armorReserve!=null&&!plain(v.armorReserve)))return false;
 // Explicit malformed null reserve is not treated as an absent counter.
 return !(plain(v)&&own(v,'armorReserve')&&!plain(v.armorReserve));
}
function readHelmet(p){
 const v=p.vitals??{},a=p.armory??{},gear=a.gear??{},armor=v.armor??{},reserve=v.armorReserve??{};
 return {held:gear.owned?.[model],heldKey:own(gear.owned??{},model),
  head:armor.head,headKey:own(armor,'head'),reserve:reserve[model],reserveKey:own(reserve,model),
  // A legacy single-slot protection shadow is never reinterpreted by this QA test.
  legacyProtection:own(v,'protection')&&v.protection!=null||
   Object.values(gear.worn??{}).includes(model)||own(a.items??{},model)||own(p.bag??{},model)};
}
function initialHelmet(h){return !h.legacyProtection&&(!h.heldKey||h.held===0)&&!h.headKey&&!h.reserveKey}
function wornHelmet(h){return !h.legacyProtection&&h.held===1&&h.headKey&&same(h.head,helmetRecord())&&!h.reserveKey}
function stowedHelmet(h){return !h.legacyProtection&&h.held===1&&!h.headKey&&h.reserveKey&&h.reserve===item.max}
function spotFor(spot,worldMs){
 if(spot==null)return null;
 if(!plain(spot)||!text(spot.room)||!Number.isSafeInteger(spot.x)||!Number.isSafeInteger(spot.y)||
   spot.alias!=null&&typeof spot.alias!=='string')return false;
 return {room:spot.room,x:spot.x,y:spot.y,...(spot.alias===undefined?{}:{alias:spot.alias}),at:worldMs};
}

// command must be the existing owner's fixed canonical native action;
// browser request ID mapping and session/host authentication are not here.
export function stageQaHelmet({grant,uid,actor,command,receipts,worldVersion,worldMs,now,spot}={},authority){
 try{
 if(authority!==qaHelmetAuthority||!validGrant(grant,now)||!nat(worldVersion)||worldVersion===0||!nat(worldMs))return denied('scope');
 const step=phases.indexOf(grant.phase),expectedCommand=Object.freeze(commandFor(grant,step));
 if(!exact(command,['type','op','model','request'])||!same(command,expectedCommand)||
  !receiptSequence(receipts,grant,step,worldVersion,worldMs))return denied('command-or-receipt');
 if(!quiescent(actor,grant,uid,worldMs)||!validContainers(actor))return denied('role-or-container');
 const place=spotFor(spot,worldMs);
 if(!place||place.room!==grant.scene.room||Math.hypot(place.x-grant.scene.x,place.y-grant.scene.y)>grant.scene.radius)return denied('position');
 const existed=receipts[grant.phase]!==null,h=readHelmet(actor);
 if(existed){
  if(!(step===1?stowedHelmet(h):wornHelmet(h)))return denied('replay-state');
  const snapshot=clone(actor);
  const result=Object.freeze({ok:true,step:grant.phase,replay:true,command:expectedCommand,preparedActor:clone(snapshot),expectedActor:clone(snapshot)});
  staged.set(result,{expected:snapshot,replay:true});return result;
 }
 if(!(step===0?initialHelmet(h):step===1?wornHelmet(h):stowedHelmet(h)))return denied('protective-state');
 const prepared=clone(actor);
 if(prepared.armory==null){
  if(step!==0||!grant.allowEmptyInitialization)return denied('initialization-not-approved');
  // Avoid the ordinary lazy initializer's unrelated default supplies. This
  // is the only approved structural preparation, with explicitly zero stock.
  prepared.armory=neutralArmory();
 }
 if(prepared.armory.gear==null&&step!==0)return denied('missing-gear');
 // Existing lawful lazy gear remains unmodified in preparation; ordinary
 // issue itself creates the empty gear maps in this case.
 // Actual existing armory action then uses these legal empty maps. The
 // expected result is a postcondition, not a second source of game writes.
 const expected=clone(prepared),a=expected.armory,v=expected.vitals??={};
 a.gear??={owned:{},worn:{}};
 v.armor??={};
 if(place)a.lastSpot=place;
 if(step===1){
  delete v.armor.head;
  (v.armorReserve??={})[model]=item.max;
 }else{
  if(step===0)a.gear.owned[model]=1;
  v.armor.head=helmetRecord();
  if(plain(v.armorReserve)){delete v.armorReserve[model];if(!Object.keys(v.armorReserve).length)delete v.armorReserve}
 }
 expected.history.unshift(step===1?'已卸下护甲':'已穿戴'+item.name+'，耐久已计入护盾');
 expected.history.length=Math.min(12,expected.history.length);
 const result=Object.freeze({ok:true,step:grant.phase,replay:false,command:expectedCommand,preparedActor:prepared,expectedActor:clone(expected)});
 staged.set(result,{expected,replay:false});
 return result;
 }catch{return denied('malformed-state')}
}
// The actual world owner runs this BEFORE its normal native receipt/CAS.
// Any other personal field, currency change or payout refuses the whole action.
export function postValidateQaHelmet(stage,{actor,delta,payout=null}={},authority){
 try{
  const proof=authority===qaHelmetAuthority&&staged.get(stage);
  return !!proof&&delta===0&&payout==null&&plain(actor)&&same(actor,proof.expected);
 }catch{return false}
}
export function verifyQaHelmetNativeReceipt(receipt,grant,version,worldMs,authority){
 return authority===qaHelmetAuthority&&validGrant(grant,grant?.startsAt)&&nat(version)&&nat(worldMs)&&
 validReceipt(receipt,grant,phases.indexOf(grant.phase),version,worldMs);
}
