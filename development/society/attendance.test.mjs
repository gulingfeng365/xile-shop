import {test} from 'node:test';
import assert from 'node:assert/strict';
import {act,advance,create} from './model.mjs';
import {atWork} from './attendance.mjs';
import {second} from '../../site/city2d-routine.js';
import {address,frontage,industries,shiftMs} from '../../site/city2d-jobs.js';

const street={room:'street',x:160,y:200};
const site={room:'district-0-6:1',x:420,y:480};
function fixture(){
 const s=create(3600000);
 const send=(type,point,extra)=>act(s,'worker',{type,...extra},null,point);
 send('apply',site,{firm:6,role:0});
 send('start',site);
 const tick=(seconds,spot)=>{advance(s,s.now+second*seconds);send('pulse',spot)};
 return {s,p:s.people.worker,f:s.firms[6],send,tick};
}
test('Exactly 30 online seconds allowed. Reconnecting and missing presence never accrue absence',()=>{
 const {s,p,f,tick}=fixture();
 tick(2,street);
 tick(10,street);tick(90,street);
 assert.equal(p.work.away,10*second);
 tick(6);tick(6,street);
 assert.equal(p.work.away,10*second);
 tick(10,street);tick(10,street);
 assert.equal(p.work.away,30*second);
 tick(1,street);
 assert.equal(p.work,null);
 assert.equal(p.lastShift.type,'擅离岗位');
 assert.ok(p.lastShift.covered);
 assert.equal(s.npcs[p.lastShift.colleague].energy,57);
 assert.equal(f.reputation,69);
});
test('Time resets upon returning to any floor, a planned handover burdens a colleague less',()=>{
 const {s,p,f,tick,send}=fixture();
 tick(1,street);tick(11,street);tick(11,street);tick(1,{room:'district-0-6:2'});
 assert.equal(p.work.away,0);
 assert.equal(send('handover',site),0);
 assert.equal(p.work,null);
 assert.equal(s.npcs[p.lastShift.colleague].energy,67);
 assert.equal(f.reputation,70);
 assert.throws(()=>send('handover',site));
 assert.equal(atWork({sites:[3],city:1},{room:'front-1-3:2'}),true);
 assert.equal(atWork({sites:[3],city:1},{room:'front-1-30:2'}),false);
});
test('Expanded employers retain their base workplace while storefront businesses stay at their listed sites',()=>{
 const base={city:1,sector:6,sites:[3]},storefront={...base,privateOwner:true};
 assert.equal(atWork(base,{room:address(1,6).id+':2'}),true);
 assert.equal(atWork(base,{room:frontage(1,3).id+':1'}),true);
 assert.equal(atWork(storefront,{room:address(1,6).id+':2'}),false);
 assert.equal(atWork(storefront,{room:frontage(1,3).id+':1'}),true);
});
test('A finished task remains payable while travelling. Early settlement only pays time accrued',()=>{
 const {p,f,send,tick}=fixture();
 send('duty',site);
 const cash=f.cash;
 for(let i=0;i<24;i++)tick(6,street);
 assert.equal(p.work.elapsed,shiftMs/2);
 assert.equal(send('cancel',street),6);
 assert.equal(f.cash,cash+6+(f.lastReceipt?.price||0));
 assert.throws(()=>send('pay',street));
});
test('Exhausted colleagues refuse and missing coverage delays production',()=>{
 const {s,p,f,send}=fixture();
 for(const n of s.npcs.slice(30,35))n.energy=8;
 assert.throws(()=>send('handover',site),/太忙/);
 assert.ok(p.work);
 send('cancel',site);
 assert.equal(f.uncovered,1);
 advance(s,shiftMs);
 assert.equal(f.uncovered,0);
 assert.ok(s.news.some(e=>JSON.stringify(e).includes('生产延误')));
});
test('Each of the 60 roles in every city can hand over an unfinished shift and leave voluntarily',()=>{
 for(let city=0;city<3;city++)for(const [sector,industry] of industries.entries()){
  for(const [role,job] of industry.jobs.entries()){
   const s=create(3600000),firm=city*12+sector,door=address(city,sector);
   const spot={room:door.id+':1',x:420,y:480};
   const send=(type,fields={})=>act(s,'worker',{type,...fields},null,spot);
   // Keep this test focused on handover behavior, not national hiring exams.
   send('quit');
   s.people.worker.certificates??={};
   s.people.worker.certificates[firm+'-'+role]=true;
   s.people.worker.certificates[firm+'-0']=true;
   if(job.requires){
    send('apply',{firm,role:0});
    assert.throws(()=>send('apply',{firm,role}),/任命/);
    // Isolate the appointment threshold from the much longer training loop.
    s.people.worker.xp[firm]=job.requires;
   }
   send('apply',{firm,role});
   send('start');
   assert.equal(s.people.worker.work.offSite,false);
   assert.equal(send('handover'),0);
   const q=s.people.worker.lastShift;
   assert.equal(Math.floor(q.colleague/5),firm);
   assert.notEqual(q.colleague%5,role);
   assert.equal(s.npcs[q.colleague].coverRole,role);
   assert.equal(s.people.worker.work,null);
   assert.equal(s.firms[firm].reputation,70);
  }
 }
});
