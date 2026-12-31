// Offline-only readout of the original #1316 v17 day engine. No model
// source is overwritten. Two version-locked observation points let us
// retain the role before assignment scratch is reused, and sum the
// already computed amounts at the moment household bills are split.
// This entry is not imported by the game or the official Worker.
import {registerHooks} from 'node:module';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {baseRoles} from './catalog.mjs';
const [source,output]=process.argv.slice(2);
assert(source&&output&&process.env.CITY_NATIONAL==='1');
const root=resolve(source),out=resolve(output);
assert(!existsSync(out+'.db'));
const path=n=>pathToFileURL(resolve(root,n+'.mjs')).href;
const perJob=()=>baseRoles.map(({sector,key,title,baseRate})=>({
 sector,key,title,baseRate,attendances:0,shifts:0,gross:0,net:0,deductions:0,paidAtHome:0,
 modelBusReturns:0,zeroAfter:0,householdZero:0,opening:0,closing:0,transfers:0,
 modelBusAtLeastTwo:0,oneShift:0,twoShifts:0
}));
const digest=b=>createHash('sha256').update(b).digest('hex');
let group=null,target=null,district=null,day=0,person,passenger;
const rows=[],covered=new Set();
const sources=new Map([
 [path('national-kernel'),['3667cf592e79b26cf667fcf7a8b92f1bb2cf83846e366585df3a864b484f5e4a',[
  [' // Support is paid attendance', ' globalThis.v17Observer.start(d,day,book,assignment,payees,places);\n'],
  [' return result;\n}', ' globalThis.v17Observer.close(report);\n']
 ]]],
 [path('national-pockets'),['1d06ae265bd42bfb52dbf9d68729eaf841b35ed34d42235a300ac0454ee7d69c',[
  ['   if(detail)detail[index]=', '   if(write&&gross)globalThis.v17Observer.wage(i,opening,gross,deduction,net,oldAge+grant+benefit);\n'],
  ['   if(detail)Object.assign(detail[index]', '   if(write)globalThis.v17Observer.bill(i,bill,close,closingCash);\n']
 ]]]
]);
for(const [url,[hash,marks]] of sources){
 const b=readFileSync(new URL(url));
 assert.equal(digest(b),hash);
 for(const [find] of marks)assert.equal(b.toString().split(find).length,2,find);
}
const hook=registerHooks({load(url,context,next){
 if(!sources.has(url))return next(url,context);
 const [hash,marks]=sources.get(url),b=readFileSync(new URL(url));
 assert.equal(digest(b),hash);
 let code=b.toString();
 for(const [find,extra] of marks)code=code.replace(find,extra+find);
 return {shortCircuit:true,format:'module',source:code};
}});
const sum=(k,m=target)=>m.reduce((s,q)=>s+q[k],0);
globalThis.v17Observer=Object.freeze({
 start(d,t,book,assignment,payees,places){
  assert(!district);
  if(t!==day){
   assert.equal(t,day+1);day=t;target=perJob();covered.clear();
  }
  assert(!covered.has(d.district));
  covered.add(d.district);
  district=d.district;
  const n=payees.length;
  person=new Uint8Array(n);passenger=new Uint8Array(n);
  for(let i=0;i<n;i++)if(payees[i]){
   const r=assignment[i],k=book.sector[r]*5+book.role[r];
   if(!baseRoles[k]||payees[i]%baseRoles[k].baseRate!==0)throw Error('wrong appointment or wage');
   person[i]=k+1;
  }
  for(const p of places)for(const record of p.rides??[])for(const i of record.slots){
   assert(person[i]&&!passenger[i]);passenger[i]=1;
  }
  group={attendances:0,gross:0,shifts:0,bus:0};
 },
 wage(i,opening,gross,deduction,net,transfer){
  const q=target[person[i]-1],shifts=gross/q.baseRate;
  if(shifts!==1&&shifts!==2||gross!==net+deduction)throw Error('shift');
  q.attendances++;q.shifts+=shifts;q.gross+=gross;q.deductions+=deduction;q.net+=net;
  q.opening+=opening;q.transfers+=transfer;
  if(shifts===1)q.oneShift++;else q.twoShifts++;
  group.attendances++;group.gross+=gross;group.shifts+=shifts;
 },
 bill(i,bill,close,home){
  if(!person[i])return;
  const q=target[person[i]-1];
  q.paidAtHome+=bill;q.closing+=close;
  if(!close)q.zeroAfter++;if(!home)q.householdZero++;
  if(passenger[i]){
   group.bus++;q.modelBusReturns++;
   if(close>=2)q.modelBusAtLeastTwo++;
  }
 },
 close(r){
  assert.equal(r.district,district);
  assert.equal(group.gross,r.earned);assert.equal(group.shifts,r.paidShifts);
  assert.equal(group.attendances,r.worked);assert.equal(group.bus,r.busRiders);
  district=null;person=null;passenger=null;
 }
});
try{
 const {runNationalDays}=await import(path('national-run'));
 assert.equal(sources.size,2);
 await runNationalDays({file:out+'.db',first:1,last:30,emit(s){
  const r=JSON.parse(s);
  if(r.day){
   assert.equal(covered.size,296);assert.equal(r.day,day);assert(r.complete&&!r.formal);
   assert.equal(sum('gross'),r.earned);assert.equal(sum('attendances'),r.worked);
   assert.equal(sum('modelBusReturns'),r.busRiders);
   assert.equal(sum('deductions'),r.contributions);
   for(const q of target)assert.equal(q.opening+q.net+q.transfers,q.paidAtHome+q.closing);
   rows.push({day,jobs:target});
   writeFileSync(out+'.day-'+day+'.json',JSON.stringify(rows.at(-1))+'\n',{flag:'wx'});
  }
  console.log(s);
 }});
 assert.equal(rows.length,30);
 writeFileSync(out+'.json',JSON.stringify({modelOnly:true,formalWrites:0,model:'c38-local-day-v17',
  source:'#1316',unit:'legacy-model-unit',rows})+'\n',{flag:'wx'});
}finally{hook.deregister();delete globalThis.v17Observer}
