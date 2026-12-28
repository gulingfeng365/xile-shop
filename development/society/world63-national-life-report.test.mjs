import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {attachLifeReport,selectLifeReport,lifeReportMode,lifeNamespace,lifeCalendar,lifeMetrics} from './world63-national-life-report.mjs';
const unit=86400000,root='b'.repeat(64),epochAt=1700000000000;
const start=lifeCalendar(epochAt,epochAt).start;
const scope={epochId:'national-initial-world.formal.v2',epochAt,worldVersion:7,root,processedWorldMs:start+unit*3+1};
const result={...scope,asOfWorldMs:scope.processedWorldMs,readOnly:true,index:populationIndexInfo()};
function sample(){
 const rows=result.index.districts.map(({district,population,baselineEmployed:e})=>({
  ...Object.fromEntries(lifeMetrics.map(k=>[k,0])),district,population,households:Math.floor(population/2),
  employed:e,employedNow:e,worked:e,commuteLegs:2*e,jobseekers:population-e,privateId:'never-release'
 }));
 const totals=Object.fromEntries(lifeMetrics.map(k=>[k,rows.reduce((n,r)=>n+r[k],0)]));
 return {...scope,modelOnly:true,day:3,through:start+3*unit,closedHash:'1'.repeat(64),rows,totals};
}
function environment(q,change=x=>x){
 const archive={async get(key){
  assert.equal(key,lifeNamespace(scope,root)+'reports/3');
  const raw=new TextEncoder().encode(JSON.stringify(q));
  return change({customMetadata:{digest:createHash('sha256').update(raw).digest('hex')},size:raw.length,
   arrayBuffer:()=>raw.buffer});
 }};
 return {SOCIETY:'enabled',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
  WORLD63_NATIONAL_LIFE_ARCHIVE:archive,WORLD63_NATIONAL_LIFE_SOURCE:root,WORLD63_NATIONAL_LIFE_VIEW:lifeReportMode};
}
test('the publication calendar starts with the next full local day, never a partial shift',()=>{
 assert.ok(start>epochAt&&start<epochAt+unit);
 assert.equal(lifeCalendar(epochAt,start+unit-1).days,0);
 assert.equal(lifeCalendar(epochAt,start+unit).days,1);
 assert.deepEqual(lifeCalendar(start,start),{start,days:0});
 assert.equal(lifeCalendar(start,start-1),null);
});
test('report requires a completed current day, unique ordered districts and matching headcounts and travel',()=>{
 const report=sample(),a=selectLifeReport(report,scope);
 assert.equal(a.population,25000000);
 assert.equal(a.employed,11791445);
 assert.equal(a.commuteLegs,23582890);
 assert.equal(a.actualAssignment,false);
 for(const patch of [x=>x.rows.pop(),x=>x.rows[2]=x.rows[0],x=>x.rows[1].worked++,x=>x.rows[0].employed++,
  x=>x.totals.hungry++,x=>x.epochAt++,x=>x.worldVersion++,x=>x.through--,x=>x.root='f'.repeat(64)]){
  const c=structuredClone(report);patch(c);
  assert.equal(selectLifeReport(c,scope),null);
 }
 for(const dt of [-unit,unit])assert.equal(selectLifeReport(report,{...scope,processedWorldMs:scope.processedWorldMs+dt}),null);
 assert.equal(selectLifeReport(report,scope,'unknown'),null);
});
test('a single private aggregate is optional and never attaches to a resident lookup',async()=>{
 const q=sample(),env=environment(q);
 const district=result.index.districts.at(-1);
 const r=await attachLifeReport(env,{...result,index:undefined,district});
 assert.equal(r.modelDay.population,district.population);
 assert.equal(r.modelDay.district,district.district);
 assert.equal(r.modelDay.privateId,undefined);
 assert.equal((await attachLifeReport(env,result)).modelDay.population,25000000);
 const resident={...result,resident:{ordinal:4}};
 env.WORLD63_NATIONAL_LIFE_ARCHIVE.get=()=>assert.fail('personal lookup touched aggregate');
 assert.equal(await attachLifeReport(env,resident),resident);
 assert.equal(await attachLifeReport(environment(q,x=>({...x,size:x.size+1})),result),result);
 assert.equal(await attachLifeReport(environment(q,x=>({...x,customMetadata:{digest:'a'.repeat(64)}})),result),result);
 for(const field of Object.keys(env)){
  const off=environment(q);delete off[field];
  assert.equal(await attachLifeReport(off,result),result);
 }
});
