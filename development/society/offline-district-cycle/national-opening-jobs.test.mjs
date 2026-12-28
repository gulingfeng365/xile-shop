import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {markets} from '../../../site/city2d-employment.js';
import {industries,baseFirms,fixedWorkers} from '../../../site/city2d-jobs.js';
import {populationIndexInfo} from '../world63-pop-generated-index.mjs';
import {openingRoster,employedFlag,workedFlag,postInfo,upper} from './national-roster.mjs';
import {startCareers,moveCareers} from './national-careers.mjs';
import {assignRelief} from './national-relief.mjs';
import {planWorksites} from './national-worksites.mjs';
import {nationalLayout} from './national-layout.mjs';
import {censusStore} from './national-store.mjs';
import {openNationalWorkday} from './national-workday.mjs';
import {auditDistrict} from './national-household-audit.mjs';

const national={skip:process.env.CITY_NATIONAL!=='1'};
const totals=values=>values.reduce((a,b)=>a+b,0);

test('all opening seats retain their employers, occupants and pay scales across role layouts',national,async()=>{
 const layout=await nationalLayout(),fixed=new Map(),cities=new Set();
 let workers=0,vacant=0,units=0,protectedPosts=0;
 for(const d of layout){
  const b=openingRoster(d),old=openingRoster(d,{legacyRoles:true});
  const c=startCareers(d,b),legacy=startCareers(d,old);
  cities.add(d.city);
  // Only the distribution of roles amongst occupied ranks can change.
  // The old map must still yield the old wage for *each* old worker.
  for(const key of ['families','flags','assignment','fixed','staff','seats','unit','sector']){
   assert.deepEqual(b[key],old[key],d.district+' '+key);
  }
  assert.deepEqual(c.holders,legacy.holders);
  assert.deepEqual(c.funds,legacy.funds);
  const occupied=new Uint32Array(b.units),empty=new Uint32Array(b.units);
  const size=new Uint32Array(12),open=new Uint32Array(12);
  const delta=new Int32Array(60);
  for(let r=0;r<b.capacity;r++){
   const u=b.unit[r],s=b.sector[r],role=b.role[r],i=c.holders[r]-1;
   const row=b.rows[s],jobs=industries[s].jobs;
   if(row.city!==d.city||row.id!==d.district||b.unitSector[u]!==s||!jobs[role])assert.fail('wrong employment market');
   if(r>=b.posts){
    if(i!==-1||b.fixed[r]||role!==old.role[r])assert.fail('filled or repriced opening vacancy');
    empty[u]++;open[s]++;vacant++;
    continue;
   }
   if(i<0||b.assignment[i]!==r||b.flags[i]!==employedFlag)assert.fail('missing or duplicate opening holder');
   const rank=size[s]++,percent=100*rank/row.workers;
   const original=percent<35?0:percent<60?1:percent<80?2:percent<95?3:4;
   if(old.role[r]!==original||c.experience[i]<jobs[role].requires||
    legacy.experience[i]<jobs[original].requires)assert.fail('legacy role or starting experience');
   delta[s*5+role]++;
   delta[s*5+original]--;
   occupied[u]++;workers++;
   if(!b.fixed[r])continue;
   const job=postInfo(b,r),id=d.city*12+s;
   assert.equal(job.reserved,true);
   assert.equal(job.initialVacancy,false);
   assert.equal(job.pay,jobs[role].pay);
   assert.equal(old.role[r],0);
   if(!fixed.has(id))fixed.set(id,{unit:job.workplace.id,roles:[]});
   const group=fixed.get(id);
   assert.equal(job.workplace.id,group.unit);
   group.roles.push(role);
   protectedPosts++;
  }
  assert.deepEqual(occupied,b.staff);
  assert.ok(empty.every((n,u)=>n+occupied[u]===b.seats[u]));
  assert.ok(delta.every(n=>n===0),'per-sector role and wage distribution');
  for(const row of b.rows){
   assert.equal(size[row.sector],row.workers);
   assert.equal(open[row.sector],row.slots-row.workers);
  }
  units+=b.units;
 }
 assert.deepEqual([cities.size,layout.length,units,workers,vacant],[63,296,768678,11791445,887518]);
 assert.deepEqual([fixed.size,protectedPosts],[baseFirms,fixedWorkers]);
 assert.deepEqual([baseFirms,fixedWorkers],[756,3780]);
 for(let group=0;group<baseFirms;group++)assert.deepEqual(fixed.get(group)?.roles.sort(),[0,1,2,3,4]);
});

