import {industries as sectors,address,resident,shiftMs as period} from '../../site/city2d-jobs.js';
export class RuleError extends Error {}
function check(ok,reason='当前身份或状态无法执行此操作'){
 if(!ok)throw new RuleError(reason)
}
function employer(city,sector,name,owner=null,cash=6000){
 return {city,sector,name,owner,cash,stock:8,staff:[],debt:0,branches:1,open:true,
  sealed:0,reputation:70,contracts:0,orders:0,violations:0,hiring:true}
}
export function create(now){
 const firms=Array.from({length:36},(_,i)=>employer(Math.floor(i/12),i%12,address(Math.floor(i/12),i%12).name));
 return {now,tick:Math.floor(now/period),firms,people:{},cases:[],news:[],treasury:300000,
  npcs:Array.from({length:180},(_,i)=>({funds:i%5===4?720:200,skill:6+i%8,trust:50+i%40,loyalty:30+i%71,memory:''}))}
}
function log(s,text){
 s.news.unshift(text);s.news.length=Math.min(24,s.news.length)
}
const person=()=>({firm:null,role:null,xp:{},work:null,suspended:false,review:[],history:[]});
const validFirm=f=>f&&f.open&&!f.sealed;
function transfer(a,b,amount){
 check(Number.isSafeInteger(amount)&&amount>=0&&a.cash>=amount,'企业资金不足');
 a.cash-=amount;b.cash+=amount
}
function supplier(s,f){
 const input=sectors[f.sector].input;
 return s.firms.filter(g=>g.city===f.city&&g.sector===input&&validFirm(g)&&g.stock)
  .sort((a,b)=>Number(!!b.owner)-Number(!!a.owner)||b.stock-a.stock)[0]
}
function produce(s,f,source){
 check(validFirm(f)&&validFirm(source)&&source.stock>0,'上游缺货或已停业');
 transfer(f,source,30);source.stock--;source.orders++;f.stock+=2;
 f.cash-=2;s.treasury+=2
}
function close(s,f){
 f.open=false;f.hiring=false;
 for(const id of f.staff){
  const p=s.people[id];
  if(!p.work&&!p.review.length)Object.assign(p,{role:null,firm:null})
 }
 f.staff=f.staff.filter(id=>s.people[id].work);
 log(s,f.name+' 破产，停止招聘和履约')
}
function evidence(c,note){
 if(!c.proof.includes(note))c.proof.push(note)
}
function respond(c,choice){
 c.reply=choice;
 if(choice==='举报'||choice==='要求补件')evidence(c,'经办人记录');
 if(choice==='通知老板')c.warned=true;
 if(choice==='联系记者')c.press=true;
 if(choice==='执行')c.executed=true
}
function examine(s,c){
 const f=s.firms[c.target],boss=s.people[c.boss];
 const abuse=!c.authorized&&c.proof.length>=2;
 if(c.published)f.reputation=Math.max(0,f.reputation-5);
 if(abuse){
  if(boss){boss.suspended=true;boss.review.push(c.id)}
  else s.npcs[c.commander].trust=Math.max(0,s.npcs[c.commander].trust-25);
  const payment=Math.min(s.treasury,c.executed?160:40);
  f.cash+=payment;s.treasury-=payment;
  c.result='越权成立 · 停职调查，赔偿 '+payment;
 }else if(c.executed&&c.authorized&&c.proof.includes('违规账簿')){
  const penalty=Math.min(400,f.cash);f.cash-=penalty;s.treasury+=penalty;
  f.violations=0;f.reputation=Math.max(0,f.reputation-15);
  if(!f.cash)close(s,f);
  c.result='违规成立 · 罚款 '+penalty
 }else c.result='证据不足，解除限制';
 if(f.sealed===c.id)f.sealed=0;
 log(s,f.name+' · '+c.result)
}
function tickCases(s){
 for(const c of s.cases){
  if(c.result)continue;
  const f=s.firms[c.target];
  if(!c.reply&&!c.agent){
   const npc=s.npcs[c.deputy];
   respond(c,c.formal&&npc.loyalty>=50?'执行':npc.trust>74?'举报':npc.loyalty<50?'通知老板':'拒绝');
   npc.memory='处理公务';
   if(c.reply==='举报')npc.loyalty=Math.max(0,npc.loyalty-4)
  }
  if(!c.reply)continue; // designated human must answer personally
  if(!c.due){
   if(c.executed){
    f.sealed=c.id;evidence(c,'现场记录');
    if(c.authorized)evidence(c,'违规账簿')
   }
   if((!f.owner||f.founder!=null)&&(c.warned||c.executed)){c.appeal=true;evidence(c,'企业申诉')}
   c.due=s.tick+2
  }else if(c.due<=s.tick)examine(s,c)
 }
}
function active(p,now){return p.work&&now-p.work.last<=12000*50&&p.work.elapsed<period}
function addSite(s,f){
 const count=s.firms.reduce((n,g)=>n+(g.city===f.city?(g.sites?.length||0):0),0);
 check(count<648,'本城商业用地已满');
 (f.sites??=[]).push(count)
}
function newBusiness(s,city,sector,name,owner){
 const f={...employer(city,sector,name,owner,500),stock:0};
 addSite(s,f);s.firms.push(f);log(s,name+' 开业');return f
}
function localBusiness(s){
 // One independently funded small business per town. Founders reinvest
 // earnings and sign local supply contracts without touching human accounts.
 for(let city=0;city<3;city++){
  if(s.firms.some(f=>f.city===city&&f.founder!=null))continue;
  const sector=[6,8,10][city],firm=city*12+sector,n=firm*5+4;
  const owner=s.npcs[n],name=resident(firm,4).name+sectors[sector].place;
  if(owner.funds<500||s.firms.some(f=>f.name===name))continue;
  const f=newBusiness(s,city,sector,name,'npc:'+n);
  f.founder=n;owner.funds-=500;owner.memory='创办'+name;
  f.contract=city*12+sectors[sector].input
 }
}
function runPeriod(s){
 if(s.tick%6===1)localBusiness(s);
 tickCases(s);
 for(const [i,f] of s.firms.entries()){
  if(!validFirm(f))continue;
  const base=f.city*12,bank=s.firms[base+3],landlord=s.firms[base+9];
  if(f.debt&&s.tick%6===0){
   const paid=Math.min(110,f.cash);transfer(f,bank,paid);f.debt-=paid;
   if(paid<110){close(s,f);continue}
  }
  if(f.owner&&s.tick%6===0){
   if(f.cash<12){close(s,f);continue}
   transfer(f,landlord,12)
  }
  const households=s.npcs.slice(base*5,base*5+60);
  const market=households.reduce((a,b)=>a.funds>b.funds?a:b);
  // Return part of the city tax as a resident allowance.
  const recipient=households.reduce((a,b)=>a.funds<b.funds?a:b);
  if(s.treasury>=2&&recipient.funds<200){s.treasury-=2;recipient.funds+=2}
  const price=f.owner?22:18;
  if(f.stock&&market.funds>=price){
   market.funds-=price;f.cash+=price;f.stock--
  }
  const present=f.staff.map(k=>s.people[k]).filter(p=>active(p,s.tick*period));
  f.cover=5-present.length;
  if(!f.cover)continue;
  const who=(base+f.sector)*5;
  let role=s.tick%5;
  while(present.some(p=>p.role===role))role=(role+1)%5;
  const npc=s.npcs[who+role],job=sectors[f.sector].jobs[role];
  const source=f.contract!=null?s.firms[f.contract]:supplier(s,f);
  if(!validFirm(source)||!source.stock||f.cash<32+job.pay||f.stock>=(f.owner?4:20)*f.branches){
   npc.memory='等待资金、原料或出货';continue
  }
  produce(s,f,source);f.cash-=job.pay;npc.funds+=job.pay;npc.skill++;
  npc.memory=f.name+' · '+job.duty;
  if(f.contract!=null)f.contracts++;
  if(f.founder!=null&&f.cash>=900&&f.branches<3){
   addSite(s,f);transfer(f,landlord,350);f.branches++;log(s,f.name+' 增设门店')
  }
 }
}
export function advance(s,now){
 check(Number.isSafeInteger(now)&&now>=s.now,'时钟回退');
 const until=Math.floor(now/period);
 while(s.tick<until){s.tick++;runPeriod(s)}
 s.now=now
}
function leave(s,id,p){
 check(!p.work&&!p.review.length&&!s.cases.some(c=>!c.result&&(c.boss===id||c.agent===id)),'请先处理当班或案件');
 if(p.firm!==null){
  const f=s.firms[p.firm];f.staff=f.staff.filter(k=>k!==id)
 }
 p.firm=p.role=null
}
export function act(s,id,a){
 const p=s.people[id]??=person(),f=s.firms[a.firm],own=f&&f.owner===id;
 const current=s.firms[p.firm],w=p.work,industry=sectors[current?.sector],job=industry?.jobs[p.role];
 const xp=p.xp[p.firm]||0;
 let delta=0,message='已办理';
 check(!p.suspended||a.type==='hearing','停职期间请先出席听证');
 check(a.firm===undefined||Number.isInteger(a.firm)&&f);
 switch(a.type){
 case 'apply':{
  const j=sectors[f?.sector]?.jobs[a.role];
  check(validFirm(f)&&f.hiring&&Number.isInteger(a.role)&&j);
  check(!f.staff.some(k=>s.people[k].role===a.role),'岗位已有人任职');
  check(!j.requires||p.firm===a.firm&&xp>=j.requires&&f.reputation>=50,'任命需要本单位履历和良好信誉');
  leave(s,id,p);p.firm=a.firm;p.role=a.role;f.staff.push(id);
  message=j.requires?'通过资格审查，获任命为'+j.title:'入职成功 · '+j.title;
  if(j.requires)log(s,f.name+' · '+j.title+' 已获任命');
  break
 }
 case 'quit':leave(s,id,p);break;
 case 'start':
  check(validFirm(current)&&job&&!w,'无法接班');
  p.work={elapsed:0,last:s.now,done:false};message='开始值班 · '+job.duty;break;
 case 'pulse':
  check(w);
  if(s.now-w.last<=12000*50)w.elapsed=Math.min(period,w.elapsed+s.now-w.last);
  w.last=s.now;return 0;
 case 'duty':
  check(w&&!w.done&&validFirm(current)&&current.cash>=32+job.pay);
  produce(s,current,current.contract==null?supplier(s,current):s.firms[current.contract]);
  current.cash-=job.pay;w.escrow=job.pay;w.done=true;message=job.duty+'完成，产出两份'+industry.product;break;
 case 'deliver':{
  check(w?.done&&!w.delivered&&validFirm(current)&&validFirm(f)&&current.stock&&f.cash>=32&&
   f.city===current.city&&sectors[f.sector].input===current.sector&&
   (f.contract==null||f.contract===p.firm),'客户未下单或库存不足');
  check(f.stock<20*f.branches,'下游暂时不需要补货');
  produce(s,f,current);w.delivered=true;
  current.reputation=Math.min(100,current.reputation+1);
  message=f.name+' 签收了'+industry.product+'，单位收到 30';break
 }
 case 'cancel':check(w);current.cash+=w.escrow||0;p.work=null;if(!current.open)leave(s,id,p);break;
 case 'pay':
  check(w?.done&&w.elapsed===period&&w.escrow===job.pay,'工时、任务或薪资资金不足');
  delta=w.escrow;p.xp[p.firm]=xp+1;p.work=null;
  message='工资入账 +'+delta;if(!current.open)leave(s,id,p);break;
 case 'found':{
  const name=typeof a.name==='string'&&a.name.trim();
  check(name&&name.length<=16&&!s.firms.some(g=>g.name===name),'请使用未注册的名称，最多 16 字');
  check(Number.isInteger(a.city)&&a.city>=0&&a.city<3&&Number.isInteger(a.sector)&&a.sector>=3&&a.sector<12);
  delta=-500;newBusiness(s,a.city,a.sector,name,id);break
 }
 case 'invest':check(own&&f.open);f.cash+=100;delta=-100;break;
 case 'draw':check(own&&validFirm(f)&&!f.debt&&f.cash>=250);f.cash-=50;delta=50;break;
 case 'hiring':check(own&&validFirm(f));f.hiring=!f.hiring;break;
 case 'contract':{
  const g=s.firms[a.source];
  check(own&&validFirm(f)&&Number.isInteger(a.source)&&validFirm(g)&&g.city===f.city&&g.sector===sectors[f.sector].input);
  f.contract=a.source;message='签约 '+g.name+' · 每批 30';break
 }
 case 'loan':{
  check(own&&validFirm(f)&&!f.debt);
  const bank=s.firms[f.city*12+3];check(validFirm(bank));transfer(bank,f,500);f.debt=550;break
 }
 case 'expand':check(own&&validFirm(f));check(f.cash>=350);addSite(s,f);transfer(f,s.firms[f.city*12+9],350);f.branches++;break;
 case 'evade':check(own&&validFirm(f)&&s.treasury>=20&&!f.violations);
  s.treasury-=20;f.cash+=20;f.violations++;break;
 case 'complain':
 case 'order':{
  check(validFirm(f)&&f.sector>=3&&!s.cases.some(c=>!c.result&&c.target===a.firm),'已有案件或目标不可查');
  const direct=a.type==='order',base=f.city*12;
  check(!direct||current?.city===f.city&&current.sector<=1&&job.requires&&validFirm(current));
  check(!direct||!s.cases.some(c=>c.boss===id&&!c.result),'请先完成当前调查');
  check(direct||p.nextComplaint==null||s.tick>=p.nextComplaint,'每个游戏日可投诉一次');
  if(!direct)p.nextComplaint=s.tick+6;
  const units=direct&&a.large?8:2,cost=units*8;
  check(s.treasury>=cost);s.treasury-=cost;
  const police=s.firms[base+1];
  const agent=police.staff.find(k=>k!==id&&s.people[k].role<3&&!s.people[k].suspended);
  const formal=!direct||!!a.formal;
  s.cases.push({id:s.cases.length+1,target:a.firm,boss:direct?id:null,agent,commander:base*5+4,
   complainant:direct?null:id,deputy:(base+1)*5+s.tick%3,formal,units,cost,authorized:!!f.violations&&formal,proof:formal?['签发文件']:[],result:''});
  message='已立案 · 调派 '+units+' 人，公务车 '+units/2+' 辆';break
 }
 case 'reply':case 'appeal':case 'publish':case 'audit':case 'retain':{
  const c=s.cases.find(c=>c.id===a.caseId&&!c.result);check(c);
  const target=s.firms[c.target],local=current?.city===target.city;
  if(a.type==='reply'){
   check(c.agent===id&&!c.reply&&['执行','要求补件','拒绝','举报','通知老板','联系记者'].includes(a.choice));
   respond(c,a.choice)
  }else if(a.type==='retain'){
   check(c.agent===id);evidence(c,'原始指令')
  }else if(a.type==='appeal'){
   check(target.owner===id&&(c.warned||target.sealed)&&!c.appeal);
   if(a.lawyer){transfer(target,s.firms[target.city*12+2],30);evidence(c,'律师函')}
   c.appeal=true;evidence(c,'企业申诉')
  }else if(a.type==='publish'){
   check(local&&current.sector===11&&c.press&&!c.published);
   c.published=true;evidence(c,'采访材料');log(s,target.name+' 调查引发媒体关注')
  }else{
   check(local&&current.sector===2&&p.role===3);evidence(c,'监察复核')
  }
  break
 }
 case 'hearing':{
  check(p.review.length);const c=s.cases[p.review.shift()-1];
  p.suspended=!!p.review.length;
  if(c.proof.length>=3){
   p.xp[p.firm]=0;
   if(!p.suspended){current.staff=current.staff.filter(k=>k!==id);current.cash+=p.work?.escrow||0;p.work=null;p.firm=p.role=null}
   message='听证裁定免职'
  }else message='完成听证，恢复职务';
  log(s,message);break
 }
 default:throw new RuleError('未知操作')
 }
 p.history.unshift(message);p.history.length=Math.min(12,p.history.length);
 return delta
}
export function view(s,id){
 const me=s.people[id]||person(),workplace=s.firms[me.firm];
 const cases=[];
 for(const c of s.cases){
  const target=s.firms[c.target],local=workplace?.city===target.city;
  const agent=c.agent===id,boss=c.boss===id,owner=target.owner===id&&(c.warned||c.executed),
   media=local&&workplace.sector===11&&c.press,audit=local&&workplace.sector===2&&me.role===3;
  if(!(agent||boss||owner||media||audit||c.published||c.result||c.complainant===id))continue;
  cases.push({id:c.id,target:target.name,agent,boss,owner,media,audit,units:c.units,formal:c.formal,
   proof:agent||boss||audit?c.proof:[],reply:agent||audit?c.reply:c.reply?'已处理':'',appeal:c.appeal,published:c.published,result:c.result})
 }
 return {now:s.now,me,news:s.news,treasury:s.treasury,cases:cases.reverse().filter((c,i)=>!c.result||i<40),
  firms:s.firms.map(({owner,staff,violations,...f},i)=>({...f,mine:owner===id,violations:owner===id?violations:undefined,
   staff:staff.map(k=>s.people[k].role),crew:sectors[f.sector].jobs.map((j,r)=>{
    const n=(f.city*12+f.sector)*5+r;
    return {...resident(f.city*12+f.sector,r),memory:s.npcs[n].memory}
   })}))}
}
