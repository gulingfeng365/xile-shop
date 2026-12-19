import {indoorFarmTrialId} from './city2d-farm-sites.js';
import {national,streetTop,streetInset} from './city2d-grid.js';
import {address,resident,towns} from './city2d-jobs.js';

export const counters=[
 {x:350,y:249,label:'时蔬',goods:['小白菜','油菜','番茄','青椒']},
 {x:664,y:225,label:'果品',goods:['青梨','苹果','蜜橘','桃子']},
 {x:167,y:416,label:'田货',goods:['土豆','芋头','南瓜','玉米']},
 {x:664,y:416,label:'粮豆',goods:['黄豆','红豆','小米','糯米']}
];
// Share the existing produce shelf and recovery amount between the market UI and simulation.
const fruit=counters.find(q=>q.label==='果品').goods;
export const isMarketFruit=item=>typeof item==='string'&&fruit.includes(item);
export const fruitRecovery=5;
export const stallName=(city,index)=>resident(city*12+10,index).name;
export const booth=(city,index,tick)=>{
 const counter=counters[index],season=(Math.floor(tick/6)+city+index)%4;
 return {city,index,name:stallName(city,index),label:counter.label,item:counter.goods[season],
  price:5+index+(city+tick+index*7)%4}
};
// Each hall sends one family-run pushcart to the east end of the block.
// Stock, prices and trust belong to the corresponding indoor booth.
export function cartBay(city){
 const {i,j}=address(city,10);
 return {i,j,id:'cart-'+city,name:towns[city]+'街市',x:i*840+790,y:streetTop(j)+streetInset(j)+193}
}
export function cartIndex(city,tick){
 if(!national||tick%6>=4)return -1;
 return (Math.floor(tick/6)+tick%6+city)%4
}
export function cartAgent(offer){
 const {city,index,name,label,item,price}=offer;
 const {x,y}=cartBay(city);
 const given=['晓禾','青山','木晴','晨星','海棠','阿桂','小川','秋云'];
 return {id:'vendor-'+city+'-'+index,name:name[0]+given[(city+index)%given.length],
  x:x-39,y:y+5,dir:1,step:0,hat:true,job:label+'摊主',vendor:index,city,
  color:['#527561','#c4683b','#8b6046','#945775'][index],hair:index,
  greeting:'我和'+name+'一家，轮流到街上来卖'+item+'。一份 '+price+' 元。',
  reply:offer.story||'菜市场在这条街的西头。今天我在外面看摊。'}
}
export function marketCard({city,data,button,card,el,dialog,travel,counter,selected,formalCurrency=false}){
 const q=address(city,10);
 const r=card(towns[city]+'菜市场','农场一楼 · 到摊前挑菜，备齐两份食材可做一份营养餐。');
 if(formalCurrency){
  const firm=data.firms?.[city*12+10];
  const known=firm?.city===city&&firm?.sector===10&&typeof firm.open==='boolean'&&
   Number.isSafeInteger(firm.sealed)&&firm.sealed>=0;
  const status=!known?'营业状态暂未核实':
   firm.sealed?'本市场供应单位已查封，暂不可交易':
   !firm.open?'本市场供应单位当前未营业，暂不可交易':
   '本市场供应单位营业中，各摊是否可购以当班状态为准';
  el(r,'small',status)
 }
 button(r,'去菜市场',()=>{dialog.close();travel({...q,name:towns[city]+'菜市场'})});
 if(national){
  const bay=cartBay(city),cart=data.bazaars?.[city]?.find(q=>q.cart);
  if(cart){
   el(r,'p','街市 · '+cartAgent(cart).name+'在街东卖'+cart.item+'，与场内'+cart.label+'摊共用库存。');
   button(r,'去街市',()=>{dialog.close();travel(bay)})
  }else el(r,'small','街市休摊，通常在 8 点至午夜轮班营业。')
 }
 if(data.farmTrial&&city===0){
  const demo=card('农场展示台 · 小麦示范田','只在隔离试玩开放。到一楼展示台旁播种或收获，不涉及土地买卖。');
  const {plot,plotSite,seed,outdoor}=data.farmTrial;
  if(outdoor){
   el(demo,'p','远处先乘原有接驳到农场门口；到站后点「室外小麦示范田」，沿路步行到田边。');
   button(demo,'去室外小麦示范田',()=>{dialog.close();travel({field:outdoor.id})});
  }
  if(plot&&plotSite&&plotSite!==indoorFarmTrialId){
   el(demo,'p','这一批小麦种在室外，请回室外示范田查看和收获。');
  }else if(plot){
   const minutes=Math.max(0,Math.ceil((plot.readyAt-data.now)/60000));
   el(demo,'p',minutes?'正在生长，约 '+minutes+' 游戏分钟后成熟。':'这批小麦已成熟，请回展示台旁收获。');
   button(demo,'收获示范田小麦',()=>counter('harvest',{},'farmTrial'),data.paused||minutes>0);
  }else{
   el(demo,'p','用背包中一份现有小麦播种；12 游戏分钟成熟，收成放回原背包。现有：'+seed+' 份。');
   button(demo,'播种一份小麦',()=>counter('sow',{},'farmTrial'),data.paused||!seed);
  }
 }
 const stock=Object.entries(data.me.basket||{}).filter(([,n])=>n);
 if(stock.length){
  el(r,'p','菜篮 · '+stock.map(([item,n])=>item+' × '+n).join('、'));
  for(const [item] of stock)if(isMarketFruit(item))
   button(r,'吃一份'+item,()=>counter('eatFruit',{item},'produce'),data.paused||data.me.energy>=100);
  const makePicker=label=>{
   const holder=el(r,'label',label+' '),select=el(holder,'select');
   for(const [item,n] of stock)el(select,'option',item+' × '+n).value=item;
   return select
  };
  const first=makePicker('食材一'),second=makePicker('食材二');
  if(stock.length>1&&stock[0][1]<2)second.selectedIndex=1;
  const cook=button(r,'做一份营养餐',()=>{
   counter('cook',{ingredients:[first.value,second.value]},'produce')
  });
  const update=()=>{cook.disabled=data.paused||(first.value===second.value&&data.me.basket[first.value]<2)};
  first.onchange=second.onchange=update;update()
 }
 const rel=data.me.marketBonds||{};
 const offers=data.bazaars?.[city]||[];
 for(const offer of offers.slice().sort((a,b)=>Number(b.index===selected)-Number(a.index===selected))){
  const {index,name,item,price,label,available,story}=offer;
  const line=card((index===selected?'面前 · ':'')+name+' · '+label+'摊',item+' · '+price+(formalCurrency?' 联邦币':' 元')+' / 份 · '+(available?'可购':'休摊')+' · 交情 '+(rel[city*4+index]||0));
  if(story)el(line,'small',story);
  const place={city,index};
  const send=(op,label)=>button(line,label,()=>counter(op,{...place,price,item},'produce'),data.paused||!available);
  send('buy','买一份'+item);
  const own=data.me.stall;
  if(own?.city===city){
   if(own.event==='conflict'&&own.vendor===index)send('mediate','协调摊位');
   else if(own.item===10&&own.event!=='conflict')send('partner','商量拼单')
  }
 }
}
