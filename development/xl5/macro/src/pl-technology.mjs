// Estimate output units from actual annual hours and gross output per
// hour, before observed sales and hiring. No GDP, tax or prices index
// enters the quantity formula. Costs reflect measured intermediate use.
import {calibration,bps,check,rate,sectorKeys,sectors,sum} from './calibration.mjs';
import reference from '../fixtures/poland-na.json' with {type:'json'};
import {groups} from './pl-national.mjs';
import {cents,requireInt} from './money.mjs';

export function productionInputs(rows){
  const data={};
  for(const id of sectorKeys){
    const group=groups[id].map(k=>rows[k]);
    const output=sum(group,q=>requireInt(q.P1,1));
    const inputs=sum(group,q=>requireInt(q.P2,1));
    const hours=sum(group,q=>requireInt(q.hours.EMP_DC,1));
    const workers=sum(group,q=>requireInt(q.EMP_DC,1));
    check(inputs<output&&workers<=hours,'production observations');
    const grossRate=output/hours,annualHours=hours/workers;
    const hourUnit=['services','construction'].includes(id);
    const monthHours=Math.min(44*4,annualHours/12);
    const quote=hourUnit?cents(grossRate.toFixed(6)):sectors[id].quote;
    const units=hourUnit?monthHours:monthHours*grossRate*100/quote;
    data[id]={grossRate,annualHours,monthHours,hourUnit,quote,units,material:rate(inputs/output)};
  }
  return data;
}
export function localTechnology(reference,efficiency,local){
  // Time remains physical. Differences in output mix affect the value
  // billed per hour. A worker cannot sell 300 hours in a 176-hour month.
  const units=reference.hourUnit?reference.units:reference.units*efficiency/10000;
  const price=bps(reference.quote,reference.hourUnit?bps(local,efficiency):local);
  return {productivity:Math.floor(units*100)/100,price,material:reference.material};
}

export async function annualPlan(source,year=2025){
  const inputs=productionInputs(reference.years[year].rows);
  const p=await calibration(source,'joint',(id,efficiency,local)=>localTechnology(inputs[id],efficiency,local));
  return {p,inputs};
}