test('duplicate incumbents are rejected and protected staff survive an unfunded staffing review',national,async()=>{
 const [d]=await nationalLayout(),b=openingRoster(d);
 Object.assign(b,planWorksites(d,b));
 const origin=populationIndexInfo().districts[0].ordinalFirst;
 const a=startCareers(d,b),prior={population:d.population,bought:0,soldOut:0};
 a.holders[1]=a.holders[0];
 assert.throws(()=>moveCareers(d,b,a,8,prior,origin),/invalid-post-holder/);
 const c=startCareers(d,b),before=c.holders.slice();
 c.loss.fill(6);
 c.funds.fill(0);
 const day=moveCareers(d,b,c,8,prior,origin);
 const protectedPosts=totals(b.fixed);
 assert.ok(protectedPosts>0);
 assert.equal(day.advertised,0);
 assert.equal(day.separations,b.posts-protectedPosts);
 for(let r=0;r<b.posts;r++){
  const i=before[r]-1;
  if(b.fixed[r]){
   assert.equal(c.holders[r],before[r]);
   assert.equal(day.assignment[i],r);
   assert.equal(day.events[i],0);
  }else if(c.holders[r]||day.assignment[i]!==-1||day.events[i]!==4)assert.fail('separation left a stale appointment');
 }
});

