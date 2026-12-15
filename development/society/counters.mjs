import {counters} from '../../site/city2d-jobs.js';

export function counterAction(s,p,a,check,log){
 const i=a.firm,f=s.firms[i],held=p.carried;
 check(Number.isInteger(i)&&i>=0&&i<36&&f,'找不到物品柜');
 const [,item,host]=counters[f.sector],n=f.onShelf??4;
 const staff=p.firm===i&&p.work!=null;
 if(a.choice==='return'||a.choice==='register'){
  check(held?.firm===i&&held.ticket===a.ticket,'请带着原物回到原来的柜台');
  if(a.choice==='register'){
   check(held.missing,'已经登记');
   held.missing=false;held.corrected=true;
   p.counterTrust=Math.min(0,(p.counterTrust||0)+1);
   return host+'核实了物品，已补登记。请记得归还'+item
  }
  f.onShelf=n+1;delete p.carried;
  if(held.missing||held.corrected)p.counterTrust=Math.min(0,(p.counterTrust||0)+(held.corrected?1:2));
  return host+'收回了'+item+(held.missing?'，已撤销寻物，保留缺失记录。':'，谢谢及时归还！')
 }
 check(f.open&&!f.sealed,'柜台暂时关闭');
 if(a.choice==='tidy'){
  check(p.lastTidy!==s.tick&&p.energy>=3,'本班已整理过，或体力不足');
  p.lastTidy=s.tick;p.energy-=3;
  p.counterTrust=Math.min(0,(p.counterTrust||0)+(staff?2:1));
  return host+'和你一起清点了'+n+'件'+item+'，体力 −3'
 }
 check(['borrow','take'].includes(a.choice)&&!held&&n>0,'请先归还手中物品，或等待补货');
 const missing=a.choice==='take';
 check(missing||staff||(p.counterTrust||0)>-3,'请先协助整理，恢复信任');
 f.onShelf=n-1;f.checkouts=(f.checkouts||0)+1;
 p.carried={firm:i,missing,ticket:f.checkouts,at:s.now};
 if(!missing)return host+(staff?'已记入值班领用单。':'已登记，记得带回来。');
 p.counterTrust=Math.max(-10,(p.counterTrust||0)-3);
 f.lossReports=(f.lossReports||0)+1;
 log(s,f.name+'发现一件'+item+'未登记，正在寻物');
 return host+'喊道：“请回来登记！” 信任 −3，可归还或补登记。'
}
