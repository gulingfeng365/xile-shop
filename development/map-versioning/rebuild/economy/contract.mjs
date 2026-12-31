// Position and offer evidence are supplied by the owner (not a request
// body). A role in the directory can be unpriced. A funded offer is not
// attendance, and its rate by itself is not an amount to credit.
import {shiftMs} from '../../../../site/city2d-jobs.js';
import {roleRecord} from './catalog.mjs';
export const referenceMs=shiftMs;
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const positive=n=>nat(n)&&n>0;
const text=s=>typeof s==='string'&&s.trim().length>0;
export function evaluateOpening({role,employer,terms,extra=null}){
 const r=role&&roleRecord(role.sector,role.key);
 if(!role||!r&&(!extra||!extra.proposed||extra.sector!==role.sector||extra.key!==role.key||
    !extra.key.startsWith('extra:')||!text(extra.title)||!text(extra.duty)))return {state:'unknown-role'};
 const unavailable=state=>({state,rate:null,affordableShifts:0,vacancies:0});
 if(!employer||employer.sector!==role.sector||!nat(employer.id)||employer.verified!==true||
    !employer.open||employer.sealed||!employer.hiring)return unavailable('closed');
 if(!terms||terms.employerId!==employer.id||terms.sector!==role.sector||terms.roleKey!==role.key||
    terms.currency!=='联邦币'||terms.shiftMs!==referenceMs||!positive(terms.wagePerShift)||
    !text(terms.authority)||terms.revision!==employer.revision||!text(employer.revision))
   return unavailable('unpriced');
 if(!positive(terms.capacity)||!nat(terms.filled)||terms.filled>terms.capacity||
    terms.verifiedIncumbents!==true||!nat(employer.spendable))return unavailable('unverified');
 const rate=terms.wagePerShift,affordableShifts=Math.floor(employer.spendable/rate);
 const vacancies=Math.min(terms.capacity-terms.filled,affordableShifts);
 return {rate,affordableShifts,vacancies,state:vacancies?'available':terms.capacity===terms.filled?'full':'unfunded'};
}
export function earned({rate,workedMs,priorCarry=0}){
 if(!positive(rate)||!nat(workedMs)||!nat(priorCarry)||priorCarry>=referenceMs)
   throw Error('invalid verified work interval');
 const gross=BigInt(rate)*BigInt(workedMs)+BigInt(priorCarry);
 const carry=Number(gross%BigInt(referenceMs));
 const amount=Number(gross/BigInt(referenceMs));
 if(!nat(amount))throw Error('payroll overflow');
 return {rate,workedMs,priorCarry,carry,amount};
}
// Clock anchors come from the authorized check-in and the last required
// task. The flight must also complete successfully; the return train,
// reconnect delay, paused time and browser clock never extend the duty.
export function workInterval(start,end,finishMs){
 if(![start?.worldMs,start?.motionMs,end?.worldMs,end?.motionMs,finishMs].every(nat)||
    end.motionMs>finishMs||end.motionMs<=start.motionMs||end.worldMs<=start.worldMs)
    throw Error('unconfirmed motion');
 const t=end.motionMs-start.motionMs,elapsed=end.worldMs-start.worldMs;
 if(elapsed<Math.floor(t*1.5)||elapsed>t*50+1)throw Error('inconsistent dual clock');
 return elapsed;
}
