import {judgment} from './testimony.mjs';
import {statute} from './statutes.mjs';
import {seconds} from '../../site/city2d-armory.js';
import {address,layouts} from '../../site/city2d-jobs.js';
import {height,width} from '../../site/city2d-region.js';
import {confinement,detention,detentionRoom,inCustody} from '../../site/city2d-law.js';
import {duel,spendEffort} from '../../site/city2d-body.js';
import {WANTED_IMMUNITY_ID} from '../../site/city2d-gear-catalog.js';

export const freshArmory=()=>({items:{},parts:0,selected:null,reputation:100,records:[],ammo:90,ammoByType:{}});
export function hasWantedImmunity(person){
 const worn=person?.armory?.gear?.worn||{};
 return worn.immunity===WANTED_IMMUNITY_ID||Object.values(worn).includes(WANTED_IMMUNITY_ID);
}
export function clearWantedIfImmune(person){
 if(!hasWantedImmunity(person)||!person?.armory?.case)return false;
 if(inCustody(person.armory.case))return false;
 delete person.armory.case;
 return true;
}
export function lawRecord(a,now,label,loss,classification='违法'){
 a.reputation=Math.max(0,a.reputation-loss);
 a.records.unshift({at:now,label,classification});
 a.records.length=Math.min(a.records.length,24);
}
function citySeat(spot){
 const within=/^(?:district|front|post)-([0-2])-/.exec(spot.room);
 if(within)return Number(within[1]);
 if(spot.room!=='street')return 0;
 const rank=layouts.map(([[i,j]],city)=>({city,length:Math.hypot(spot.x-i*width,spot.y-j*height)}));
 return rank.sort((a,b)=>a.length-b.length)[0].city;
}
export function reportHealthIncident(s,p,spot,charge){
 const a=p.armory;
 if(hasWantedImmunity(p)&&['discharge','assault'].includes(charge?.law)){
  clearWantedIfImmune(p);
  return false;
 }
 const rule=statute(s,charge.law);
 if(!rule?.enabled)return false;
 charge={...charge,criminal:rule.classification==='犯罪'};
 const category=rule.classification;
 lawRecord(a,s.now,charge.label,charge.loss,category);
 if(inCustody(a.case))return;
 if(!a.case){
  a.case={stage:'dispatch',arrival:s.now+3*seconds,level:charge.level,room:spot.room,city:citySeat(spot),
   origin:{x:spot.x+(spot.x>90?-86:86),y:spot.y},target:{x:spot.x,y:spot.y}};
 }else a.case.level=Math.min(3,Math.max(charge.level,a.case.level+1));
 const c=a.case;
 c.city??=citySeat({room:c.room,...c.target});
 c.offences??=[];
 c.offences.push({law:charge.law,classification:category,label:charge.label,at:s.now,evidence:charge.evidence,
  revision:charge.observedRevision??(s.lawRevision||0),
  ...(Number.isSafeInteger(charge.occurredAt)&&charge.occurredAt>=0&&charge.occurredAt<=s.now?{occurredAt:charge.occurredAt}:{}),
  ...(Number.isSafeInteger(charge.propertyReturnedAt)&&charge.propertyReturnedAt>=0&&charge.propertyReturnedAt<=s.now?
   {propertyReturnedAt:charge.propertyReturnedAt}:{})});
 if(c.offences.length>16)c.offences.shift();
 if(charge.criminal){
  c.criminal=true;
  c.harm=(c.harm||0)+(charge.harm||0);
  c.severity=Math.min(11,(c.severity||0)+(charge.severity||1));
 }
 return true;
}
export function takeIntoCustody(s,p){
 const a=p.armory,c=a.case;
 a.selected=null;
 if(!c.criminal){
  c.stage='custody';c.until=s.now+(12+6*c.level)*seconds;
  lawRecord(a,s.now,'行政拘留',5*c.level,'行政处置');
  return '已被警方控制，进入行政拘留';
 }
 const seized=Object.keys(a.items);
 const goods=Object.values(a.goods||{}).flat().reduce((sum,n)=>sum+(n||0),0);
 a.items={};
 delete a.goods;
 a.selected=null;
 a.confiscated=[...new Set([...(a.confiscated||[]),...seized])];
 c.seized=(c.seized||[]).concat(seized);
 c.seizedGoods=(c.seizedGoods||0)+goods;
 c.station=address(c.city,1);
 if(c.judgment){
  c.stage='sentence';
  c.until=s.now+(c.remaining??24*seconds);
  delete c.remaining;
 }else{
  c.stage='criminalHold';
  c.hearing=s.now+18*seconds;
  c.legalStatement=false;
 }
 lawRecord(a,s.now,'刑事拘留，扣押 '+seized.length+' 件枪支及 '+goods+' 件违禁品',12,'刑事程序');
 return '已刑事拘留，押送至'+c.station.name;
}
function releaseCustody(p,now){
 const a=p.armory,c=a?.case;
 if(!c)return false;
 lawRecord(a,now,c.criminal?'刑期届满，自动离所':'行政拘留期满，自动离所',0,c.criminal?'刑事判决':'行政处置');
 if(c.criminal)a.returnStation=c.station;
 delete a.case;
 return true;
}
// Optional G10 continuation gate. The current worker supplies no scope;
// no formal NPC release or database access is enabled by merging this module.
export const npcCustodyExpiryAuthority=Symbol('world63-existing-npc-custody-expiry');
const natural=x=>Number.isSafeInteger(x)&&x>=0;
const proofKey=x=>typeof x==='string'&&/^[a-zA-Z0-9_.:-]{1,160}$/.test(x);
const cidKey=(cid,generation)=>proofKey(cid)&&natural(generation)&&generation>0?cid+':'+generation:null;

