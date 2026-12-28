// Private, isolated district model. Payroll envelopes are pre-funded per
// assignment. Retail receipts are separate from wholesale freight cash.
const day=86400000;
export const walkMs=60000;
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const key=s=>typeof s==='string'&&s.length>0&&s.trim()===s;
function check(ok,msg){if(!ok)throw new RangeError('workday: '+msg)}

export function createWorkdays({contracts,mealPrice,savings=[]}){
 check(nat(mealPrice)&&mealPrice>0&&Array.isArray(contracts)&&Array.isArray(savings),'terms');
 const people=new Set(),jobs=new Set(),wallets=new Map();
 let funding=0,openingCash=0;
 for(const {household,cash} of savings){
  check(key(household)&&nat(cash)&&!wallets.has(household),'opening savings');
  wallets.set(household,{household,cash,needs:0,consumed:0});
  openingCash+=cash;
 }
 const workers=contracts.map(c=>{
  const {cid,assignmentId,household,employerId,roleKey,homeId,district,generation,ordinal,
   wage,budget,minimumMs,outbound,inbound}=c;
  check(outbound&&inbound,'missing journey');
  const span=inbound.atMs-outbound.atMs;
  const approach=c.approachMs??walkMs;
  check(nat(approach)&&approach>=walkMs&&approach<day&&nat(c.toReturnStopMs??0),'invalid walking duration');
  if(c.counter)check(c.roleKey==='clerk'&&key(c.counter.door)&&nat(c.counter.msPerOrder)&&
   c.counter.msPerOrder>0,'invalid counter');
  check([cid,assignmentId,household,employerId,roleKey,homeId,district].every(key)&&
   !people.has(cid)&&!jobs.has(assignmentId)&&[generation,ordinal,wage,minimumMs].every(n=>nat(n)&&n>0)&&
   nat(budget)&&nat(outbound.atMs)&&nat(inbound.atMs)&&span>=minimumMs+approach+(c.toReturnStopMs??0)&&span<day&&
   [outbound,inbound].every(l=>[l.service,l.from,l.to].every(key)&&l.from!==l.to),'invalid assignment');
  people.add(cid); jobs.add(assignmentId); funding+=budget;
  if(!wallets.has(household))wallets.set(household,{household,cash:0,needs:0,consumed:0});
  return {contract:structuredClone(c),remaining:budget,phase:'home',paid:0,orders:0};
 });
 check(nat(funding+openingCash),'funding overflow');
 return {workers,wallets:[...wallets.values()],funding,openingCash,mealPrice,sales:[],paidShifts:0};
}

// Revalidate every opening. Old trips cannot credit a successor or a new
// employer. Unrelated commuters still use the original projection.
export function openWorkdays(state,family,start,end,excluded,bindings){
 const w=structuredClone(state),members=new Map();
 for(const h of family.households)for(const m of h.members)members.set(m.cid,{m,h});
 const managed=new Set(w.workers.map(p=>p.contract.cid));
 const trips=bindings.filter(b=>!managed.has(b.cid)),returns=[];
 for(const p of w.workers){
  const c=p.contract,{m,h}=members.get(c.cid)??{};
  p.resident=!!m&&m.generation===c.generation&&m.ordinal===c.ordinal&&m.household===c.household&&
   m.homeId===c.homeId&&h.district===c.district&&m.lifeState==='active'&&
   Number.isSafeInteger(m.age)&&m.age>=18&&!excluded.has(c.cid);
  p.valid=p.resident&&m.retired===false&&
   ['assignmentId','employerId','roleKey'].every(k=>m.occupation?.[k]===c[k]);
  // Interrupting employment does not move the person. Keep the last
  // physical leg until a real alighting, even across several missed shifts.
  if(!p.valid&&p.phase!=='home')p.interrupted=true;
  if(!p.resident)continue;
  if(p.phase==='work'&&p.returnMs<start){
   p.returnMs+=day*Math.ceil((start-p.returnMs)/day);
   p.interrupted=true;
  }
  // Losing the job does not cancel the ride back to the same home. This
  // leg is private to the cycle: caller-supplied bindings cannot bypass
  // the family activity owner’s normal current-assignment checks.
  if(!p.valid){
   const a=p.arrival;
   if(p.phase==='work'&&a?.work&&a.stop===c.outbound.to&&a.service===c.outbound.service&&
     a.cid===c.cid&&p.workStart<=p.returnMs&&p.returnMs<end){
    const id=['return',family.epochId,family.epochAt,c.ordinal,c.generation,p.returnMs].join(':');
    const {service,from,to}=c.inbound;
    returns.push({id,cid:c.cid,count:1,atMs:p.returnMs,service,from,to});
   }
   continue;
  }
  const trip={...c,outbound:null,inbound:null};
  for(const direction of ['outbound','inbound']){
   const leg=c[direction],n=Math.max(0,Math.ceil((start-leg.atMs)/day));
   const atMs=leg.atMs+n*day;
   if(atMs<end)trip[direction]={...leg,atMs};
  }
  trips.push(trip);
 }
 return {workdays:w,bindings:trips,returns};
}

