import {eventAt} from '../site/city2d-life.js';
import {qualify,answerFor} from '../development/society/test-applicant.mjs';
import {test as run} from 'node:test';
import assert from 'node:assert/strict';
import {national} from '../site/city2d-grid.js';
import {markets,totals,scaleOf,establishment,employmentTick} from '../site/city2d-employment.js';
import {census} from '../site/city2d-employment-data.js';
import {create,act,advance,view} from '../development/society/model.mjs';
import {jobAt,address,towns,baseFirms,fixedWorkers,shiftMs,frontage} from '../site/city2d-jobs.js';
import {region,simulate,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {atWork} from '../development/society/attendance.mjs';
import {identity} from '../site/city2d-routine.js';
const test=national?run:run.skip;
test('regional workforce, district and workplace capacities conserve counts',()=>{
 assert.equal(census.length,296);assert.equal(markets.length,3552);
 const state=create(0);
 const total=towns.reduce(([a,b],_,i)=>{const v=totals(i);return [a+v.workers,b+v.slots]},[0,0]);
 assert.deepEqual(total,[11791445,12678963]);
 for(const f of state.firms)f.hiring=false;
 for(let i=0;i<12;i++){state.tick++;employmentTick(state)}
 assert.ok(Object.keys(state.labour).length);
 for(const [i,[,,name,,slots,staff]] of census.entries()){
  let n=0,j=0;
  for(const row of markets.slice(i*12,i*12+12)){
   for(let k=0;k<row.units;k++){
    const q=establishment(row.key,k);
    assert.ok(q.staff>=0&&q.staff<=q.slots&&q.slots>0,q.id);
    n+=q.staff;j+=q.slots
   }
  }
  assert.equal(n,staff,name);assert.equal(j,slots,name)
 }
 for(const f of state.firms)f.hiring=true;
 for(let i=0;i<12;i++){state.tick++;employmentTick(state)}
 assert.equal(markets.reduce((n,q)=>n+scaleOf(q,state.labour).workers,0)+Object.values(state.seeking).reduce((n,v)=>n+v,0),total[0])
});
test('63 local payrolls: onsite attendance, production and four-hour pay',async()=>{
 const s=create(0),map=expand(region(simulate(0)),0,()=>{}),doors=new Set();
 assert.equal(s.firms.length,756);assert.equal(s.npcs.length,3780);
 for(let n=0;n<fixedWorkers;n++)if(n!==32)assert.equal(identity('civic-'+n)?.city,Math.floor(n/60));
 for(let firm=0;firm<baseFirms;firm++){
  const f=s.firms[firm],{i,j,id}=address(f.city,f.sector),spot={room:id+':1',x:420,y:250};
  const tile=map.at(i*840,originY(j));
  assert.ok(tile.stops[id],id);assert.equal(map.venues.get(id).city,f.city);
  assert(!doors.has(id));doors.add(id);assert(atWork(f,spot));
  const go=(type)=>act(s,id,{type,firm,role:0},null,spot);
  await qualify({me:{},firms:s.firms},(type,args)=>{
   act(s,id,{type,...args});return {me:s.people[id]}
  },firm,0);
  go('apply');go('start');go('duty');
  const start=s.now;
  for(let t=1;t<=24;t++){s.now=start+t*shiftMs/24;go('pulse')}
  assert.equal(go('pay'),12);
  assert.equal(s.people[id].xp[firm],1)
 }
 const fresh=create(0);advance(fresh,shiftMs);
 assert.equal(fresh.firms.filter(f=>f.founder!=null).length,63);
 const v=view(fresh,'guest',[62]);
 assert.equal(v.weather.length,63);assert.equal(v.services.length,63);
 assert(!v.firms[0].crew);assert.equal(v.firms[755].crew.length,5)
});
test('district employer opens once, hires, trades, retains its physical door and accounts',()=>{
 const s=create(0),row=markets.findLast(q=>q.sector===6&&q.units>10);
 const unit=establishment(row.key,9),before=s.reserve;
 const a={type:'registry',key:row.key,number:9};
 act(s,'a',a);assert.throws(()=>act(s,'b',a));
 const f=s.firms[s.people.a.firm];assert.equal(f.name,unit.name);
 assert.equal(s.reserve+f.cash,before);
 const {i,j,id}=frontage(f.city,f.sites[0]);
 const world=expand(region(simulate(0)),0,()=>{});world.syncFronts(s.firms);
 assert(world.at(i*840,originY(j)).stops[id]);
 const spot={room:id+':1',x:420,y:250};
 assert(atWork(f,spot));
 const material=s.firms[f.contract],stock=material.stock;
 act(s,'a',{type:'start'},null,spot);act(s,'a',{type:'duty'},null,spot);
 assert.equal(material.stock,stock-1);assert.equal(f.stock,2)
});
test('district offices require civil exams and cannot exercise citywide powers',()=>{
 const s=create(0),row=markets.find(q=>q.sector===0);
 act(s,'clerk',{type:'registry',key:row.key,number:0});
 const p=s.people.clerk,firm=p.exam.firm,f=s.firms[firm];
 assert.equal(f.publicOffice,true);assert.equal(f.owner,null);
 assert.throws(()=>act(s,'clerk',{type:'apply',firm,role:0}));
 while(p.exam)act(s,'clerk',{type:'exam',op:'answer',firm,role:0,...answerFor(p.exam.question)});
 act(s,'clerk',{type:'apply',firm,role:0});
 const spot={room:frontage(f.city,f.sites[0]).id+':1',x:420,y:250};
 const go=type=>act(s,'clerk',{type,firm,role:0},null,spot);
 go('start');go('duty');
 for(let t=1;t<=24;t++){s.now=t*shiftMs/24;go('pulse')}
 assert.equal(go('pay'),12);
 p.role=4;assert.equal(view(s,'clerk').law.canEnact,false);
 assert.equal(view(s,'clerk').firms[firm].publicOffice,true)
});
test('local duties and shift incidents reflect the actual workplace',()=>{
 for(const [form,sector,duty] of [['超市',6,'理货补架'],['便利店',6,'补齐早餐货架'],['政务站',0,'受理经营申请']]){
  const f={form,sector};
  assert.equal(jobAt(f,0).duty,duty);
  for(let i=0;i<5;i++){
   const event=eventAt(f,i);
   assert.ok(event.title&&event.news&&event.solve);
   assert.notEqual(event.news,eventAt({sector},i).news)
  }
 }
});
