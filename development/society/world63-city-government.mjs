// Only the existing city offices can issue licences and resolve claims.
// Both departments draw on the daily ceiling and the shared treasury.
import {towns} from '../../site/city2d-jobs.js';
import {localDay} from '../../site/city2d-leisure.js';
export const cash=n=>Number.isSafeInteger(n)&&n>=0;
export const active=f=>f?.open&&!f.sealed&&!f.owner&&cash(f.cash);
export const lease=6,term=6;

export function publish(s,d,at,venue,title,effect){
 const item={at,edition:++d.sequence,block:venue.block,title:venue.name+title,effect};
 d.bulletin=item;
 d.publishedDay=localDay(at);
 d.headlines=[{...item,direct:0,forwarded:0},...(d.headlines??[])].slice(0,6);
 s.news.unshift(towns[d.city]+' · '+item.title);
 s.news.length=Math.min(24,s.news.length);
}

export function service(s,d,sector){
 const office=s.firms[d.city*12+sector];
 if(!active(office)||!cash(office.cash+1)||d.spent>=d.budget||!cash(s.treasury-1))return false;
 d.spent++;s.treasury--;office.cash++;
 if(sector===2)d.justice=(d.justice??0)+1;
 return true;
}

export function resolveRent(s,d,v,at){
 const c=v.contract,tenant=s.firms[c.operator],landlord=s.firms[d.city*12+9];
 if(!active(landlord)||!cash(landlord.cash+lease))return;
 if(v.status==='争议中'){
  const claim=d.cases.find(q=>q.licence===c.licence&&!q.result);
  if(!claim||s.tick<=claim.filed||!service(s,d,2))return;
  claim.closed=s.tick;
  if(!active(tenant)||tenant.cash<claim.amount){
   claim.result='解除租约';v.status='待招租';v.relist=s.tick+6;
   delete v.contract;
   publish(s,d,at,v,'租约解除，暂停营业',-1);
   return;
  }
  claim.result='调解补缴';v.status='营业';
  publish(s,d,at,v,'完成调解，恢复营业',1);
 }else if(!active(tenant)||tenant.cash<lease){
  v.status='争议中';
  d.cases.unshift({licence:c.licence,plot:v.plot,filed:s.tick,amount:lease});
  d.cases.length=Math.min(12,d.cases.length);
  publish(s,d,at,v,'欠租立案，暂停营业',-1);
  return;
 }
 tenant.cash-=lease;landlord.cash+=lease;c.paid+=lease;c.due=s.tick+term;
}
