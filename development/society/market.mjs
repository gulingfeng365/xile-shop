import {towns,address,shiftMs} from '../../site/city2d-jobs.js';
import {booth,counters,cartBay,cartIndex,isMarketFruit,fruitRecovery} from '../../site/city2d-market.js';
import {inCustody} from '../../site/city2d-law.js';
const trader=(s,city,i)=>s.npcs[city*60+50+i];
function ready(n,s){return !inCustody(n.armory?.case)&&!(n.knockedOutUntil>s.tick*shiftMs)}
function offer(s,city,index){
 const n=trader(s,city,index),f=s.firms[city*12+10];
 const row=booth(city,index,s.tick);
 if(n.crate?.left){row.item=n.crate.item;row.price=n.crate.price}
 row.available=!!(ready(n,s)&&f.open&&!f.sealed&&(n.crate?.left||f.stock&&n.funds>=8));
 if(row.available&&cartIndex(city,s.tick)===index)row.cart=true;
 row.story=n.marketStory;
 return row
}
export function bazaars(s,focus){
 const out={};
 for(let i=0;i<towns.length;i++)if(!focus||focus.includes(i))out[i]=counters.map((_,k)=>offer(s,i,k));
 return out
}
function stock(s,row){
 const n=trader(s,row.city,row.index);
 if(!n.crate?.left){
  const f=s.firms[row.city*12+10];
  n.funds-=8;f.cash+=8;f.stock--;
  n.crate={left:5,item:row.item,price:row.price}
 }
 return n
}
export function produceTrade(s,p,a,spot,check){
 if(a.op==='eatFruit'){
  const item=a.item;
  check(isMarketFruit(item),'只有果品可在这里直接食用');
  const n=p.basket?.[item];
  check(Number.isSafeInteger(n)&&n>0,'菜篮里没有可直接吃的这份水果');
  check(Number.isFinite(p.energy)&&p.energy>=0&&p.energy<100,'体力已满，先把水果留着');
  const gain=Math.min(fruitRecovery,100-p.energy);
  p.basket[item]=n-1;p.energy+=gain;
  return [0,'吃了一份'+item+'，体力 +'+gain+'，还剩 '+(n-1)+' 份。']
 }
 if(a.op==='cook'){
  const basket=p.basket??{},chosen=a.ingredients;
  const stock=Object.keys(basket).filter(k=>Number.isSafeInteger(basket[k])&&basket[k]>0);
  const first=stock[0],second=basket[first]>1?first:stock[1];
  const ingredients=chosen===undefined?[first,second]:chosen;
  check(Array.isArray(ingredients)&&ingredients.length===2&&ingredients.every(k=>typeof k==='string'&&stock.includes(k)),
   '请选择菜篮中已有的两份食材');
  const [left,right]=ingredients;
  check(left!==right||basket[left]>=2,'同一种食材需要两份');
  const meals=p.bag[6]??0;
  check(Number.isSafeInteger(meals)&&meals>=0&&meals<Number.MAX_SAFE_INTEGER,'背包无法装入更多营养餐');
  basket[left]--;basket[right]--;
  p.bag[6]=meals+1;
  return [0,'用'+left+'和'+right+'做好了一份营养餐，已放入背包']
 }
 const {city,index}=a;
 check(Number.isInteger(city)&&towns[city]&&Number.isInteger(index)&&counters[index],'摊位不存在');
 const {x,y,label}=counters[index];
 const inside=spot?.room===address(city,10).id+':1'&&Math.hypot(spot.x-x,spot.y-y)<=75;
 const bay=cartBay(city);
 const outside=spot?.room==='street'&&cartIndex(city,s.tick)===index&&Math.hypot(spot.x-bay.x,spot.y-bay.y)<=86;
 check(inside||outside,'请走到'+label+'摊前');
 const q=offer(s,city,index),n=trader(s,city,index);
 check(q.available&&q.item===a.item&&q.price===a.price,'摊主休息、缺货或行情已变，请刷新');
 const id=city*4+index,bonds=p.marketBonds??={},trust=bonds[id]||0;
 if(a.op==='buy'){
  stock(s,q);n.crate.left--;n.funds+=q.price;
  const basket=p.basket??={};basket[q.item]=(basket[q.item]||0)+1;
  bonds[id]=Math.min(8,trust+1);
  n.marketStory='刚卖出一份'+q.item+'。';
  return [-q.price,'买到'+q.item+' · '+q.price+' 联邦币']
 }
 const stall=p.stall;
 check(stall?.city===city,'请先在本市摆摊');
 if(a.op==='mediate'){
  check(stall.event==='conflict'&&stall.vendor===index,'这位摊主和你没有纠纷');
  stall.event='peace';stall.mediated=s.tick;bonds[id]=Math.max(0,trust);
  n.marketStory='重新划好摊界，大家都能过得去。';
  return [0,stall.story=n.marketStory]
 }
 check(a.op==='partner'&&stall.event!=='conflict'&&stall.lastDeal!==s.tick,'先解决纠纷，每班限一次拼单');
 check(trust>=2,'先买两份菜，和摊主熟悉一下');
 const f=s.firms[city*12+10];
 check(stall.item===10&&f.stock>0,'小麦摊可联合进货，农场需有库存');
 f.stock--;f.cash+=12;stall.left++;stall.lastDeal=s.tick;
 stall.event='partner';stall.vendor=index;
 n.marketStory='凑够一车了，这班我给你带客。';
 return [-12,stall.story=q.name+'帮你拼单，12 联邦币购入一份小麦']
}