// V13 fills permanent vacancies on day two. The opening stock lasts
// beyond that day, so exercise cover after real interdistrict shipments.
test('first hires, paid covers and households survive a restart without displacing or repaying anyone',national,async t=>{
 const dir=mkdtempSync(join(tmpdir(),'opening-jobs-')),path=join(dir,'days.db');
 let run,store;
 function close(){run?.close();store?.close();run=store=null}
 t.after(()=>{close();rmSync(dir,{recursive:true,force:true})});
 const layout=await nationalLayout(),d=layout[0],b=openingRoster(d);
 const origin=populationIndexInfo().districts[0].ordinalFirst;
 Object.assign(b,planWorksites(d,b));
 async function resume(){
  close();
  run=await openNationalWorkday(path);
  store=censusStore(path,layout,markets,industries,{readOnly:true});
 }
 await resume();
 const opening=run.opening(),original=startCareers(d,b);
 assert.deepEqual([opening.employedNow,opening.vacant,opening.newHires,opening.worked],[11791445,887518,0,0]);
 const reserved=b.fixed.indexOf(1),slot=origin+original.holders[reserved]-1;
 const home=run.household(slot);
 assert.ok(home.members.some(p=>p.slot===slot&&p.job.reserved&&p.job.rank===reserved&&!p.worked&&!p.earned));
 assert.equal(run.advance(1),296);
 const first=run.snapshot(1).totals,day1=store.read(d,b);
 assert.deepEqual([first.employedNow,first.advertised,first.newHires,first.temporary,first.reserved],
  [opening.employedNow,0,0,0,3780]);
 assert.equal(first.worked+first.resting,first.employedNow);
 assert.equal(first.resting,1685249);
 const resting=day1.events.findIndex(e=>e&32);
 assert.ok(resting>=0);
 const off=run.resident(origin+resting);
 assert.equal(off.absence,'rest');
 assert.equal(off.earned,0);
 assert.ok(off.job&&off.openingPocket>0&&off.pocket>0);
 const offHome=run.household(off.slot);
 assert.equal(totals(offHome.members.map(m=>m.openingPocket)),offHome.receipt.openingCash);
 assert.equal(totals(offHome.members.map(m=>m.pocket)),offHome.closingCash);
 assert.deepEqual(day1.careers.holders,original.holders);
 assert.ok(day1.careers.relief.every(id=>!id));
 assert.equal(run.household(slot).receipt.openingCash,home.closingCash);
 await resume();
 assert.equal(run.advance(1),0);
 assert.equal(store.read(d,b).digest,day1.digest);
 assert.equal(run.advance(2,1),1);
 const day2=store.read(d,b);
 assert.ok(day2.report.newHires>0);
 assert.equal(day2.report.temporary,0);
 verifyPayroll(d,b,origin,day1,day2);
 const today=run.household(slot);
 assert.deepEqual(today.home,home.home);
 assert.deepEqual(today.members.map(p=>p.slot),home.members.map(p=>p.slot));
 await resume();
 assert.equal(run.advance(2,1),1);
 assert.equal(store.read(d,b).digest,day2.digest);
 assert.deepEqual(run.household(slot),today);
 assert.equal(run.snapshot(2).totals.districts,2);
 assert.throws(()=>run.advance(3,1),/out-of-sequence-day/);

 assert.equal(run.advance(2),294);
 assert.equal(run.snapshot(2).totals.temporary,0);
 assert.equal(run.advance(3),296);
 assert.equal(run.advance(4,16),16);
 const dispatch=run.snapshot(4).transfers;
 assert.ok(dispatch.length);
 await resume();
 assert.equal(run.advance(4),280);
 const {transfers,totals:fourth}=run.snapshot(4);
 assert.deepEqual(transfers,dispatch);
 assert.equal(fourth.sent,totals(transfers.map(x=>x.meals)));
 assert.equal(fourth.sent,fourth.received);
 assert.equal(fourth.freightPaid,8*fourth.sent);
 assert.equal(fourth.freightEarned,fourth.freightPaid);
 assert.equal(fourth.stockGap+fourth.unaffordable,fourth.unmet);
 assert.equal(fourth.spent,fourth.packSales+fourth.mealSales-fourth.mealAid);
 assert.ok(fourth.aidHomes>0&&fourth.mealAid>=fourth.aidHomes&&fourth.mealAid<=fourth.aidLimit);
 const index=layout.findIndex(r=>r.district==='YD-HT-03-D05');
 assert.ok(index>=0);
 const region=layout[index],book=openingRoster(region),firstSlot=populationIndexInfo().districts[index].ordinalFirst;
 Object.assign(book,planWorksites(region,book));
 const day4=store.read(region,book);
 assert.ok(day4.report.sent>0);
 assert.equal(run.advance(5,index+1),index+1);
 const day5=store.read(region,book);
 assert.ok(day5.report.temporary>0&&day5.report.received>0);
 const coverSlot=firstSlot+day5.careers.relief.find(id=>id>0)-1;
 const witness=run.household(coverSlot);
 verifyPayroll(region,book,firstSlot,day4,day5);
 await resume();
 assert.equal(run.advance(5,1),1);
 assert.equal(store.read(region,book).digest,day5.digest);
 assert.deepEqual(run.household(coverSlot),witness);

 function verifyPayroll(d,b,origin,previous,current){
  const {careers:c,report,flags,events}=current;
  const before={report:previous.report,pressure:previous.pressure,cash:previous.cash,pantry:previous.pantry,
   funds:previous.careers.funds,periodIncome:previous.receipts.periodIncome};
  const {counts}=auditDistrict(d,b,current,before);
  let hires=0,covers=0,coverPay=0;
  const payroll=new Uint32Array(b.units),occupied=new Uint8Array(d.population);
  for(let r=0;r<b.capacity;r++){
   const i=c.holders[r]-1,sub=c.relief[r]-1;
   if(previous.careers.holders[r]){
    if(c.holders[r]!==previous.careers.holders[r])assert.fail('incumbent was displaced');
   }else if(i>=0){
    if(previous.flags[i]&employedFlag||(events[i]&7)!==1)assert.fail('hire took an occupied slot');
    hires++;
   }
   if(i<0){if(sub>=0)assert.fail('covering a vacancy');continue}
   if(occupied[i]++||!(flags[i]&employedFlag))assert.fail('two permanent appointments');
   if(sub>=0){
    if(occupied[sub]++||flags[sub]&employedFlag||!(flags[sub]&workedFlag)||
      !(events[i]&32)||flags[i]&workedFlag||b.fixed[r])assert.fail('conflicting cover or double pay');
    const incumbent=run.resident(origin+i),temp=run.resident(origin+sub);
    assert.equal(incumbent.labourStatus,'employed');
    assert.equal(incumbent.absence,'rest');
    assert.equal(incumbent.earned,0);
    assert.equal(incumbent.job.rank,r);
    assert.equal(incumbent.job.start,temp.job.start);
    assert.equal(incumbent.job.workplace.id,temp.job.workplace.id);
    assert.equal(temp.labourStatus,'temporary');
    assert.equal(temp.job.rank,r);
    assert.equal(temp.earned,temp.paidShifts*incumbent.job.pay);
    assert.ok(temp.paidShifts===1||temp.paidShifts===2);
    assert.equal(run.resident(origin+i,temp.job.start).activity,'rest');
    assert.equal(run.resident(origin+sub,temp.job.start).activity,'working');
    for(const p of [incumbent,temp]){
     const family=run.household(p.slot),h=upper(b.families,p.slot-origin)-1;
     assert.equal(family.householdFirst,origin+b.families[h]);
     assert.equal(family.receipt.openingCash,previous.cash[h]);
     assert.equal(family.receipt.openingPantry,previous.pantry[h]);
     assert.equal(family.closingCash,previous.cash[h]+family.earned+family.receipt.benefit+
      family.receipt.pensions+family.receipt.incomeSupport-family.receipt.contributions-family.receipt.spent);
    }
    covers++;coverPay+=temp.earned;
   }
   const actual=sub>=0?sub:i;
   if(flags[actual]&workedFlag)payroll[b.unit[r]]+=industries[b.sector[r]].jobs[b.role[r]].pay*(events[actual]&16?2:1);
  }

  assert.equal(hires,report.newHires);
  assert.equal(report.employedNow,previous.report.employedNow+hires);
  assert.equal(covers,report.temporary);
  assert.equal(coverPay,counts.temporaryEarned);
  assert.deepEqual(payroll,c.payroll);
  assert.equal(totals(payroll),report.earned);
  // Rebuild the next staffing plan from the isolated copy only. Cover
  // expires, while yesterday's incumbent and permanent new hires stay.
  const priorHolders=c.holders.slice(),priorCover=c.relief.slice();
  const staffing=moveCareers(d,b,c,current.day+1,report,origin);
  assignRelief({...staffing,day:current.day+1,origin,book:b,careers:c,prior:report,cash:current.cash,pressure:current.pressure});
  for(let r=0;r<b.capacity;r++)if(priorHolders[r]){
   const i=priorHolders[r]-1;
   if(c.holders[r]!==priorHolders[r]||staffing.assignment[i]!==r||staffing.events[i])assert.fail('rehire of existing holder');
   if(priorCover[r]&&c.relief[r])assert.fail('previous cover survived the rest day');
  }
 }
});

