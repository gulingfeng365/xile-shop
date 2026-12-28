// Offline only. The default clock visits the same stage boundaries immediately.
// Pass --realtime for 40 minutes of elapsed-time growth at 1.5x.
import {crops,farmTime} from '../site/city2d-farm-crops.js';
import {farmTrade} from '../development/society/world63-farm-trade.mjs';

const realtime=process.argv.includes('--realtime');
const start=performance.now(),rate=1.5;
let virtual=0;
const now=()=>Math.floor((realtime?performance.now()-start:virtual)*rate);
const wait=async ms=>{
 if(realtime)await new Promise(resolve=>setTimeout(resolve,ms));
 else virtual+=ms;
};
const verify=(ok,message)=>{if(!ok)throw Error(message)};
const location={room:'district-0-10:1',x:420,y:250};
let f={city:0,sector:10,open:true,cash:6000,stock:0,farmProduce:{苹果:20}};
let s={now:0,firms:[]};
s.firms[10]=f;
let people=Array.from({length:4},()=>({deposit:100}));
const jobs=[];
const owner=i=>people[Math.floor(i/4)];
let sold=0,cost=0,revenue=0;
function act(i,fields){
 const person=owner(i),crop=crops[i];
 const cmd={type:'produce',item:crop.name,city:0,slot:i%4,revision:person.farmRevision??0,...fields};
 s.now=now();
 const [delta]=farmTrade(s,person,cmd,location,verify);
 person.deposit+=delta;
 verify(f.cash+people.reduce((a,b)=>a+b.deposit,0)===6400,'cash not conserved');
 return delta;
}
for(const [i,c] of crops.entries()){
 const debit=act(i,{op:'plant',price:c.cost,source:'farm'});
 verify(debit===-c.cost,'wrong seed price');
 cost-=debit;
 jobs.push({i,c,lot:owner(i).farmBeds[i%4]});
}
for(const {i,c,lot} of jobs.sort((a,b)=>a.lot.readyAt-b.lot.readyAt)){
 while(now()<lot.readyAt){
  const due=Math.ceil((lot.readyAt-now())/rate);
  if(due>3500){
   const before=JSON.stringify({f,people});
   let rejected=false;
   try{act(i,{op:'reap',batch:lot.batch})}catch(e){rejected=e.message.includes('尚未成熟')}
   verify(rejected&&before===JSON.stringify({f,people}),'early harvest changed state');
  }
  await wait(Math.max(1,Math.min(90000,due+10)));
  ({f,people}=JSON.parse(JSON.stringify({f,people})));
  s.firms[10]=f;
 }
 const person=owner(i);
 verify(farmTime(person.farmBeds[i%4],now()).stage===4,'not yet ripe');
 act(i,{op:'reap',batch:lot.batch});
 verify(person.basket[c.name]===c.yieldUnits,'wrong harvest');
 const gross=act(i,{op:'deliver',expected:c.yieldUnits,quantity:c.yieldUnits,price:c.bid});
 verify(gross===c.yieldUnits*c.bid&&person.basket[c.name]===0,'sale mismatch');
 sold+=c.yieldUnits;revenue+=gross;
}
verify(people.every(p=>p.farmRevision===12&&!Object.keys(p.farmBeds).length),'incomplete plots');
verify(Object.values(f.farmProduce).reduce((a,b)=>a+b,0)+(f.farmSeeds??0)===20-crops.length+sold,'stock mismatch');
console.log({realtime,sold,cost,revenue,balances:people.map(p=>p.deposit)});
