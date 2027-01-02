import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {stageR1262WorkforceTradeTime,tradeTimePairs} from './stage-r1262-workforce-trade-time.mjs';
const src={workforce:readFileSync(process.argv[2],'utf8'),society:readFileSync(process.argv[3],'utf8')};
const out=Object.fromEntries(Object.entries(src).map(([kind,s])=>[kind,stageR1262WorkforceTradeTime(kind,s)]));
for(const k of Object.keys(src)){
 assert.throws(()=>stageR1262WorkforceTradeTime(k,out[k]));
 assert.throws(()=>stageR1262WorkforceTradeTime(k,src[k]+' '));
 assert.equal(spawnSync(process.execPath,['--input-type=module','--check'],{input:out[k],encoding:'utf8'}).status,0);
}
assert.throws(()=>stageR1262WorkforceTradeTime('unknown',src.workforce));
const extract=(s,a,b)=>{let i=s.indexOf(a);assert.ok(i>=0);let j=s.indexOf(b,i);assert.ok(j>i);return s.slice(i,j)};
assert.equal(extract(src.workforce,'export function projectFormalWorkforceCapacity','export async function'),extract(out.workforce,'export function projectFormalWorkforceCapacity','export async function'));
assert.equal(src.workforce.match(/BETWEEN head\.worldMs-86400000 AND head\.worldMs/g).length,2);
assert.equal(out.workforce.match(/BETWEEN head\.worldMs-86400000 AND head\.worldMs/g).length,2);
assert.equal(extract(src.workforce,'function redacted(r){','\n'),extract(out.workforce,'function redacted(r){','\n'));
const original=tradeTimePairs.workforce[0].old,replacement=tradeTimePairs.workforce[0].replacement;
const dto=s=>new Function('report','return ({'+s+'})')({coverage:{noBusinessHoursProof:true}});
const before=dto(original),after=dto(replacement);
assert.equal(after.tradeObservationTimeBasis,'recorded-world-ms-1-day-window');
assert.equal(after.tradeObservationElapsedClockVerified,false);
delete after.tradeObservationTimeBasis;delete after.tradeObservationElapsedClockVerified;
assert.deepEqual(after,before);
assert.ok(!out.society.includes('近一游戏日有已记贸易观察单位'));
assert.ok(out.society.includes('按原记录时标近1日分组有已记贸易观察单位（未核真实累计经过） '));
assert.equal(extract(src.society,'export function appendFormalWorkforceCapacity','export const g10RentalAffordabilityView').replace(tradeTimePairs.society[0].old,tradeTimePairs.society[0].replacement),extract(out.society,'export function appendFormalWorkforceCapacity','export const g10RentalAffordabilityView'));
console.log('Actual workforce/public label: inverse, two original timestamps unchanged, projection/redaction unchanged, DTO metadata and current label, both full Node syntax PASS');
