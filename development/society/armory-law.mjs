import {caseSecond} from './world63-case-timing.mjs';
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
 const unit=caseSecond(s,p,seconds);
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
  a.case={stage:'dispatch',arrival:s.now+3*unit,level:charge.level,room:spot.room,city:citySeat(spot),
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
 const unit=caseSecond(s,p,seconds);
 const a=p.armory,c=a.case;
 a.selected=null;
 if(!c.criminal){
  c.stage='custody';c.until=s.now+(12+6*c.level)*unit;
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
  c.until=s.now+(c.remaining??24*unit);
  delete c.remaining;
 }else{
  c.stage='criminalHold';
  c.hearing=s.now+18*unit;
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
export function progressLaw(s){
 let changed=false;
 for(const p of [...Object.values(s.people),...s.npcs]){
  const a=p.armory,c=a?.case;
  if(!c)continue;
  if(c.stage==='criminalHold'&&s.now>=c.hearing){
   if(c.docket)s.courtCalls=(s.courtCalls||[]).filter(q=>q.number!==c.docket);
   c.judgment=judgment(c,a);
   const {term}=c.judgment;
   c.stage='sentence';
   c.until=c.hearing+term*caseSecond(s,p,seconds);
   a.convictions=(a.convictions||0)+1;
   lawRecord(a,c.hearing,'法院宣判 · 服刑 '+term+' 秒',8,'刑事判决');
   a.records[0].judgment=c.judgment;
   changed=true;
   // A returning player may have missed both deadlines. Keep the judgment
   // and process an already due release in the same guarded transaction.
   if(s.now<c.until)continue;
  }
  if((c.stage==='custody'||c.stage==='sentence')&&Number.isFinite(c.until)&&s.now>=c.until){
   if(Object.values(s.people).includes(p))changed=releaseCustody(p,s.now)||changed;
   continue;
  }
  if(!inCustody(c)&&Object.values(s.people).includes(p)){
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
 const unit=caseSecond(s,p,seconds);
 const a=p.armory,c=a.case,op=command.op;
 if(op==='release'){
  if(c.stage==='sentence'&&Number.isSafeInteger(command.hearing)&&
     c.hearing===command.hearing&&c.judgment?.at===c.hearing&&s.now<c.until)
   return [0,'审理已完成，请查看判决'];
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
  const reduction=reduced?Math.min(5,(c.until-s.now)/unit):0;
  c.judgment.reviewSeconds=reduction;
  const record=a.records.find(row=>row.judgment?.at===c.judgment.at);
  if(record)record.judgment.reviewSeconds=reduction;
  c.until-=reduction*unit;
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
 c.nextEscape=s.now+12*unit;
 const escapeLaw=statute(s,'escape');
 if(escapeLaw.enabled){
  lawRecord(a,s.now,test.won?'越狱成功，案件继续追捕':'企图越狱被制止',13,'犯罪');
  c.offences.push({law:'escape',classification:'犯罪',label:'企图越狱',at:s.now});
 }
 if(!test.won){
  if(escapeLaw.enabled){
   if(c.stage==='sentence')c.until+=12*unit;
   else c.escapePenalty=(c.escapePenalty||0)+12;
  }
  return [0,'警员制止了越狱，刑事记录已更新'];
 }
 if(c.stage==='sentence')c.remaining=Math.max(8*unit,c.until-s.now)+(escapeLaw.enabled?18*unit:0);
 else c.escapePenalty=(c.escapePenalty||0)+(escapeLaw.enabled?18:0);
 const exit=stationExit(s,c.city);
 if(c.docket)s.courtCalls=(s.courtCalls||[]).filter(q=>q.number!==c.docket);
 c.stage='pursuit';
 c.level=3;
 c.room='street';
 c.arrival=s.now+3*unit;
 c.origin={x:exit.x-76,y:exit.y};
 c.target=exit;
 a.returnStation=c.station;
 return [0,'已逃离羁押区，警方正在追捕'];
}
