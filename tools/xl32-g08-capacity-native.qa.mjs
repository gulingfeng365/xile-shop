// Local, disposable Worker and physically distinct fresh D1 rehearsals.
// The request handler exists only in this file, never in the compiled ESM.
import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCapacity} from './xl32-g08-capacity-build.mjs';
import * as campus from './xl32-g08-academic-store.mjs';
import {academicScope,academicSite,faculty} from '../development/society/world63-academic-service-plan.mjs';
const planURL=new URL(process.env.XILE_HEALTH_PLAN??'../development/society/world63-health-service-plan.mjs',import.meta.url);
const health=await import(planURL);
const care=await import(new URL('../../tools/xl32-g08-health-store.mjs',planURL));
const {Miniflare}=await import(process.env.XILE_POP_NATIVE_D1_MODULE??'miniflare');

test('compiled service owner bridges two original private D1s, read only and scoped',async t=>{
 const {code,manifest}=await buildCapacity();
 const approved=[
  {scope:academicScope,plot:academicSite.plotId,roles:faculty.map(p=>p.key),budget:100,binding:'CAMPUS'},
  {scope:health.healthScope,plot:health.healthSite.plotId,roles:health.healthTeam.map(p=>p.roleKey),budget:200,binding:'CARE'}
 ];
 const entry=`import {trialCapacity,demandTotals} from './pop-service-capacity.mjs';
 const rehearsals=${JSON.stringify(approved)};
 export default {async fetch(r,env){
  const path=new URL(r.url).pathname.slice(1);
  if(path==='totals')return Response.json(demandTotals());
  const i=path.startsWith('clinic')?1:0,c=rehearsals[i],other=rehearsals[1-i];
  const db=env[path.endsWith('-swapped')?other.binding:c.binding];
  const empty=()=>({others:[],reservations:[]});
  return Response.json(await trialCapacity({scope:c.scope,db,readApproval:h=>({
   ...h,approved:!path.endsWith('-denied'),syntheticOnly:true,formal:false,jurisdictionApproved:true,
   shiftBudget:path.endsWith('-empty')?0:c.budget,currency:'联邦币',approvedRoles:c.roles,entryQualified:true,
   catchment:'disposable-fixture',demand:60,visitCapacity:60,
   rooms:{[c.plot+':1']:empty(),[c.plot+':2']:empty()}})}));
 }};`;
 const mod=contents=>({type:'esm',contents});
 const env=Object.fromEntries(approved.map((c,i)=>[c.binding,{type:'d1',id:'88880888-4444-4444-8888-88888888888'+i,
  dev:{remote:false}}]));
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[{config:{
  name:'qa-disposable-capacity',compatibilityDate:'2025-04-01',env,
  manifest:{mainModule:'entry.mjs',modules:{'entry.mjs':mod(entry),[manifest.runtime.name]:mod(code)}}
 }}]});
 t.after(()=>mf.dispose());
 const origin=new URL(await mf.ready);assert.equal(origin.hostname,'127.0.0.1');
 const read=async route=>{
  const result=await fetch(new URL('/'+route,origin));
  assert.equal(result.status,200);return result.json();
 };
 assert.equal((await read('totals')).population,25000000);
 for(const [module,binding] of [[campus,'CAMPUS'],[care,'CARE']]){
  const db=await mf.getD1Database(binding);
  await module.initializeStore(db);const seed=await module.admit(db);
  assert.ok(seed.ok,JSON.stringify(seed));
 }
 for(const [route,binding,count,cost] of [['university','CAMPUS',4,58],['clinic','CARE',11,178]]){
  const db=await mf.getD1Database(binding);
  const snapshot=()=>db.prepare('SELECT body,revision FROM pop_pilot_economy_head').first();
  const before=await snapshot(),summary=await read(route);
  assert.equal(summary.ok,true,JSON.stringify(summary));assert.equal(summary.proposedPosts,count);
  assert.equal(summary.projectedCost,cost);
  assert.equal(summary.units[0].plannedVisits??summary.units[0].plannedSeats,1);
  assert.equal((await read(route+'-empty')).proposedPosts,0);
  assert.equal((await read(route+'-denied')).ok,false);
  assert.equal((await read(route+'-swapped')).ok,false);
  assert.deepEqual(await read(route),summary);assert.deepEqual(await snapshot(),before);
  console.log({trial:route,posts:summary.proposedPosts,budget:summary.projectedCost,hires:summary.hires,paid:summary.paid});
 }
 console.log(manifest.runtime);
});
