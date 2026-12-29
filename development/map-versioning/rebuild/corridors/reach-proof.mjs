import assert from 'node:assert/strict';
import {put} from '../artifact.mjs';
import {policy} from '../station-policy.mjs';
import {approved,checked,screenHash} from './evidence.mjs';
import {fareHash} from './fare.mjs';
export const reachHash='9363828366b2172a3960ed81cc3ac9b3b63cd9f8aa361fa5934b1428523bb967';
export const residentOptions=q=>q.cost&&(q.reason==='demand'||q.residents==='demand'||!q.reason||q.residents===null);
export function readReach(file){
  const receipt=checked(file,reachHash);
  assert.deepEqual(receipt.pin,approved);
  assert.equal(receipt.screenHash,screenHash);
  assert.equal(receipt.tariff,fareHash);
  assert.deepEqual(receipt.policy,policy);
  assert.equal(new Set(receipt.rows.map(r=>r.line)).size,3605);
  return receipt;
}
if(import.meta.main){
  const [file,out]=process.argv.slice(2);
  const {rows,...source}=readReach(file);
  const unique=fn=>rows.filter(r=>r.trials.some(fn)).length;
  const max=(q,minutes)=>q.cost&&q.cost.passengerMinutes<=minutes&&
    (q.reason==='demand'||q.residents==='demand');
  const opportunities={oldStreet:unique(q=>q.streetMs),allDoors:unique(q=>q.cost),
    aboveBudget:unique(q=>max(q,Infinity)),withinTwoHours:unique(q=>max(q,120)),
    withinThreeHours:unique(q=>max(q,180))};
  put(out,{...source,reachHash,opportunities});
}
