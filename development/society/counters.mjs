import {baseFirms,shiftMs} from '../../site/city2d-jobs.js';
import {linkCabinetEvidence,returnCabinetEvidence} from './cabinet-evidence.mjs';
import {observeCase,statute} from './statutes.mjs';
import {throwRange,seconds} from '../../site/city2d-armory.js';
import {inCustody} from '../../site/city2d-law.js';
import {counters,cabinetVisit,resident,cabinetTool} from '../../site/city2d-jobs.js';

export function counterAction(s,p,a,check,log,actor,spot){
 const i=a.firm,f=s.firms[i],held=p.carried;
 check(Number.isInteger(i)&&i>=0&&i<baseFirms&&f,'找不到物品柜');
 const [,item,host]=counters[f.sector],n=f.onShelf??4;
 const staff=p.firm===i&&p.work!=null;
 if(a.choice==='borrowTool'||a.choice==='returnTool'){
  const tool=cabinetTool(a.tool,f.sector);
  check(tool&&f.sector===i%12&&spot?.room==='district-'+Math.floor(i/12)+'-'+f.sector+':1'&&Math.hypot(spot.x-166,spot.y-236)<=65,'请到指定的一楼器材柜');
  const inUse=f.loanTool;
  if(a.choice==='returnTool'){
   check(held?.firm===i&&held.tool===tool.id&&held.ticket===a.ticket&&inUse?.ticket===held.ticket&&inUse.actor===actor,'请在领用柜台归还这件器材');
   delete p.carried;delete f.loanTool;
   log(s,f.name+' · 已归还'+tool.name+' · 器材单号 '+held.ticket);
   return host+'收回了'+tool.name
  }
  check(f.open&&!f.sealed,'柜台暂时关闭');
  check(!held&&!inUse,'请先归还随身的领用物品，或等待此器材归还');
  check(staff||(p.counterTrust||0)>-3,'请先协助整理，恢复信任');
  f.checkouts=(f.checkouts||0)+1;
  f.loanTool={ticket:f.checkouts,actor};
  p.carried={firm:i,tool:tool.id,ticket:f.checkouts,at:s.now};
  log(s,f.name+' · 已领用'+tool.name+' · 器材单号 '+f.checkouts);
  return host+'已登记领用'+tool.name+'，请使用后归还。'
 }
 if(held?.tool&&['return','register','visit'].includes(a.choice))
  check(false,'这件器材须归还到原发放柜台');

 if(a.choice==='return'||a.choice==='register'){
  check(held?.firm===i&&held.ticket===a.ticket,'请带着原物回到原来的柜台');
  if(a.choice==='register'){
   check(held.missing,'已经登记');
   held.missing=false;held.corrected=true;
   p.counterTrust=Math.min(0,(p.counterTrust||0)+1);
   return host+'核实了物品，已补登记。请记得归还'+item
  }
  f.onShelf=n+1;delete p.carried;
  returnCabinetEvidence(s,i,held.ticket);
  if(held.missing||held.corrected)p.counterTrust=Math.min(0,(p.counterTrust||0)+(held.corrected?1:2));
  return host+'收回了'+item+(held.missing?'，已撤销寻物，保留缺失记录。':'，谢谢及时归还！')
 }
 check(f.open&&!f.sealed,'柜台暂时关闭');
 if(a.choice==='visit'){
  check(held&&held.firm===a.origin&&held.ticket===a.ticket&&!held.packed,'请先取出对应的物品');
  check(!held.missing&&!held.found,'请先补登记或归还拾获的物品');
  const task=cabinetVisit(held,s.tick);
  check(task.firm===i&&a.tick===s.tick,'地点或班次变化，请重新查看协作单');
  check(p.visitTick!==s.tick&&f.visitTick!==s.tick,'本班已完成协作，换班后再来吧');
  check(p.energy>=4,'完成协作需要 4 点体力');
  check(a.answer===task.index,'没有对上，请再核对一次');
  const start=i*5;
  const target=s.npcs.slice(start,start+5).map((n,r)=>({n,r}))
   .filter(({n})=>!inCustody(n.armory?.case)&&!(n.knockedOutUntil>s.now))
   .sort((a,b)=>Number(b.n.coverUntil>s.tick)-Number(a.n.coverUntil>s.tick)||(a.n.energy??75)-(b.n.energy??75))[0];
  check(target,'同事暂时都不在，稍后再来吧');
  const {n,r}=target,who=resident(i,r).name;
  const link=(p.friends??={})[start+r]??={trust:0};
  link.trust=Math.min(10,link.trust+1);
  n.energy=Math.min(100,(n.energy??75)+8);
  n.memory='有人用'+counters[held.firm%12][1]+'帮忙'+task.title+'。';
  p.energy-=4;p.visitTick=f.visitTick=s.tick;
  let effect='帮同事分担了工作';
  if(f.uncovered>0){f.uncovered--;effect='补上一次缺岗延误'}
  else if(!f.tuned){f.tuned=true;effect='下次生产多一份'}
  const message=task.title+'完成 · '+who+' 交情 '+link.trust+' · '+effect+' · 体力 −4';
  log(s,f.name+' · '+n.memory);
  return message
 }
 if(a.choice==='tidy'){
  check(p.lastTidy!==s.tick&&p.energy>=3,'本班已整理过，或体力不足');
  p.lastTidy=s.tick;p.energy-=3;
  p.counterTrust=Math.min(0,(p.counterTrust||0)+(staff?2:1));
  return host+'和你一起清点了'+n+'件'+item+'，体力 −3'
 }
 check(['borrow','take'].includes(a.choice)&&!held&&n>0,'请先归还手中物品，或等待补货');
 const taken=a.choice==='take';
 const missing=taken&&statute(s,'theft').enabled;
 check(missing||staff||(p.counterTrust||0)>-3,'请先协助整理，恢复信任');
 f.onShelf=n-1;f.checkouts=(f.checkouts||0)+1;
 p.carried={firm:i,missing,ticket:f.checkouts,at:s.now};
 if(taken){
  const evidence=observeCase(s,actor,spot,'theft','未经登记取走'+item);
  if(missing)linkCabinetEvidence(s,evidence,i,f.checkouts);
 }
 if(taken&&!missing)return '已取走'+item;
 if(!missing)return host+(staff?'已记入值班领用单。':'已登记，记得带回来。');
 p.counterTrust=Math.max(-10,(p.counterTrust||0)-3);
 f.lossReports=(f.lossReports||0)+1;
 log(s,f.name+'发现一件'+item+'未登记，正在寻物');
 return host+'喊道：“请回来登记！” 信任 −3，可归还或补登记。'
}

