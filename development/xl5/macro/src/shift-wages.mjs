// Payroll valuation of settled shifts for the isolated joint scenario.
// Only the authoritative posting service can change a wallet. This reader
// accepts job indices and monthly rates, never a legacy cash wage.
import manifest from '../manifest.json' with {type:'json'};
import {minimum,median} from './basket.mjs';
import {check} from './calibration.mjs';
import {requireInt,prorate} from './money.mjs';

export const rules=Object.freeze({...manifest.isolatedScenario.calculationRules});
check(!rules.legacyFallback&&rules.missingRate==='reject'&&rules.shifts===44&&rules.hoursPerShift===4&&
  rules.reference==='PLN'&&rules.minimumGrossCents===minimum&&rules.nationalMedianGrossCents===median,
  'inconsistent PLN contract');

// #1316 government, safety, judiciary, finance, health, education, shops,
// industry, logistics, construction, farming and tourism, in roster order.
export const grouping=Object.freeze(['services','services','services','services','services','services',
  'services','manufacturing','services','construction','agriculture','services']);
const grades=5;
export function districtRates(params){
  check(params?.variant==='joint'&&Array.isArray(params.rows),'joint salary schedule required');
  const result=new Map();
  for(const row of params.rows){
    const {district,industry,salaries}=row;
    check(typeof district==='string'&&district&&grouping.includes(industry)&&
      Array.isArray(salaries)&&salaries.length===grades,'missing PLN schedule');
    const table=result.get(district)??new Uint32Array(grades*grouping.length);
    for(let k=0;k<grouping.length;k++)if(grouping[k]===industry){
      for(let i=0;i<grades;i++){
        const salary=requireInt(salaries[i],minimum);
        check(salary*60<=0xffffffff&&!table[grades*k+i],'duplicate or overflowing rate');
        table[grades*k+i]=salary;
      }
    }
    result.set(district,table);
  }
  check(result.size>0&&[...result.values()].every(t=>t.every(v=>v>=minimum)),'missing PLN rate');
  return result;
}

// Each period accumulates unrounded fractions until the employee's next
// paid shift, including after a change of grade. At most two shifts/day.
// A complete 44-shift contract always settles to the exact quoted cents.
export function shiftSlice(monthlyCents,shifts,priorNumerator=0){
  requireInt(monthlyCents,minimum);requireInt(shifts);requireInt(priorNumerator);
  check(shifts<=2,'daily shift count');
  const numerator=requireInt(priorNumerator+monthlyCents*shifts);
  return {numerator,gross:prorate(numerator,1,rules.shifts)-prorate(priorNumerator,1,rules.shifts)};
}
const worked=8,rest=32,second=16;
const rounded=n=>Math.floor((n+22)/44);

// A single pass over original occupied posts. This disposable accumulator
// has no balance, player identifiers, transfers, issue or persistence API.
// Reject malformed, duplicated or out-of-order input before changing totals.
export function monthWages(rates,size,offset=0){
  requireInt(offset);check(offset%30===0&&Number.isSafeInteger(offset+30),'invalid month boundary');
  requireInt(size,1);
  check(rates instanceof Uint32Array&&rates.length===grades*grouping.length&&
    rates.every(n=>n>=minimum&&n*60<=0xffffffff),'missing PLN rate');
  const schedule=rates.slice(),units=new Uint32Array(size),shifts=new Uint8Array(size);
  const next=new Uint32Array(size),counts=new Uint8Array(size);
  let last=0,gross=0,paid=0;
  function day(book,state){
    const {report,flags,events,careers:{holders,relief}}=state;
    const {sector,role}=book;
    check(report.day===offset+last+1&&last<30&&holders.length===role.length&&sector.length===role.length&&
      relief.length===role.length&&flags.length===size&&events.length===size,'invalid payroll day');
    counts.fill(0);
    let people=0,temporary=0,paidShifts=0;
    for(let r=0;r<holders.length;r++){
      if(!holders[r]){check(!relief[r],'vacant substitute');continue}
      const holder=holders[r]-1,i=(relief[r]||holders[r])-1;
      check(i>=0&&i<size&&holder>=0&&holder<size&&sector[r]<grouping.length&&role[r]<grades,
        'bad payroll assignment');
      if(relief[r]){
        check((events[holder]&rest)&&!(flags[holder]&worked)&&(flags[i]&worked),'invalid relief');
        temporary++;
      }
      if(!(flags[i]&worked))continue;
      check(!counts[i]&&!(events[i]&(32|64|128))&&!(flags[i]&3),'duplicate or ineligible shift');
      const count=events[i]&second?2:1;
      counts[i]=count;people++;paidShifts+=count;
      next[i]=units[i]+count*schedule[sector[r]*grades+role[r]];
    }
    check(people===report.worked&&temporary===report.temporary&&paidShifts===report.paidShifts,
      'attendance mismatch');
    let cents=0;
    for(let i=0;i<size;i++)if(counts[i]){
      cents+=rounded(next[i])-rounded(units[i]);
      shifts[i]+=counts[i];units[i]=next[i];
    }
    last++;gross+=cents;paid+=paidShifts;
    return {day:offset+last,gross:cents,people,paidShifts,temporary};
  }
  function close(consume){
    check(last===30,'incomplete payroll');
    let total=0,count=0,workers=0;
    for(let i=0;i<size;i++){
      const amount=rounded(units[i]);
      total+=amount;count+=shifts[i];
      if(shifts[i])workers++;
      consume(i,amount,shifts[i]);
    }
    check(total===gross&&count===paid,'shift reconciliation');
    return {gross,paid,workers};
  }
  return {day,close};
}