// Deterministic per shift, so retrying a shared write never redraws the outcome.
export function marketDay(s){
 for(let city=0;city<towns.length;city++){
  const i=(s.tick+city)%4,j=(i+1)%4;
  const a=offer(s,city,i),b=offer(s,city,j);
  if(!a.available||!b.available)continue;
  const seller=trader(s,city,i),peer=trader(s,city,j);
  const roll=(s.tick*37+city*29+seller.loyalty)%100;
  if(roll<22){
   seller.marketStory='和'+b.name+'争摊位，耽误了一班生意。';
   peer.marketStory='等市场管理员来调解摊界。';continue
  }
  const customer=s.npcs[city*60+(s.tick*7)%50];
  if(!ready(customer,s)||customer.funds<a.price)continue;
  stock(s,a);seller.crate.left--;seller.funds+=a.price;customer.funds-=a.price;
  customer.meal=a.item;customer.energy=Math.min(100,customer.energy+fruitRecovery);
  seller.marketStory='今天的'+a.item+'已经开张了。';
  if(roll>=62&&customer.funds>=b.price){
   const next=offer(s,city,j);
   if(!next.available)continue;
   stock(s,next);peer.crate.left--;peer.funds+=next.price;customer.funds-=next.price;
   seller.marketStory='给'+b.name+'介绍了一位客人。';peer.marketStory='和'+a.name+'一起卖出了搭配菜。'
  }
 }
}
export function vendorEvent(s,p,q){
 const i=(s.tick+q.number)%4,n=trader(s,q.city,i);
 if(!ready(n,s))return;
 const id=q.city*4+i,trust=p.marketBonds?.[id]||0;
 const roll=(s.tick*37+q.number*17+n.loyalty+q.city*29)%100;
 const seller=booth(q.city,i,s.tick).name;
 q.vendor=i;
 if(roll<Math.max(2,(q.item===10?26:10)+(q.price<12?10:0)-trust*3)){
  q.event='conflict';q.story=seller+'觉得你挤了摊位，这班少了客人。到菜市场可协调。';
  n.marketStory='摊位边界还没谈妥。'
 }else if(roll>74-trust*3){
  q.event='partner';q.story=seller+'帮你招呼顾客，这班最多多卖一份。';
  n.marketStory='帮邻摊带客，人多更热闹。'
 }else{q.event='peace';q.story='相邻摊主各自照看生意。'}
}
