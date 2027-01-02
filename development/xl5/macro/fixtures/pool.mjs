import {check,sum} from '../src/calibration.mjs';
import {requireInt} from '../src/money.mjs';
const total=a=>a.reduce((s,v)=>requireInt(s+v),0);

// #26 returns are one national envelope. Partition the actual withholding
// contributions and funded returns solely to bound SQLite preview memory.
// A group shares one real withholding receipt. No district gets a new
// opening balance, no payments are moved between workers or charities.
export function pools(columns){
 const groups=[],short=[];
 for(const [i,q] of columns.entries()){
  const slack=total(q.charges)-total(q.returned);
  if(slack<0)short.push({i,slack});
  else groups.push({list:[i],slack});
 }
 short.sort((a,b)=>a.slack-b.slack);
 for(const q of short){
  const next={list:[q.i],slack:q.slack};
  while(next.slack<0){
   // Smallest solvent group that covers this gap, otherwise merge the
   // largest available balance and continue. Reuse only residual room.
   groups.sort((a,b)=>a.slack-b.slack);
   const k=groups.findIndex(a=>a.slack+next.slack>=0);
   const partner=groups.splice(k,1)[0];
   check(partner,'unfunded national returns');
   next.slack+=partner.slack;
   next.list.push(...partner.list);
  }
  groups.push(next);
 }
 const all=groups.flatMap(q=>q.list);
 check(new Set(all).size===columns.length&&all.length===columns.length,'pool coverage');
 return {lists:groups.map(q=>q.list),shortDistricts:short.length,shared:sum(short,q=>-q.slack)};
}
export function combine(members){
 const pool=members.map(m=>m.district);
 const n=sum(members,m=>m.records.length);
 const {period,worldMs}=members[0];
 check(members.every(q=>q.period===period&&q.worldMs===worldMs&&q.firms.length===4)&&
   new Set(pool).size===members.length,'inconsistent clearing scope');
 const batch={pool,district:pool[0],period,worldMs,firms:members.flatMap(s=>s.firms)};
 for(const key of ['flags','records','spend','returned','charges','opening']){
  const Type=key==='flags'?Uint8Array:Uint32Array;
  const vector=batch[key]=new Type(n);
  let pos=0;
  for(const q of members){
   check(q[key] instanceof Type&&q[key].length===q.records.length,'invalid bank column');
   vector.set(q[key],pos);pos+=q[key].length;
  }
 }
 return batch;
}