test('an empty v6 checkpoint retains its original grades and wages after advancement and reopening',national,async t=>{
 const layout=await nationalLayout(),d=layout[0],origin=populationIndexInfo().districts[0].ordinalFirst;
 const current=openingRoster(d),old=openingRoster(d,{legacyRoles:true});
 Object.assign(old,planWorksites(d,old));
 const dir=mkdtempSync(join(tmpdir(),'opening-legacy-')),path=join(dir,'legacy.db');
 let run,reader;
 t.after(()=>{run?.close();reader?.close();rmSync(dir,{recursive:true,force:true})});
 // A brand-new, empty store with v6's layout marker. No live checkpoint
 // is opened or modified. The real workday code makes all appointments.
 censusStore(path,layout,markets,industries).close();
 const hash=createHash('sha256').update('c38-local-day-v6');
 for(const part of [layout,markets,industries])hash.update(JSON.stringify(part));
 const db=new DatabaseSync(path);
 try{
  db.prepare('UPDATE local_census_version SET version=? WHERE id=1').run(hash.digest('hex'));
 }finally{db.close()}
 run=await openNationalWorkday(path);
 const holders=startCareers(d,old).holders;
 const r=current.fixed.findIndex((fixed,r)=>fixed&&current.role[r]===4&&(origin+holders[r])%7!==0);
 assert.ok(r>=0);
 const slot=origin+holders[r]-1,person=run.resident(slot);
 assert.equal(person.job.role,0);
 assert.equal(person.job.pay,industries[old.sector[r]].jobs[0].pay);
 assert.equal(run.advance(1,1),1);
 const family=run.household(slot);
 run.close();run=null;
 reader=censusStore(path,layout,markets,industries,{readOnly:true});
 assert.equal(reader.legacyRoles,true);
 const state=reader.read(d,old);
 assert.deepEqual(state.careers.holders,holders);
 assert.equal(auditDistrict(d,old,state).counts.earned,state.report.earned);
 run=await openNationalWorkday(path,{readOnly:true});
 assert.deepEqual(run.household(slot),family);
 const paid=run.resident(slot);
 assert.equal(paid.job.rank,r);
 assert.equal(paid.job.role,person.job.role);
 assert.equal(paid.job.workplace.id,person.job.workplace.id);
 assert.ok(paid.paidShifts>0);
 assert.equal(paid.earned,person.job.pay*paid.paidShifts);
 assert.notEqual(paid.job.pay,postInfo(current,r).pay);
});