function npcExpiryIndex(s,scope,players){
 if(scope?.authority!==npcCustodyExpiryAuthority||scope.verified!==true||scope.state!==s||
    scope.worldMs!==s.now||!natural(s.now)||!proofKey(scope.epochId)||!natural(scope.epochAt)||scope.epochAt>s.now||
    !(scope.subjects instanceof Map)||scope.subjects.size<1||scope.subjects.size>64)return null;
 // Count matching registered identities once, not once per case. Ambiguous
 // identity across formal/legacy/player records must not lead to release.
 const counts=new Map();
 for(const actor of [...players,...s.npcs]){
  const key=cidKey(actor?.cid,actor?.generation);
  if(key)counts.set(key,(counts.get(key)||0)+1);
 }
 return counts;
}
function canExpireNpc(s,p,slot,scope,counts){
 const a=p?.armory,c=a?.case,q=scope.subjects.get(slot);
 if(q?.source!=='verified-existing-npc-custody'||
    q.verified!==true||q.actor!==p||q.caseRecord!==c||q.slot!==slot||s.npcs[slot]!==p||
    q.worldMs!==s.now||q.epochId!==scope.epochId||q.epochAt!==scope.epochAt||
    q.cid!==p.cid||q.generation!==p.generation||counts.get(cidKey(p.cid,p.generation))!==1||
    p.deceased===true||p.lifeStatus==='deceased'||p.incident?.stage==='dead'||
    !['custody','sentence'].includes(c.stage)||q.stage!==c.stage||q.until!==c.until||
    !natural(c.until)||c.until>scope.worldMs||!natural(q.historyAt)||q.historyAt<scope.epochAt||
    q.historyAt>=c.until||!Array.isArray(a.records)||!a.records.includes(q.historyRecord)||
    q.historyRecord?.at!==q.historyAt)return false;
 const h=q.historyRecord;
 if(c.stage==='custody'){
  return !c.criminal&&h.classification==='行政处置'&&h.label==='行政拘留'&&
    Number.isSafeInteger(c.level)&&c.level>=1&&c.level<=5&&c.until===q.historyAt+(12+6*c.level)*seconds;
 }
 const j=c.judgment;
 return c.criminal===true&&h.classification==='刑事判决'&&!!j&&j.at===q.historyAt&&
   natural(j.term)&&j.term>0&&h.judgment?.at===j.at&&h.judgment.term===j.term&&
   h.judgment.reviewSeconds===j.reviewSeconds;
}
export function progressLaw(s,npcExpiryScope=null){
 let changed=false;
 const players=Object.values(s.people),playerSet=new Set(players);
 const expiry=npcExpiryIndex(s,npcExpiryScope,players);
 for(const [i,p] of [...players,...s.npcs].entries()){
  const a=p?.armory,c=a?.case;
  if(!c)continue;
  if(c.stage==='criminalHold'&&s.now>=c.hearing){
   if(c.docket)s.courtCalls=(s.courtCalls||[]).filter(q=>q.number!==c.docket);
   c.judgment=judgment(c,a);
   const {term}=c.judgment;
   c.stage='sentence';
   c.until=c.hearing+term*seconds;
   a.convictions=(a.convictions||0)+1;
   lawRecord(a,c.hearing,'法院宣判 · 服刑 '+term+' 秒',8,'刑事判决');
   a.records[0].judgment=c.judgment;
   changed=true;
   continue;
  }
  if((c.stage==='custody'||c.stage==='sentence')&&Number.isFinite(c.until)&&s.now>=c.until){
   if(playerSet.has(p))changed=releaseCustody(p,s.now)||changed;
   else if(expiry&&canExpireNpc(s,p,i-players.length,npcExpiryScope,expiry)){
    // Close only the active status already supported by its original event.
    // Keep ALL archive rows (including review), identity, job and location.
    // No new conviction, player-style return target, teleport or monetary entry.
    delete a.case;
    changed=true;
   }
   continue;
  }
  if(!inCustody(c)&&playerSet.has(p)){
   const last=c.offences?.at(-1)?.at??c.arrival??s.now;
   const quiet=s.now-last;
   const seen=c.lastSeen??last;
   if(quiet>14*seconds&&s.now-seen>8*seconds){
    if((c.level||1)>1&&quiet> (16+(c.level||1)*4)*seconds){
     c.level=Math.max(1,(c.level||1)-1);
     changed=true;
    }
    if(quiet>32*seconds){
     delete a.case;
     changed=true;
    }
   }
  }
 }
 return changed;
}
export function confinementAction(s,p,command,spot,check,stationExit,clock=null){
 const a=p.armory,c=a.case,op=command.op;
 if(op==='release'){
  check(c.stage!=='criminalHold'&&s.now>=c.until,'拘留或服刑尚未结束');
  lawRecord(a,s.now,c.criminal?'刑期届满，办理出所':'行政拘留期满',0,c.criminal?'刑事判决':'行政处置');
  if(c.criminal)a.returnStation=c.station;
  delete a.case;
  return [0,'已办理离所'];
 }
 check(confinement(c),'请等待行政拘留结束');
 check(spot?.room===detentionRoom(c.city)+':1','请在羁押场景办理');
 if(op==='statement'){
  check(c.stage==='criminalHold'&&s.now<c.hearing&&!c.legalStatement,'陈述已提交或案件已审理');
  check(Math.hypot(spot.x-detention.desk[0],spot.y-detention.desk[1])<=62,'请先走到值班台');
  c.legalStatement=true;
  return [0,'陈述已送交法院'];
 }
 if(op==='appeal'){
  check(c.stage==='sentence'&&!c.appealed&&s.now<c.until,'暂无可复核的判决');
  check(Math.hypot(spot.x-detention.desk[0],spot.y-detention.desk[1])<=62,'请先走到值班台');
  c.appealed=true;
  const reduced=c.legalStatement&&(c.harm||0)<20&&!(c.escapeAttempts>0);
  const reduction=reduced?Math.min(5,(c.until-s.now)/seconds):0;
  c.judgment.reviewSeconds=reduction;
  const record=a.records.find(row=>row.judgment?.at===c.judgment.at);
  if(record)record.judgment.reviewSeconds=reduction;
  c.until-=reduction*seconds;
  lawRecord(a,s.now,reduced?'法院复核后减轻 '+Number(reduction.toFixed(2))+' 秒刑期':'法院复核后维持判决',0,'刑事判决');
  return [0,a.records[0].label];
 }
 check(op==='escape','当前无法进行该操作');
 check(Math.hypot(spot.x-detention.gate[0],spot.y-detention.gate[1])<=54,'请先走到羁押区铁门附近');
 check(p.energy>=12&&!(c.nextEscape>s.now),'体力不足，或警员正在警戒');
 const test=duel(p,{fitness:63,energy:78,health:100},'seize',s.now,
  ()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296,clock);
 spendEffort(p,'seize',s.now,clock);
 c.escapeAttempts=(c.escapeAttempts||0)+1;
 c.nextEscape=s.now+12*seconds;
 const escapeLaw=statute(s,'escape');
 if(escapeLaw.enabled){
  lawRecord(a,s.now,test.won?'越狱成功，案件继续追捕':'企图越狱被制止',13,'犯罪');
  c.offences.push({law:'escape',classification:'犯罪',label:'企图越狱',at:s.now});
 }
 if(!test.won){
  if(escapeLaw.enabled){
   if(c.stage==='sentence')c.until+=12*seconds;
   else c.escapePenalty=(c.escapePenalty||0)+12;
  }
  return [0,'警员制止了越狱，刑事记录已更新'];
 }
 if(c.stage==='sentence')c.remaining=Math.max(8*seconds,c.until-s.now)+(escapeLaw.enabled?18*seconds:0);
 else c.escapePenalty=(c.escapePenalty||0)+(escapeLaw.enabled?18:0);
 const exit=stationExit(s,c.city);
 if(c.docket)s.courtCalls=(s.courtCalls||[]).filter(q=>q.number!==c.docket);
 c.stage='pursuit';
 c.level=3;
 c.room='street';
 c.arrival=s.now+3*seconds;
 c.origin={x:exit.x-76,y:exit.y};
 c.target=exit;
 a.returnStation=c.station;
 return [0,'已逃离羁押区，警方正在追捕'];
}
