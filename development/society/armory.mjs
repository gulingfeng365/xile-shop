import {recordCooperation} from './testimony.mjs';
import {observeCase,statute} from './statutes.mjs';
import {confinementAction,freshArmory,reportHealthIncident,takeIntoCustody} from './armory-law.mjs';
import {contrabandAction,contrabandOps} from './contraband.mjs';
import {inCustody} from '../../site/city2d-law.js';
import {noteArmoryTheft,noteArmoryWitnesses,resolveArmoryImpact,resolveAreaBlast,stationExit} from './armory-impact.mjs';
import {models,finishes,nearMarket,officerAt,seconds,weaponSpec,fireCooldownMs,fireReachLimit} from '../../site/city2d-armory.js';
import {gearAction,gearOps,ensureGear} from './gear.mjs';

const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
export function armoryView(s){
 return {npcPolicing:s.npcs.flatMap(n=>{
  const c=n.armory?.case;
  return c&&!inCustody(c)?[{room:c.room,origin:c.origin,target:c.target,arrival:c.arrival}]:[];
 }).slice(0,18),armoryWitnesses:s.armoryWitnesses||{},armoryDrops:(s.armoryDrops||[]).filter(d=>d.expires>s.now),
  armorySignals:(s.armorySignals||[]).filter(e=>e.at+6*seconds>s.now)};
}
function signal(s,spot,kind,extra={}){
 const key='armory-'+(s.armorySequence=(s.armorySequence||0)+1);
 const signals=s.armorySignals=(s.armorySignals||[]).filter(e=>e.at+6*seconds>s.now).slice(-47);
 signals.push({key,kind,room:spot.room,x:spot.x,y:spot.y,at:s.now,...extra});
 return key;
}
export function armoryAction(s,p,command,spot,check,peers,personFor,actor){
 const a=p.armory??=freshArmory();
 ensureGear(a);
 const {op,model}=command;
 const item=Object.hasOwn(models,model)?a.items[model]:null;
 const spec=Object.hasOwn(models,model)?weaponSpec(models,model):null;
 const police=a.case;
 if(inCustody(police))return confinementAction(s,p,command,spot,check,stationExit);
 if(op==='police'||op==='surrender'){
  check(police&&spot?.room===police.room&&s.now>=police.arrival,'警员还未到场');
  const officer=officerAt(police,s.now);
  const range=distance(officer,spot);
  if(op==='surrender'||range<=28){
   check(range<=64,'请走到警员附近');
   const message=takeIntoCustody(s,p);
   if(op==='surrender')recordCooperation(s,actor,spot,peers);
   return [0,message];
  }
  police.stage='pursuit';
  police.origin=officer;
  police.arrival=s.now;
  police.target={x:spot.x,y:spot.y};
  return [0,'民警正在追赶'];
 }
 if(op==='stow'){
  a.selected=null;return [0,'已收纳'];
 }
 check(spot&&!p.tram,'请在步行位置同步后再操作');
 if(contrabandOps.has(op))return contrabandAction(s,p,a,command,spot,check);
 if(gearOps.has(op))return gearAction(s,p,command,spot,check);
 if(['buy','parts','steal'].includes(op))check(nearMarket(spot),'请到银杏路家门口的地下交易点');
 if(op==='parts'){
  check(a.parts<=8,'零件已满');
  a.parts+=2;
  return [-36,'购入 2 份通用零件'];
 }
 if(['buy','assemble','steal'].includes(op)){
  check(spec&&!item,'请选择尚未拥有的型号');
  if(op==='assemble'){
   check(a.parts>=spec.parts,'通用零件不足');a.parts-=spec.parts;
  }
  if(op==='steal'){
   check(!(a.cacheUntil>s.now),'储物箱已经被取空');
   a.cacheUntil=s.now+300*seconds;
   const label='未经许可从储物箱取走'+spec.name;
   const evidence=observeCase(s,actor,spot,'theft',label);
   if(statute(s,'theft').enabled){
    signal(s,spot,'theft');
    noteArmoryTheft(s,p,spot);
    reportHealthIncident(s,p,spot,{law:'theft',label,loss:9,level:1,evidence});
    s.legalEvents.at(-1).reported='npc';
   }
  }
  a.items[model]={model,finish:0,trim:false};
  return [op==='buy'?-spec.cost:0,'已获得'+spec.name];
 }
 if(op==='pick'){
  const drops=s.armoryDrops=(s.armoryDrops||[]).filter(d=>d.expires>s.now);
  const index=drops.findIndex(d=>d.key===command.key&&d.room===spot.room&&distance(d,spot)<=44);
  check(index>=0&&!a.items[drops[index].item.model],'道具已被拾取、离你太远或已持有');
  const [drop]=drops.splice(index,1);
  a.items[drop.item.model]=drop.item;
  return [0,'已拾取'+models[drop.item.model].name];
 }
 check(item,'未持有该道具');
 if(op==='finish'){
  check(Number.isInteger(command.finish)&&finishes[command.finish],'无效的外观');
  if(command.trim===true&&!item.trim){check(a.parts>=1,'需要 1 份通用零件');a.parts--}
  item.finish=command.finish;
  item.trim=command.trim===true;
  return [0,'外观已更新'];
 }
 if(op==='equip'){
  a.selected=model;
  signal(s,spot,'armed',{model});
  return [0,'已装备'+spec.name];
 }
 if(op==='drop'){
  const drops=s.armoryDrops=(s.armoryDrops||[]).filter(d=>d.expires>s.now);
  check(drops.length<160,'地面物品过多');
  drops.push({room:spot.room,x:spot.x,y:spot.y,key:crypto.randomUUID(),item,expires:s.now+900*seconds});
  delete a.items[model];
  if(a.selected===model)a.selected=null;
  return [0,'已丢弃'+spec.name];
 }
 check(op==='fire'&&a.selected===model,'请先装备');
 check(!(a.nextShot>s.now),'请等发射动作结束');
 const {dx,dy}=command;
 const reach=Math.hypot(dx,dy);
 check(Number.isFinite(reach)&&reach<=fireReachLimit(spec),'目标不在游戏互动范围');
 const ratio=Math.min(1,spec.range/Math.max(1,reach));
 const shotDx=dx*ratio,shotDy=dy*ratio;
 let shot,blast=null;
 if(spec.kind==='throwable'||spec.explosive){
  shot=resolveArmoryImpact(s,spot,shotDx,shotDy,0,peers,personFor);
  blast=resolveAreaBlast(s,spot,shot.dx,shot.dy,spec,peers,personFor);
  if(blast.hits[0]&&!shot.impact)shot.impact={...blast.hits[0],x:blast.x,y:blast.y};
 }else{
  shot=resolveArmoryImpact(s,spot,shotDx,shotDy,spec.impact,peers,personFor);
 }
 a.nextShot=s.now+fireCooldownMs(spec);
 a.lastShot=signal(s,spot,'shot',{dx:shot.dx,dy:shot.dy,hit:!!shot.impact,impact:shot.impact,item,source:spot.alias,
  blast:blast?{x:blast.x,y:blast.y,radius:blast.radius,kind:spec.class,destroyBuildings:false,buildingsIntact:blast.buildingsIntact}:undefined});
 noteArmoryWitnesses(s,p,spot,shot.people,'shot');
 const struck=shot.impact?.kind;
 const aimedAtSomeone=struck==='player'||struck==='npc'||!!blast?.hits.some(h=>h.kind==='player'||h.kind==='npc');
 const assault=aimedAtSomeone||struck==='protected';
 const down=shot.impact?.down||blast?.hits.some(h=>h.down);
 reportHealthIncident(s,p,spot,{law:assault?'assault':'discharge',label:assault?(down&&struck==='player'?'持枪致人昏迷':aimedAtSomeone?'持枪伤人':'持枪袭击未遂'):(spec.kind==='melee'?'公共区域使用':'公共区域发射')+spec.name,
  criminal:assault,loss:assault?13:7,level:assault?3:2,harm:shot.impact?.damage,
  severity:down?3:assault?3:0,evidence:a.lastShot});
 const detail=aimedAtSomeone?'命中人物':struck==='protected'?'对方受到保护':shot.impact?.to?'命中地上物品':struck?'命中场景':spec.kind==='melee'?'已挥击':spec.kind==='throwable'?'已投出':'已发射';
 return [0,detail];
}