// Objects retain their home cabinet and ticket. A finder receives custody
// only. The previous carrier's trust record never follows the object.
export function moveObject(s,p,a,spot,check){
 check(spot&&typeof spot.room==='string','请稍等位置同步');
 const all=s.lostObjects??=[];
 if(a.type==='setDown'||a.type==='throwObject'){
  const held=p.carried;
  check(held&&held.firm===a.firm&&held.ticket===a.ticket,'手里没有这件物品');
  check(!held.tool,'公共器材请收纳或归还，不可丢弃。');
  const object={firm:held.firm,ticket:held.ticket,room:spot.room,x:spot.x,y:spot.y,until:s.tick+6,droppedAt:s.now};
  if(a.type==='throwObject'){
   check(!held.packed,'请先从装备中取出物品');
   check(Number.isFinite(a.dx)&&Number.isFinite(a.dy),'无效的投掷方向');
   const limit=throwRange(p.fitness);
   const distance=Math.hypot(a.dx,a.dy);
   check(distance>=8&&distance<=limit+.001,'投掷距离不在体魄允许范围内');
   const x=spot.x+a.dx,y=spot.y+a.dy;
   check(x>=0&&(spot.room==='street'||x<=840&&y>=0&&y<=560),'落点不在当前场景');
   Object.assign(object,{x,y,fromX:spot.x,fromY:spot.y,thrown:s.now,landing:s.now+.65*seconds});
  }
  object.number=s.objectNumber=(s.objectNumber||0)+1;
  all.push(object);
  delete p.carried;
  if(a.type==='throwObject')return '已投掷'+counters[held.firm%12][1]+'，落点距离 '+Math.round(Math.hypot(a.dx,a.dy))+'。';
  return '已放下'+counters[held.firm%12][1]+'。街坊可以拾取送还，一天后由失物处收回。'
 }
 const i=all.findIndex(v=>v.number===a.number),q=all[i];
 check(q&&(!q.landing||s.now>=q.landing)&&!p.carried&&q.room===spot.room&&Math.hypot(spot.x-q.x,spot.y-q.y)<=80,'物品已被拾取、离得太远或双手已满');
 all.splice(i,1);
 p.carried={firm:q.firm,ticket:q.ticket,at:s.now,found:true};
 return '拾到'+counters[q.firm%12][1]+'，请交还'+s.firms[q.firm].name
}
export function recoverObjects(s){
 if(!s.lostObjects?.length)return;
 s.lostObjects=s.lostObjects.filter(q=>{
  if(s.tick<q.until)return true;
  const f=s.firms[q.firm];
  f.onShelf=(f.onShelf??4)+1;
  returnCabinetEvidence(s,q.firm,q.ticket,Math.max(s.now,s.tick*shiftMs));
  return false
 })
}
