// Reuse #1316's reconciled results, never start a simulation. All prices
// here remain in the original model's denomination. A subsequent trip,
// registered contract or official price needs its own matching evidence.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {occupationList} from './catalog.mjs';
import {airWorkforce} from '../air/workforce.mjs';
import {crewRates} from '../mobility/crew-pay.mjs';

const pin={
 'v17-days1-30.csv':'2fe7393c4fc70f7d620bb1d31be1fb5e590ecebab37474e15c02b0ce8228bcdc',
 'v17-month-30.json':'46f69fae6690e9bc2b392a4646b86632132a1788d6fc56b9c0bbb913e1ed4775',
 'v17-pockets-30.json':'9f20ce49997041fc4cb9e75a45929966ad6abf3d89471f07aa58208a2cdce32a',
 'v17-workerd.json':'62ebc25fa160c7c177e7e48b5cbe97a0f5c460e57cf2010b21af369414d59896'
};
export function monthReference(root){
 const records=Object.entries(pin).map(([k,hash])=>{
  const b=readFileSync(resolve(root,k));
  assert.equal(createHash('sha256').update(b).digest('hex'),hash,k);
  return k.endsWith('.json')?JSON.parse(b):b.toString().trim().split(/\r?\n/);
 });
 const [[header,...lines],month,pocket,worker]=records;
 const names=header.split(',');
 const days=lines.map(line=>{
  const cells=line.split(',');
  assert.equal(cells.length,names.length);
  return Object.fromEntries(names.map((name,i)=>[name,/^\d+$/.test(cells[i])?Number(cells[i]):cells[i]]));
 });
 assert.equal(days.length,30);assert.equal(worker.repeatedCloses,30);assert.equal(worker.days,30);
 assert.equal(pocket.unit,'legacy-model-unit');
 assert.equal(month.formal,false);assert.equal(pocket.formal,false);assert.equal(worker.formal,false);
 const total=k=>days.reduce((n,d)=>n+d[k],0);
 for(const [i,d] of days.entries()){
  const w=worker.daily[i];
  assert.deepEqual([d.日序,d.市,d.区,d.当日核验区数,d.人口,d.家庭,d.聚居点,d.核账规则],
   [i+1,63,296,296,25000000,13227834,18138,'c38-local-day-v17']);
  assert.deepEqual([d.日序,d.当日在职,d.出勤,d.其中零售服务代班,d.工资,d.家庭净消费,d.零餐人数],
   [w.day,w.employed,w.worked,w.retailSupport,w.paid,w.spent,w.hungry]);
  assert.equal(d.家庭期末余额,d.家庭期初余额+d.工资+d.居民返还-d.家庭净消费);
  assert.equal(d.单位期末余额+d.家庭期末余额,d.单位期初余额+d.家庭期初余额);
  assert.equal(d.公交往返段,d.公交乘客*2);
  if(i){
   assert.equal(days[i-1].家庭期末余额,d.家庭期初余额);
   assert.equal(days[i-1].当日区存档摘要,d.前日区存档摘要);
  }
 }
 assert.equal(total('工资'),month.flows.earned);
 assert.equal(total('居民返还')+total('工资'),month.national.periodIncome);
 assert.equal(month.national.periodIncome,worker.replayedMonth.periodIncome);
 const p=pocket.total,last=days.at(-1);
 assert.equal(p.gross,last.工资);assert.equal(p.spent,last.家庭净消费);
 assert.equal(p.gross-p.deduction,p.net);
 assert.equal(p.openingPocket+p.net+p.support+p.pension+p.benefit-p.spent,p.pocket);
 assert.equal(p.adultZeroHome+p.adultZeroWithFamilyCash,p.adultZeroBeforeSpending+p.adultZeroAfterSpending);
 assert.equal(total('缺餐份'),total('缺货份')+total('买不起份'));
 return {pin,sourcePR:1316,policy:month.policy,unit:pocket.unit,days,month,pocket,
  totals:Object.fromEntries(['工资','缴费','养老金','收入补助','居民返还','家庭净消费','家庭购入包','缺餐份',
   '缺货份','买不起份','零餐人数','出勤','获薪班次','公交往返段','全程步行','工作餐份','学校餐份','社区餐份',
   '自炊份','堂食份','外卖份','实际减免','分享份'].map(k=>{
    assert(days.every(d=>Number.isSafeInteger(d[k])));return [k,total(k)];
   }))};
}
export function checkedRoles(rows,reference){
 assert(rows?.length===30);
 const jobs=occupationList.map(o=>({...o,contractRate:null,receipts:null}));
 for(const [i,{day,jobs:daily}] of rows.entries()){
  assert.equal(day,i+1);assert.equal(daily.length,60);
  const d=reference.days[i],total=k=>daily.reduce((n,r)=>n+r[k],0);
  assert.deepEqual([total('gross'),total('deductions'),total('net'),total('attendances'),total('modelBusReturns'),total('shifts')],
   [d.工资,d.缴费,d.工资-d.缴费,d.出勤,d.公交乘客,d.获薪班次]);
  for(const [k,{sector,key,title,baseRate,...metrics}] of daily.entries()){
   const o=jobs[k];
   assert.deepEqual([sector,key,title,baseRate],[o.sector,o.key,o.title,o.baseRate]);
   assert.equal(metrics.shifts*baseRate,metrics.gross);
   assert.equal(metrics.opening+metrics.net+metrics.transfers,metrics.paidAtHome+metrics.closing);
   o.receipts??={};
   for(const [n,v] of Object.entries(metrics)){
    assert(Number.isSafeInteger(v)&&v>=0);o.receipts[n]=(o.receipts[n]??0)+v;
   }
  }
 }
 return {jobs,air:airWorkforce.map(({key,role,label})=>({key,role,title:label,bases:Array.from({length:63},(_,city)=>({city,contractRate:crewRates(city)?.[role]})).filter(b=>b.contractRate)}))};
}
if(import.meta.main){
 const original=monthReference(process.argv[2]);
 const jobFile=process.argv[3],source=jobFile&&JSON.parse(readFileSync(jobFile));
 if(source)assert(source.modelOnly&&!source.formalWrites&&source.model===original.policy&&source.unit===original.unit);
 console.log(JSON.stringify({...original,...source?checkedRoles(source.rows,original):{}}));
}
