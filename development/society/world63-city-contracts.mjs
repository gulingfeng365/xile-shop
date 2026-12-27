// A concession is a business right on one surveyed frontage. It never
// transfers the building, a bank account or ownership of the tenant firm.
import {active,cash,lease,term,publish,service,resolveRent} from './world63-city-government.mjs';
import {gatheringSite} from '../../site/city2d-routine.js';

const buy=240,buyback=192;
function eligible(f,holder,v,round){
 return !!holder&&f?.owner===holder&&f.privateOwner===true&&!f.collective&&
  f.city===v.city&&f.sector===v.sector&&(f.round??0)===round&&
  f.open&&!f.sealed&&cash(f.cash);
}
export function operatorReady(s,v){
 const c=v.contract;
 if(!c)return false;
 const f=s.firms[c.operator];
 return c.holder?eligible(f,c.holder,v,c.round):active(f);
}
const ownerOf=(s,record,id)=>!!id&&record?.holder===id&&s.firms[record.operator]?.owner===id&&
 (s.firms[record.operator].round??0)===record.round;
const notify=(s,id,text)=>{
 const p=s.people[id];
 if(p){p.history.unshift(text);p.history.length=Math.min(12,p.history.length)}
};
function nextRevision(v){
 v.revision=(v.revision??0)+1;
 delete v.application;
}
function available(v,tick){
 return v.status==='营业'&&v.contract?.type==='租赁'&&v.contract.due>tick;
}

// Only the current owner's projection receives their firm index and
// earnings. An outstanding application merely blocks a competing offer.
export function contractBoard(s,v,id){
 const c=v.contract;
 if(!c||v.kind==='公园')return;
 const mine=ownerOf(s,c,id),applied=ownerOf(s,v.application,id);
 if(!mine&&!available(v,s.tick))return;
 return {sector:v.sector,revision:v.revision??0,due:c.due,
  lease,buy,...(mine&&{operator:c.operator,revenue:c.revenue??0,
   ...(c.type==='购买'&&{buyback})}),
  pending:!!v.application,...(applied&&{application:v.application.operator,price:v.application.price})};
}

export function applyContract(s,id,a,map,check){
 check(Number.isInteger(a.city)&&Number.isInteger(a.firm),'请选择本城企业');
 const d=s.cityLife.districts[a.city],v=d?.venues.find(q=>q.plot===a.plot);
 const c=v?.contract,f=s.firms[a.firm];
 check(c&&c.licence===a.licence&&(v.revision??0)===a.revision,'门面登记已变化，请刷新');
 check(f?.owner===id,'只能为自己的企业办理');
 const landlord=s.firms[d.city*12+9];
 if(a.op==='withdraw'){
  check(ownerOf(s,v.application,id)&&v.application.operator===a.firm,'没有这项申请');
  nextRevision(v);
  return '已撤回'+v.name+'申请，未扣款';
 }
 check(eligible(f,id,v,f.round??0),'需要本市对应行业的正常营业企业');
 if(a.op==='sell'){
  check(ownerOf(s,c,id)&&a.firm===c.operator&&c.type==='购买'&&a.price===buyback,'请核对经营权与回购价');
  check(active(landlord)&&landlord.cash>=buyback&&cash(f.cash+buyback),'暂时无法回购');
  check(service(s,d,0),'登记处暂时无法受理');
  landlord.cash-=buyback;f.cash+=buyback;
  delete v.contract;nextRevision(v);v.status='待招租';v.relist=s.tick+1;
  publish(s,d,s.now,v,'经营权已回购，暂停营业',-1);
  return v.name+'经营权已退回，公司到账 '+buyback+' 元';
 }
 const price=a.op==='lease'?lease:a.op==='buy'?buy:null;
 check(price!==null&&price===a.price&&available(v,s.tick)&&a.due===c.due,'请核对租售方式、报价和到期时间');
 check(!v.application,'这间门面已有承接申请');
 check(!d.venues.some(q=>q.application?.operator===a.firm),'同一企业一次只受理一间门面');
 check(active(landlord)&&gatheringSite(map,d.city,v.block)?.plot===v.plot,'门面暂时无法办理');
 check(f.cash>=price,'企业资金不足');
 nextRevision(v);
 v.application={holder:id,operator:a.firm,round:f.round??0,price,licence:c.licence,due:c.due};
 return '已申请'+(price===buy?'购买':'租用')+v.name+'经营权，到期复核后从公司支付 '+price+' 元';
}

function issue(s,d,v,amount,operator,type,holder,round){
 const f=s.firms[operator],landlord=s.firms[d.city*12+9];
 if(amount&&(!active(landlord)||!cash(landlord.cash+amount)||f.cash<amount))return false;
 if(!service(s,d,0))return false;
 if(amount){f.cash-=amount;landlord.cash+=amount}
 v.contract={type,operator,paid:amount,registered:s.tick,licence:++d.registrations,
  ...(holder&&{holder,round,revenue:0}),...(type==='租赁'&&{due:s.tick+term})};
 v.status='营业';
 return true;
}

function register(s,d,v){
 const operator=d.city*12+v.sector,f=s.firms[operator];
 if(!active(f))return;
 const park=v.kind==='公园',purchased=v.kind==='商场'&&f.cash>=500;
 issue(s,d,v,park?0:purchased?buy:lease,operator,park?'公共':purchased?'购买':'租赁');
}

// No charge on application, no automatic renewal of private leases. A
// changed owner, reopening, failed check or exhausted budget voids the bid.
export function advanceContract(s,d,v,at,map){
 const c=v.contract;
 if(!c){
  if(!(v.relist>s.tick))register(s,d,v);
  return;
 }
 if(c.due==null||c.due>s.tick)return;
 const a=v.application;
 if(a){
  nextRevision(v);
  const f=s.firms[a.operator];
  const ok=c.licence===a.licence&&c.due===a.due&&v.status==='营业'&&
   eligible(f,a.holder,v,a.round)&&gatheringSite(map,d.city,v.block)?.plot===v.plot&&
   issue(s,d,v,a.price,a.operator,a.price===buy?'购买':'租赁',a.holder,a.round);
  if(ok){
   if(c.holder&&c.holder!==a.holder)notify(s,c.holder,v.name+'租期已满，未续扣');
   notify(s,a.holder,v.name+'登记完成，公司支付 '+a.price+' 元');
   publish(s,d,at,v,'完成经营登记，欢迎光临',1);
   return;
  }
  notify(s,a.holder,v.name+'申请到期未通过复核，未扣款');
 }
 if(c.holder){
  delete v.contract;v.status='待招租';
  notify(s,c.holder,v.name+'租期已满，未续扣');
  register(s,d,v);
  return;
 }
 resolveRent(s,d,v,at);
}
