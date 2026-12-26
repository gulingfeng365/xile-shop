// Only a temporary in-memory housing fixture and anonymous checked-in
// aggregates are used. The source adapters execute their original SQL.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {create,view} from './model.mjs';
import {guest,sandbox} from './preview.mjs';
import {processWorld} from './worker.mjs';
import {readState,writeState} from './storage.mjs';
import {shiftMs} from '../../site/city2d-jobs.js';
import {newBlankPlayer} from './player-shape.mjs';
import {fixture,seedApprovedFullScope} from './housing-supply/housing-supply-fixture.mjs';
import {readFormalHouseholdEconomy,readFormalHousingSupply} from './world63-formal-household-economy.mjs';
import {economyPressureAuthority,readFormalEconomicCapacity,readFormalRecordedTradeReceipts} from './world63-formal-pop-economic-pressure.mjs';
import {verifiedEconomicCohorts} from './world63-formal-economic-cohorts.mjs';
import {compileAnonymousHouseholdDemand,captureHouseholdMealQuotes} from './world63-household-demand-anonymous.mjs';

export const encoded=readFileSync(new URL('./world63-c38-income-projection.json.gz.b64',import.meta.url),'utf8');
export const planner=await compileAnonymousHouseholdDemand(encoded);
export const {epoch_id:epochId,epoch_at:epochAt}=verifiedEconomicCohorts.pins;
export function setup(ctx){
 const f=fixture();ctx.after(()=>f.db.close());seedApprovedFullScope(f);
 const {db}=f,s=create(epochAt);
 db.prepare("UPDATE society_receipts SET world_ms=? WHERE actor=''").run(epochAt);
 for(const table of ['society_pop_generated_policy','world63_c38_allocation_manifest',
  'society_pop_append_tranche_scope','society_pop_append_tranche_activations'])
  db.prepare('UPDATE '+table+' SET epoch_at=?').run(epochAt);
 // Existing housing fixture has two occupied listings and one separate
 // birth residence. Preserve their status when using the pinned epoch.
 for(const {entity_id,body} of db.prepare("SELECT entity_id,body FROM society_entities WHERE kind='people'").all()){
  const p={...newBlankPlayer(),...JSON.parse(body)};
  if(p.lease)p.lease.until=p.lease.until>62?s.tick+42:s.tick;
  s.people[entity_id]=p;
 }
 s.firms[21].open=false;
 let version=19;
 const put=db.prepare('INSERT OR REPLACE INTO society_entities VALUES(?,?,?,?)');
 function commit(){
  version++;
  db.prepare('UPDATE society_world SET version=?,body=?').run(version,JSON.stringify({format:2,now:s.now,tick:s.tick,development:{}}));
  for(const [i,firm] of s.firms.entries())put.run('firms',String(i),version,JSON.stringify(firm));
  for(const [id,p] of Object.entries(s.people))put.run('people',id,version,JSON.stringify(p));
 }
 commit();
 const binding={prepare(sql){
  assert.match(sql,/^WITH /);const statement=db.prepare(sql);
  return {bind:(...params)=>({all:async()=>({results:statement.all(...params)})})};
 }};
 const capacity=()=>readFormalEconomicCapacity(binding,{scope:'world63-economic-pressure-v1',
  epochId,epochAt,worldVersion:version,window:s.tick},economyPressureAuthority);
 const quotes=()=>({version,tick:s.tick,worldMs:s.now,firms:view(s,'self',[]).firms.map(f=>f.sector===6?
  {city:f.city,sector:f.sector,open:f.open,sealed:!!f.sealed,stock:f.stock,price:f.price}:null)});
 const market=()=>captureHouseholdMealQuotes(quotes());
 const housing=city=>readFormalHousingSupply(f.binding,'self',city);
 const observe=async(city=0,scenario={})=>planner.city({housing:await housing(city),capacity:await capacity(),
  market:market(),...scenario});
 return {...f,s,capacity,quotes,market,housing,observe,commit};
}
export const privateFields=/"(?:viewer|actor|uid|cid|householdId|wallet|deposit|account|address|unit|door|staff|roster|owner|homeTitle|lease|members|firms)"|private-peer|self-role-id/;

// The market replay uses the original isolated bank triggers, version
// checks and receipt transaction. No hand-written balance adjustments.
export async function tradingTrial(ctx){
 const {s,db:source}=setup(ctx),env=sandbox(),{db,XILE_DB:binding}=env;
 ctx.after(()=>db.close());
 env.SOCIETY_HOME_MARKET='isolated';
 let worldMs=epochAt;
 env.WORLD_CLOCK={fetch:()=>Response.json({worldMs,rate:50,paused:false})};
 const {id}=await guest(db,210),{id:poor}=await guest(db,17);
 s.people[id]=s.people.self;delete s.people.self;
 s.people[poor]={...newBlankPlayer(),cid:'synthetic-poor',generation:1};
 // Only copy the aggregate planning fixtures and empty relationship
 // tables absent from the standard in-memory preview.
 for(const {name,sql} of source.prepare("SELECT name,sql FROM sqlite_master WHERE type='table'").all()){
  if(!/^(?:society_pop_|world63_c38_|xile_marriage_|player_homes)[a-z0-9_]*$/.test(name))continue;
  if(db.prepare('SELECT 1 FROM sqlite_master WHERE name=?').get(name))continue;
  db.exec(sql);
  for(const r of source.prepare('SELECT * FROM '+name).all()){
   db.prepare('INSERT INTO '+name+' VALUES('+Object.keys(r).map(()=>'?').join(',')+')').run(...Object.values(r));
  }
 }
 const insert=binding.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)');
 await binding.batch([insert.bind('','fixture','fixture',0,1,epochAt),...writeState(binding,s,1)]);
 await binding.batch([insert.bind('',epochId,'initial-national-world',0,2,epochAt),...writeState(binding,s,2)]);
 const numbered={prepare(sql){
  assert.match(sql,/^WITH/);const statement=db.prepare(sql);
  return {bind:(...args)=>({first:async()=>statement.get(Object.fromEntries(args.map((v,i)=>[i+1,v])))})};
 }};
 const run=(command,actor=id)=>processWorld(env,actor,command);
 async function snapshot(scenario={}){
  const {version,state}=await readState(binding),tick=state.tick;
  const scope={scope:'world63-economic-pressure-v1',epochId,epochAt,worldVersion:version,window:tick};
  const market=captureHouseholdMealQuotes({version,tick,worldMs:state.now,firms:view(state,id,[]).firms});
  const housing=await readFormalHousingSupply(numbered,id,0);
  const capacity=await readFormalEconomicCapacity(binding,scope,economyPressureAuthority);
  const summary=planner.city({housing,capacity,market,...scenario});
  const own=await readFormalHouseholdEconomy(numbered,id);
  const trades=await readFormalRecordedTradeReceipts(binding,scope,economyPressureAuthority);
  return {summary,housing,market,capacity,own,trades,state};
 }
 const nextShift=async()=>{worldMs+=shiftMs;await processWorld(env)};
 return {id,poor,run,snapshot,nextShift};
}
