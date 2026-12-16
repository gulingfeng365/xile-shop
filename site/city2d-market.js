import {address,resident,towns} from './city2d-jobs.js';

export const counters=[
 {x:350,y:249,label:'时蔬',goods:['小白菜','油菜','番茄','青椒']},
 {x:664,y:225,label:'果品',goods:['青梨','苹果','蜜橘','桃子']},
 {x:167,y:416,label:'田货',goods:['土豆','芋头','南瓜','玉米']},
 {x:664,y:416,label:'粮豆',goods:['黄豆','红豆','小米','糯米']}
];
export const stallName=(city,index)=>resident(city*12+10,index).name;
export const booth=(city,index,tick)=>{
 const counter=counters[index],season=(Math.floor(tick/6)+city+index)%4;
 return {city,index,name:stallName(city,index),label:counter.label,item:counter.goods[season],
  price:5+index+(city+tick+index*7)%4}
};
export function marketCard({city,data,button,card,action,el,dialog,travel,counter,selected}){
 const q=address(city,10);
 const r=card(towns[city]+'菜市场','农场一楼 · 到摊前挑菜，备齐两份食材可做一份营养餐。');
 button(r,'去菜市场',()=>{dialog.close();travel({...q,name:towns[city]+'菜市场'})});
 const stock=Object.entries(data.me.basket||{}).filter(([,n])=>n);
 if(stock.length){
  el(r,'p','菜篮 · '+stock.map(([item,n])=>item+' × '+n).join('、'));
  action(r,'做一份营养餐','produce',{op:'cook'})
 }
 const rel=data.me.marketBonds||{};
 const offers=data.bazaars?.[city]||[];
 for(const offer of offers.slice().sort((a,b)=>Number(b.index===selected)-Number(a.index===selected))){
  const {index,name,item,price,label,available,story}=offer;
  const line=card((index===selected?'面前 · ':'')+name+' · '+label+'摊',item+' · '+price+' 元 / 份 · '+(available?'可购':'休摊')+' · 交情 '+(rel[city*4+index]||0));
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
