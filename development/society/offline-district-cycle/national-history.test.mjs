import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {policy} from './national-editions.mjs';
import {historyCsv} from './national-history.mjs';

// A synthetic sequence for single-field fault injection. No private
// checkpoint, running simulation, service or log is needed for these tests.
const fixed={formal:false,cities:63,districts:296,settlements:18138,population:25000000,households:13227834,
 workingAge:16414576,minor:5823567,retired:2761857,employed:11791445,jobs:12678963,units:768678};
const base={...fixed,day:0,historicalEmployed:16088066,employedNow:fixed.employed,vacant:887518,
 worked:0,newHires:0,earned:0,spent:0,registeredEmployment:null};
function day(n){
 const worked=10106196,sent=n===1?0:6;
 const openingCash=1048920984+2*(n-1),openingBusiness=10376471600-2*(n-1);
 const stamp=i=>i.toString(16).padStart(64,'0');
 return {...fixed,policy,headsSha256:stamp(n),previousHeadsSha256:n===1?null:stamp(n-1),retailSupport:0,
  day:n,complete:true,pending:0,reserved:3780,employedNow:fixed.employed,worked,
  walkOnly:worked-8,busRiders:8,busDenied:130,busLegs:16,temporary:0,jobseekers:fixed.workingAge-fixed.employed,
  students:0,inactive:0,newHires:0,promotions:0,transfers:0,separations:0,trained:0,
  resting:fixed.employed-worked,underfunded:0,unreachable:0,paidShifts:16000000,
  commuteLegs:2*worked,commuteMinutes:20*worked,crossSettlement:1000,earned:240000000,spent:240000000,
  bought:16000000,shoppers:11000000,portions:32000000,fedPeople:21000000,unmet:12176433,
  stockGap:0,unaffordable:12176433,soldOut:0,hungry:4000000,pantry:0,cash:openingCash+2,
  sharedPortions:0,donorHomes:0,giftPacks:0,jointPacks:0,productionTax:2,residentReturn:2,relievedHomes:1,
  advertised:0,produced:16100000,inventory:100000*n,businessCash:openingBusiness-2,
  openingCash,openingBusiness,sent,received:sent,freightPaid:8*sent,freightEarned:8*sent,
  longHungry:0,longWithWages:0,longWithoutWages:0,longWithNoIncome:0,longBenefitOnly:0,
  longWithJob:0,longWithoutJob:0,longMinor:0,longWorkingAge:0,longRetired:0,
  longBudgetOnly:0,longStockOnly:0,longMixed:0,
  audit:{allAccounts:true,verifiedBefore:true,verifiedReturnOrder:true,advanced:296,openingBalancesCompared:296}};
}
const jsonl=(...rows)=>rows.map(r=>JSON.stringify(r)).join('\n')+'\n';

test('90 contiguous days survive restart markers and CRLF; CSV only exports the fixed public columns',()=>{
 const rows=Array.from({length:90},(_,i)=>day(i+1));
 const plain=historyCsv([jsonl(base,...rows)]);
 for(const row of rows)Object.assign(row,{rss:1234,ms:56789,debug:'private household data'});
 const a=jsonl(base,...rows.slice(0,30)),b=jsonl({...base},...rows.slice(30));
 assert.equal(historyCsv([a,b]),plain);
 assert.equal(historyCsv([(a+b).replaceAll('\n','\r\n')]),plain);
 const lines=plain.trimEnd().split('\n'),header=lines[0].split(',');
 assert.equal(lines.length,91);
 assert.equal(header.length,new Set(header).size);
 assert.ok(lines.every(s=>s.split(',').length===header.length));
 assert.match(lines[90],/^c38-local-day-v12,90,/);
 assert.match(lines[1],/,296,296$/);
 assert.doesNotMatch(plain,/private|rss|ms|debug/);
 assert.throws(()=>historyCsv([a]),/实际到第 30 日/);
});

test('a missing tail, duplicated date, altered baseline or unaudited replay cannot certify a series',()=>{
 const a=jsonl(base,day(1)),b=jsonl(base,day(2));
 for(const bad of [[a],[a,a],[a,b,b],[a,jsonl(base,day(3))],[jsonl(day(1),day(2))],
  [a,b.slice(0,-8)],[a,jsonl(base)],[jsonl(base,base,day(1),day(2))],
  [a,jsonl({...base,households:0},day(2))],[a,jsonl({...base,extra:1},day(2))],
  [a,jsonl({...base,policy:'c38-local-day-v10'},day(2))]])assert.throws(()=>historyCsv(bad,2));
 for(const field of Object.keys(day(2).audit)){
  const r=day(2);
  r.audit[field]=typeof r.audit[field]==='boolean'?false:295;
  assert.throws(()=>historyCsv([a,jsonl(base,r)],2),/全区逐户核验/);
 }
});

test('accounting catches invalid jobs, attendance, wages, transfers, lost stock, broken continuity and meal totals',()=>{
 const first=jsonl(base,day(1));
 for(const change of [
  r=>delete r.policy,r=>delete r.headsSha256,r=>r.retailSupport++,r=>r.previousHeadsSha256='d'.repeat(64),
  r=>r.headsSha256=r.previousHeadsSha256,r=>r.formal=true,r=>r.complete=false,r=>r.districts--,r=>r.employedNow++,r=>r.temporary++,r=>r.worked--,
  r=>r.resting--,r=>r.commuteLegs--,r=>r.busRiders++,r=>r.paidShifts=1,r=>r.earned++,r=>r.transfers++,
  r=>r.openingCash++,r=>r.productionTax++,r=>r.businessCash++,r=>r.cash++,r=>r.inventory++,r=>r.sent++,
  r=>r.freightEarned++,r=>r.produced++,r=>r.pantry++,r=>r.spent++,r=>r.stockGap++,r=>r.hungry++,
  r=>r.longHungry++,r=>r.longRetired++,r=>r.longWithJob++,r=>r.longMixed++,r=>r.longBenefitOnly++,
  r=>delete r.soldOut,r=>r.shoppers='12',r=>r.crossSettlement=-1,r=>r.pantry=Number.MAX_SAFE_INTEGER,
  r=>{r.openingCash++;r.openingBusiness--;r.cash++;r.businessCash--}
 ]){
  const r=day(2);change(r);
  assert.throws(()=>historyCsv([first,jsonl(base,r)],2),/第 2 日/,String(change));
 }
});

if(process.env.NATIONAL_HISTORY_INPUT){
 test('explicit local reference sequence reconciles day by day',()=>{
  const segments=process.env.NATIONAL_HISTORY_INPUT.split(':').map(path=>readFileSync(path,'utf8'));
  const last=Number(process.env.NATIONAL_HISTORY_LAST??90);
  const csv=historyCsv(segments,last);
  assert.equal(csv.trimEnd().split('\n').length,last+1);
 });
}

test('the seven-day hunger check crosses a restart boundary',()=>{
 const earlier=Array.from({length:6},(_,i)=>day(i+1));
 earlier[0].hungry=0;earlier[0].fedPeople=fixed.population;
 const last={...day(7),longHungry:1,longWithoutWages:1,longWithNoIncome:1,longWithoutJob:1,longMinor:1,longBudgetOnly:1};
 assert.throws(()=>historyCsv([jsonl(base,...earlier),jsonl(base,last)],7),/连续零餐跨日上限/);
 earlier[0]=day(1);
 assert.doesNotThrow(()=>historyCsv([jsonl(base,...earlier),jsonl(base,last)],7));
});
