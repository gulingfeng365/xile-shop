import {models,finishes,nearMarket,officerAt,seconds} from '../../site/city2d-armory.js';

const fresh = () => ({items:{},parts:0,selected:null,reputation:100,records:[]});
const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
function record(a,now,label,loss){
 a.reputation=Math.max(0,a.reputation-loss);
 a.records.unshift({at:now,label});
 a.records.length=Math.min(a.records.length,16);
}
function report(p,when,spot,level){
 const a=p.armory;
 if(a.case?.stage==='custody')return;
 if(a.case){
  a.case.level=Math.min(3,Math.max(level,a.case.level+1));
  return;
 }
 a.case={stage:'dispatch',arrival:when+3*seconds,level,room:spot.room,
  origin:{x:spot.x+(spot.x>90?-86:86),y:spot.y},target:{x:spot.x,y:spot.y}};
}
export function armoryView(s){
 return {armoryDrops:(s.armoryDrops||[]).filter(d=>d.expires>s.now),
  armorySignals:(s.armorySignals||[]).filter(e=>e.at+6*seconds>s.now)};
}
function signal(s,spot,kind,extra={}){
 const key='armory-'+(s.armorySequence=(s.armorySequence||0)+1);
 const signals=s.armorySignals=(s.armorySignals||[]).filter(e=>e.at+6*seconds>s.now).slice(-47);
 signals.push({key,kind,room:spot.room,x:spot.x,y:spot.y,at:s.now,...extra});
 return key;
}
export function armoryAction(s,p,command,spot,check){
 const a=p.armory??=fresh();
 const {op,model}=command;
 const item=Object.hasOwn(models,model)?a.items[model]:null;
 const spec=Object.hasOwn(models,model)?models[model]:null;
 const police=a.case;
 if(police?.stage==='custody'){
  check(op==='release'&&s.now>=police.until,'拘留尚未结束');
  delete a.case;
  return [0,'已离所，记录保留'];
 }
 if(op==='police'||op==='surrender'){
  check(police&&spot?.room===police.room&&s.now>=police.arrival,'警员还未到场');
  const officer=officerAt(police,s.now);
  const range=distance(officer,spot);
  if(op==='surrender'||range<=28){
   check(range<=64,'请走到警员附近');
   a.selected=null;
   police.stage='custody';
   police.until=s.now+(12+6*police.level)*seconds;
   record(a,s.now,'警方现场处置并拘留',5*police.level);
   return [0,'已被警方控制，拘留中'];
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
   record(a,s.now,'未经许可从储物箱取走'+spec.name,9);
   signal(s,spot,'theft');report(p,s.now,spot,1);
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
  drops.push({...spot,key:crypto.randomUUID(),item,expires:s.now+900*seconds});
  delete a.items[model];
  if(a.selected===model)a.selected=null;
  return [0,'已丢弃'+spec.name];
 }
 check(op==='fire'&&a.selected===model,'请先装备');
 check(!(a.nextShot>s.now),'请等发射动作结束');
 a.nextShot=s.now+seconds*.75;
 const {dx,dy}=command;
 check(Number.isFinite(dx)&&Number.isFinite(dy)&&Math.hypot(dx,dy)<=240.001,'目标不在游戏互动范围');
 signal(s,spot,'shot',{dx,dy,hit:command.hit===true,item});
 record(a,s.now,'公共区域发射'+spec.name,7);
 report(p,s.now,spot,2);
 return [0,'已发射'];
}