// The timetable may cross many calls in a single checkpoint. Observe each
// accepted trip and actual alighting, never infer arrival from elapsed time.
export function workdayObserver(w){
 // A pre-upgrade checkpoint may be inside a shift, before the next
 // opening has a chance to revalidate residents and partition old orders.
 for(const p of w.workers)p.resident??=p.valid;
 for(const a of w.wallets)a.pending??=a.needs?[{district:a.district,units:a.needs}]:[];
 const people=new Map(w.workers.map(p=>[p.contract.cid,p]));
 const wallets=new Map(w.wallets.map(a=>[a.household,a]));
 function outbound(p,t){return (t-p.contract.outbound.atMs)%day===0}
 return {
  allow(trip){
   const p=people.get(trip.cid);
   if(!p)return true;
   return outbound(p,trip.atMs)?
    p.valid&&p.phase==='home'&&p.remaining>=p.contract.wage&&(!p.arrival||p.arrival.atMs+walkMs<=trip.atMs):
    p.resident&&p.phase==='work'&&trip.atMs===p.returnMs&&trip.atMs>=p.workStart;
  },
  observe(t,accepted,events){
   for(const {cid} of accepted){
    const p=people.get(cid);
    if(!p)continue;
    const c=p.contract;
    delete p.arrival;
    if(outbound(p,t)){
     p.phase='outbound';
     p.interrupted=false;
     p.returnMs=t+c.inbound.atMs-c.outbound.atMs;
    }else{
     p.phase='inbound';
     const worked=p.interrupted?0:Math.max(0,t-p.workStart-(c.toReturnStopMs??0));
     if(c.counter)p.orders+=Math.floor(worked/c.counter.msPerOrder);
     if(worked>=c.minimumMs){
      p.remaining-=c.wage;
      wallets.get(c.household).cash+=c.wage;
      p.paid++; w.paidShifts++;
     }
    }
   }
   for(const e of events){
    if(e.action!=='下车')continue;
    for(const cid of e.ids){
     const p=people.get(cid);
     if(!p||!['outbound','inbound'].includes(p.phase))continue;
     const leg=p.contract[p.phase];
     check(leg.service===e.service&&leg.to===e.stop,'wrong destination');
     const work=p.phase==='outbound';
     p.phase=work?'work':'home';
     if(work){
      p.workStart=t+(p.contract.approachMs??walkMs);
      // A missed return must wait for the next scheduled service.
      if(p.workStart>p.returnMs){
       p.returnMs+=day*Math.ceil((p.workStart-p.returnMs)/day);
       p.interrupted=true;
      }
     }
     p.arrival={cid,atMs:t,stop:e.stop,route:e.route,service:e.service,work};
    }
   }
  }
 };
}

// Fixed settlement boundaries make purchases independent of render cadence.
// Units already released by freight are the only available retail supply.
export function settleMeals(w,food,nowMs){
 const home=new Set(w.workers.filter(p=>p.resident&&p.phase==='home'&&p.arrival&&nowMs-p.arrival.atMs>=walkMs).map(p=>p.contract.household));
 const counters=new Map(),buyersByDistrict=new Map(),sales=new Map();
 for(const {contract:{counter},orders} of w.workers)if(counter){
  counters.set(counter.door,(counters.get(counter.door)??0)+orders);
 }
 for(const a of w.wallets)if((home.has(a.household)||a.residentBuyer)&&a.needs){
  for(const order of a.pending){
   if(!buyersByDistrict.has(order.district))buyersByDistrict.set(order.district,[]);
   buyersByDistrict.get(order.district).push({a,order});
  }
 }
 for(const sale of w.sales){
  sales.set(sale.district,sale);
  if(counters.has(sale.door))counters.set(sale.door,counters.get(sale.door)-sale.units);
 }
 for(const [door,pool] of Object.entries(food))for(const row of pool.accounts){
  const buyers=buyersByDistrict.get(row.district)??[];
  if(!buyers.length)continue;
  let sale=sales.get(row.district);
  if(!sale){sale={door,district:row.district,units:0};w.sales.push(sale)}
  for(const {a,order} of buyers){
   const units=Math.min(counters.get(door)??Infinity,order.units,Math.floor(a.cash/w.mealPrice),row.requested-row.shortage-sale.units);
   check(nat(units),'retail inventory');
   if(counters.has(door))counters.set(door,counters.get(door)-units);
   order.units-=units;
   a.needs-=units;a.cash-=units*w.mealPrice;a.consumed+=units;sale.units+=units;
  }
 }
 for(const a of w.wallets)if(a.pending)a.pending=a.pending.filter(o=>o.units>0);
}

export function workdayReport(w){
 const total=(rows,k)=>rows.reduce((n,r)=>n+r[k],0);
 const consumed=total(w.wallets,'consumed'),spent=consumed*w.mealPrice;
 const wages=w.funding-total(w.workers,'remaining');
 check(w.workers.every(p=>nat(p.remaining)&&nat(p.orders)&&p.remaining+p.paid*p.contract.wage===p.contract.budget)&&
  w.wallets.every(a=>nat(a.cash)&&nat(a.needs)&&nat(a.consumed)&&
   (!a.pending||a.pending.every(o=>key(o.district)&&nat(o.units))&&total(a.pending,'units')===a.needs))&&total(w.workers,'paid')===w.paidShifts&&
  nat(wages)&&nat(spent)&&wages+(w.openingCash??0)===total(w.wallets,'cash')+spent&&consumed===total(w.sales,'units'),
  'unbalanced household accounts');
 return {paidShifts:w.paidShifts,wages,spent,consumed,unmet:total(w.wallets,'needs')};
}
