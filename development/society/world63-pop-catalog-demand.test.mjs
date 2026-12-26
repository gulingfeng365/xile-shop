import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {buildNationalPopulationSeed,approvedNationalPopulationSeed} from './world63-pop-national-seed.mjs';
import {planAnonymousNationalMarket} from './world63-pop-national-market.mjs';
import {catalogFixtures,catalogBootstrapConfig} from './world63-pop-catalog-staffing-gateway.mjs';
import {createD1OccupationEconomy} from './world63-occupation-market-economy-d1.mjs';
import {approvedDemandProjection,occupationKeys,simulateCatalogDemand,catalogDemandFromNamedMarket,projectNationalCatalogDemand} from './world63-pop-catalog-demand.mjs';
assert.equal(process.env.CITY_NATIONAL,'1');
const seed=buildNationalPopulationSeed({},approvedNationalPopulationSeed);assert.ok(seed.ok,seed.reason);
const largest=seed.shards.find(s=>s.state.career.employers.every(e=>e.availableVacancies>35&&Object.values(e.careerRoles).every(r=>r.openings>2))&&s.state.career.groups[0].counts.unemployed>300);
assert.ok(largest);
const opts={permit:approvedDemandProjection,planMarket:planAnonymousNationalMarket,worldMs:0,maxEvents:256};
function scenario(){
 const state=structuredClone(largest.state);
 // Explicit synthetic retraining fixture. Not a claim that all real model
 // jobseekers have these qualifications, and no actual national DB is changed.
 for(const c of state.career.cohorts.filter(c=>c.status==='unemployed')){c.education=20;c.experience=15;c.certificates=occupationKeys.map(x=>'role:'+x.sector+':'+x.roleKey)}
 const g=state.career.groups[0],units=Array.from({length:12},(_,sector)=>({id:'synthetic-contract:'+sector,sourceRef:'budget:'+sector,sector,seats:17,available:1700,
 roles:occupationKeys.filter(x=>x.sector===sector).map(x=>({...x,quantity:1,wage:100,minEducation:1,minExperience:1,minAge:18,certificates:['role:'+sector+':'+x.roleKey]}))}));
 return {state,demand:{formal:false,synthetic:true,quoteRevision:1,quoteEpoch:'synthetic.catalog-demand.fixture',kind:'approved-isolated-model-envelope',currency:'联邦币',city:g.city,districtId:g.districtId,units}}
}
test('all 204 independently budgeted model occupations, existing occupied seats retained, anonymous cohort split and national counts conserved',()=>{
 const {state,demand}=scenario(),before=JSON.stringify(state),result=simulateCatalogDemand(state,demand,opts);
 assert.ok(result.ok,result.reason);assert.equal(result.projectedPlacements,204);assert.equal(result.roles.length,204);assert.ok(result.roles.every(r=>r.projectedPlacements===1&&r.confirmedFormalWorkers===null));
 assert.equal(result.paid,0);assert.equal(result.modelPopulationDelta,0);assert.equal(result.commitAllowed,false);assert.equal(JSON.stringify(state),before);
 const end=result.scenarioState;
 assert.equal(end.career.groups[0].population,state.career.groups[0].population);assert.equal(end.career.groups[0].counts.unemployed,state.career.groups[0].counts.unemployed-204);
 for(const c of state.career.cohorts.filter(c=>c.job))assert.deepEqual(end.career.cohorts.find(x=>x.id===c.id),c);
 for(const e of end.career.employers){assert.equal(e.approvedRoles.length,17);assert.equal(Object.values(e.careerRoles).reduce((n,r)=>n+r.capacity,0),e.capacity);}
 assert.equal(new Set(end.metadata.map(m=>m.membershipKey)).size,end.metadata.length);assert.equal(new Set(end.career.cohorts.map(c=>c.id)).size,end.career.cohorts.length);
});
test('unauthorized, duplicate budget, out-of-district and overbooked quotas never make new employment; no qualification or budget means no placement',()=>{
 const {state,demand}=scenario();assert.equal(simulateCatalogDemand(state,demand,{...opts,permit:null}).ok,false);
 for(const change of [d=>d.city++,d=>d.units[1].sourceRef=d.units[0].sourceRef,d=>d.units[0].roles[0].roleKey='extra:unknown',d=>d.units[0].available=-1]){
 const d=structuredClone(demand);change(d);assert.equal(simulateCatalogDemand(state,d,opts).ok,false)}
 const weak=structuredClone(state);for(const c of weak.career.cohorts.filter(c=>c.status==='unemployed'))c.certificates=[];
 assert.equal(simulateCatalogDemand(weak,demand,opts).projectedPlacements,0);
 const limited=structuredClone(demand);for(const u of limited.units){u.available=100;u.seats=1}
 const a=simulateCatalogDemand(state,limited,opts);assert.equal(a.projectedPlacements,12);assert.ok(a.units.every(u=>u.projectedNextShiftCost===100&&u.projectedSeats===1));
 const bounded=simulateCatalogDemand(state,demand,{...opts,maxEvents:3});assert.equal(bounded.projectedPlacements,3);assert.equal(bounded.eventsLimitReached,true);
});
function d1(db){const stmt=(q,a=[])=>({bind:(...args)=>stmt(q,args),async first(){return db.prepare(q).get(...a)??null},async all(){return {results:db.prepare(q).all(...a)}},async run(){return{meta:{changes:db.prepare(q).run(...a).changes}}}});return{prepare:stmt,async batch(){throw Error('read-only service must not write')}}}
test('native SQLite with actual national shard and actual independent approved market quotes, revision race refusal and no writes',async t=>{
 const nat=new DatabaseSync(':memory:'),market=new DatabaseSync(':memory:');t.after(()=>nat.close());t.after(()=>market.close());
 nat.exec(readFileSync(new URL('./world63-pop-national-d1.sql',import.meta.url),'utf8'));
 nat.prepare('INSERT INTO nb_meta VALUES(1,?,?,1,0,0,296,?)').run('world63-national-pop-v1',seed.epoch,JSON.stringify(seed.manifest));
 const put=nat.prepare('INSERT INTO nb_district VALUES(?,?,?,?,?,?,?)');
 for(let i=0;i<seed.shards.length;i++){const d=seed.shards[i];put.run(i,d.city,d.districtId,0,0,JSON.stringify(d.state),JSON.stringify({population:d.state.career.groups[0].population,counts:d.state.career.groups[0].counts,cohorts:d.state.career.cohorts.length}))}
 const fixture=JSON.parse(readFileSync(new URL('./world63-pop-catalog-staffing-initial.json',import.meta.url),'utf8'));
 for(const sql of fixture.schema)market.exec(sql);
 for(const [table,rows] of Object.entries(fixture.rows))for(const r of rows)market.prepare('INSERT INTO '+table+'('+Object.keys(r).join(',')+') VALUES('+Object.keys(r).map(()=>'?').join(',')+')').run(...Object.values(r));
 const economy=createD1OccupationEconomy(d1(market),catalogBootstrapConfig),compiled=catalogFixtures().compiled;
 const demand=catalogDemandFromNamedMarket(await economy.careerSnapshot(),compiled,approvedDemandProjection);
 assert.ok(demand.ok,demand.reason);assert.equal(demand.units.length,12);assert.equal(demand.units.filter(u=>u.roles[0].quantity===1).length,11);
 const args={nationalDB:d1(nat),economy,compiled,planMarket:planAnonymousNationalMarket,permit:approvedDemandProjection};
 const a=await projectNationalCatalogDemand(args);assert.ok(a.ok,a.reason);
 // National anonymous jobseekers lack the registered synthetic pilot's
 // occupational certificates: do not treat the named pilot as mass hires.
 assert.equal(a.projectedPlacements,0);assert.equal(a.roles.length,204);assert.equal(a.formalWorkersChanged,0);assert.equal(a.scenarioState,undefined);
 assert.equal(nat.prepare('SELECT count(*) n FROM nb_event').get().n,0);assert.equal(market.prepare('SELECT count(*) n FROM pop_pilot_economy_receipts').get().n,0);
 // Authorized qualification fixture still cannot create one real named or
 // official hire. Same original national counts and existing actual quotes.
 const {city,districtId}=compiled.approval,nrow=nat.prepare('SELECT state FROM nb_district WHERE district=?').get(districtId),qualified=JSON.parse(nrow.state);
 for(const c of qualified.career.cohorts.filter(c=>c.status==='unemployed')){c.certificates=compiled.approval.employers.flatMap(e=>e.roles.flatMap(r=>r.policy.certificates));c.education=20;c.experience=20;c.minWage=0}
 nat.prepare('UPDATE nb_district SET state=? WHERE district=?').run(JSON.stringify(qualified),districtId);
 const model=await projectNationalCatalogDemand(args);assert.ok(model.ok,model.reason);assert.equal(model.projectedPlacements,11);
 assert.equal(model.roles.find(x=>x.sector===9&&x.roleKey===compiled.approval.employers.find(e=>e.sector===9).roles[0].roleKey).projectedPlacements,0);
 assert.equal(nat.prepare('SELECT count(*) n FROM nb_event').get().n,0);assert.equal(market.prepare('SELECT count(*) n FROM pop_pilot_economy_receipts').get().n,0);
 let calls=0;const r=await projectNationalCatalogDemand({...args,economy:{careerSnapshot:async()=>{if(++calls===2)nat.exec('UPDATE nb_meta SET revision=revision+1');return economy.careerSnapshot()}}});
 assert.equal(r.reason,'source-revision-changed');
 nat.exec('UPDATE nb_meta SET cursor=0');assert.equal((await projectNationalCatalogDemand(args)).reason,'national-district-snapshot-unavailable-or-pending');
 nat.exec('UPDATE nb_meta SET cursor=296;CREATE TABLE users(id TEXT)');assert.equal((await projectNationalCatalogDemand(args)).ok,false);
});

