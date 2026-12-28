// Isolated adapter from a closed nationwide attendance summary to #26.
// The 768,678 work sites have no identity join to the 1,184 representative
// firms. Allocate ONLY each district's totals, preserve every cent/shift
// and mark the split as estimated. Never back-write estimated assignments.
import {check,sum,allocate,payroll,sectorKeys} from './calibration.mjs';
import {add,requireInt,shiftPay} from './money.mjs';
import {minimum} from './basket.mjs';

const shape='xl5_macro_attendance_v1';
const total=(a,k)=>sum(a,r=>r[k]);
export function workSplit(plans,batch){
  check(plans.length===4&&sectorKeys.every((id,i)=>plans[i]?.industry===id&&
    plans[i].district===batch.district),'work district');
  const active=requireInt(batch.active,4),shifts=requireInt(batch.shifts,4),money=requireInt(batch.gross);
  const initial=total(plans,'workers'),seats=total(plans,'seats');
  const payees=requireInt(batch.payees,1);
  check(payees<=batch.population&&payees<=shifts&&active<=seats&&shifts<=60*payees&&
    money>=shiftPay(minimum,shifts)-Math.ceil(payees/2),'inconsistent paid work');
  const opening=plans.map(p=>p.workers);
  const places=active<=initial?allocate(active,opening):
    allocate(active-initial,plans.map(p=>p.seats-p.workers)).map((n,i)=>n+opening[i]);
  const hours=allocate(shifts,places);
  const costs=plans.map((p,i)=>payroll(p,places[i]));
  const gross=allocate(money,costs);
  return plans.map((p,i)=>{
    check(places[i]>0&&places[i]<=p.seats&&hours[i]>0&&gross[i]>0,'unsupported work cell');
    return {active:places[i],shifts:hours[i],gross:gross[i],estimated:true};
  });
}

// Called between initialize and prepareOrders, once for each verified
// month. The caller must check the upstream receipt chain, not accept
// an amount or timestamp from a browser. All checks precede mutation.
export function bindAttendance(eco,params,receipt,verify){
  const q=eco.xl5;
  check(q.variant==='joint'&&params.variant==='joint'&&!q.pending&&receipt?.schema===shape&&
    receipt.formal===false&&receipt.unit==='cent-v2'&&receipt.month===eco.periodIndex+1&&
    receipt.sourceDays===30&&receipt.hoursPerShift===4&&receipt.shiftsPerMonth===44&&
    typeof receipt.digest==='string'&&/^[a-f0-9]{64}$/.test(receipt.digest)&&
    (q.workHeads?.length??0)===receipt.month-1&&
    (receipt.month===1?receipt.previous===undefined:q.workHeads.at(-1)===receipt.previous)&&
    !q.workHeads?.includes(receipt.digest)&&typeof verify==='function'&&verify(receipt)===true,
    'unverified attendance');
  const byId=new Map(receipt.rows.map(r=>[r.district,r]));
  check(byId.size===296&&receipt.rows.length===296&&params.districts.length===296,'incomplete paid month');
  const bindings=[];
  for(const d of params.districts){
    const batch=byId.get(d.id);
    check(batch&&batch.population===d.residents&&batch.city===d.city,'work scope');
    const plans=params.rows.filter(p=>p.district===d.id);
    const split=workSplit(plans,batch);
    for(const [i,plan] of plans.entries()){
      const firm=eco.enterprises[plan.id];
      check(firm?.status==='active'&&firm.region===d.id&&firm.industry===plan.industry,'closed or absent employer');
      bindings.push([firm,split[i]]);
    }
  }
  check(bindings.length===1184&&new Set(bindings.map(x=>x[0])).size===1184&&
    ['active','shifts','gross','payees','population'].every(key=>total(receipt.rows,key)===requireInt(receipt[key],1))&&
    receipt.population===25000000,'paid totals');
  for(const [firm,work] of bindings){
    const z=firm.xl5;
    z.work={...work,month:receipt.month};
    // Paid hours affect productive capacity, while physical seats and
    // equipment remain those of the original game. No annualization.
    firm.productivity=z.productivity*(work.shifts/44)/work.active;
  }
  (q.workHeads??=[]).push(receipt.digest);
  q.workMonth=receipt.month;
  return {cells:bindings.length,estimated:true};
}

export function wageCost(z,workers){
  if(!z.work)return payroll(z,workers); // standard 44-shift forecast
  check(z.work.active===workers&&z.work.estimated===true,'mismatched shift headcount');
  return requireInt(z.work.gross);
}
export function verifyWorkPeriod(eco){
  const q=eco.xl5;
  if(!q.workHeads)return;
  check(q.workMonth===eco.periodIndex+1&&Object.values(eco.enterprises).every(e=>
    e.status!=='active'||e.xl5.work?.month===q.workMonth),'new attendance required');
}
export function verifyWorkTotals(rows,receipt){
  check(rows.length===receipt.rows.length,'work result scope');
  const byId=new Map(rows.map(q=>[q.id,q]));
  for(const r of receipt.rows){
    const q=byId.get(r.district);
    check(q?.payroll===r.gross&&q.wageShifts===r.shifts,'work settlement mismatch');
  }
  check(add(...rows.map(q=>q.payroll))===receipt.gross,'national paid work');
}
