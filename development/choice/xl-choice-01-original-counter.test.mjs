// Derived from the original #1084 household-counter-loop test at 3672fdf.
// Original Worker, original SQLite schema, original receipt / bank trigger.
// Disposable fictional actors, prepared site states and stand positions only.
// No formal movement proof, production presence, live API, or new ledger.
import test from 'node:test';
import assert from 'node:assert/strict';
import {create} from '../society/model.mjs';
import {guest,sandbox} from '../society/preview.mjs';
import worker from '../society/worker.mjs';
import {districtSites,developmentEntrance} from '../../site/city2d-development.js';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace,pedestrianWalkingPenalty} from '../../site/city2d-streets.js';
import {findFootPath} from '../../site/city2d-journey-guide.js';
import {readMealChoice} from './xl-choice-01-adapters.mjs';
import {createChoiceReader,choiceReadAuthority} from './xl-choice-01-core.mjs';
import {createChoiceInteraction} from './xl-choice-01-interaction.mjs';
const sku='enterprise-food:1';
const sites=districtSites.filter(s=>s.city===0).slice(0,2);
const [A,B]=sites.map(s=>s.id);
const map=expand(region(simulate(0)),0,()=>{});
function staticApproach(){
 const pass=(x,y)=>!blocker('street',x,y,map,true)&&pedestrianRoadPlace(map.at(x,y),x,y)!=='road';
 const edge=(x,y,u,v)=>{const n=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)/2));for(let i=0;i<=n;i++)if(!pass(x+(u-x)*i/n,y+(v-y)*i/n))return false;return true};
 const points=sites.map(s=>{
  const e=developmentEntrance(s.id),door=map.at(s.i*width,originY(s.j)).stops[s.id];
  assert.deepEqual([e.x,e.y],door.slice(0,2));
  const p=[e.x,e.y+18];assert(pass(...p));return p;
 });
 const raw=findFootPath(...points,{width:map.w,cell:12,maxNodes:3500,passable:pass,edgePassable:edge,costAt:(x,y)=>pedestrianWalkingPenalty(map.at(x,y),x,y)});
 assert.ok(raw?.length);
 const path=[points[0],...raw,points[1]].filter((p,i,l)=>!i||Math.hypot(p[0]-l[i-1][0],p[1]-l[i-1][1])>1e-6);
 assert(path.slice(1).every((p,i)=>edge(...path[i],...p)));
 const units=path.slice(1).reduce((n,p,i)=>n+Math.hypot(p[0]-path[i][0],p[1]-path[i][1]),0);
 assert(units>0);
 return {metres:units/24,routeMetres:Math.ceil(units/24),points:path.length};
}
const approach=staticApproach();
async function fixture(t){
 const env=sandbox();
 t.after(()=>env.db.close());
 let worldMs=3600000;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs,rate:50,paused:false});
 const origin='http://127.0.0.1';
 const pulse=env.db.prepare('INSERT OR REPLACE INTO society_presence VALUES(?,?,?,?,?,?,?)');
 const stand=(person,door,room=door+':1',vehicle=0)=>pulse.run(person.id,person.id,room,420,250,vehicle,Date.now());
 const state=create(worldMs);
 state.development??={};for(const id of [A,B])state.development[id]={kind:1,phase:'open'};
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
 const owners=await Promise.all([guest(env.db,120),guest(env.db,120)]);
 const buyer=await guest(env.db,100),competitors=await Promise.all(Array.from({length:6},()=>guest(env.db,30)));
 const http=(p,body)=>worker.fetch(new Request(origin+'/api/world/society',{...(body?{method:'POST',body:JSON.stringify(body)}:{}),headers:{origin,'Content-Type':'application/json',...(p?{cookie:'trial_id='+p.token}:{})}}),env);
 const read=async(p,body)=>{const r=await http(p,body);assert.equal(r.status,200,await r.clone().text());return r.json()};
 const command=(id,op,request,price)=>({type:'enterprise',id,op,request,price});
 const deliveries=[];
 for(let i=0;i<2;i++){
  const id=sites[i].id,owner=owners[i];stand(owner,id);
  await read(owner,command(id,'register','choice-register-'+i));
  const supply=await read(owner,command(id,'order','choice-order-'+i));assert.equal(supply.enterprises[id].stock,0);deliveries.push(supply.enterprises[id].delivery.due);
  await read(owner,command(id,'open','choice-open-'+i));
 }
 worldMs=Math.max(...deliveries);
 stand(buyer,A);
 const delivered=await read(buyer);
 assert.equal(delivered.enterprises[A].stock,6);assert.equal(delivered.enterprises[B].stock,6);
 const balance=p=>env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(p.id).deposit;
 const debits=()=>env.db.prepare('SELECT request_id,delta,command FROM society_receipts WHERE actor=? AND delta<0 ORDER BY version').all(buyer.id);
 const revision=()=>env.db.prepare('SELECT version FROM society_world').get().version;
 const scope=()=>({epochId:'choice-isolated-original-counter',worldVersion:revision(),worldMs,regionId:'city-0'});
 let originId=A, beforeSubmit=null,attempted=[];
 const tokenRows=new Map();
 async function snapshot(){
  const packet=await read(buyer);
  const current=scope();
  const rows=sites.map(site=>{
   const id=site.id,shop=packet.enterprises[id],sameDoor=id===originId;
   const version=[current.worldVersion,shop?.price,shop?.stock].join(':');
   // The 18-unit exterior approaches were verified against the original map.
   // The current indoor stand, opening window and timing are test-only owner
   // fixture inputs, not formal trip completion. Round route distance upward
   // to the existing original planner's whole-metre input contract.
   const route={doorId:id,originId,worldVersion:current.worldVersion,reachable:true,metres:sameDoor?0:approach.routeMetres,arrivalMs:worldMs+(sameDoor?0:1000)};
   const row=readMealChoice({scope:current,city:0,originId,doorId:id,kind:'enterprise',enterprises:packet.enterprises,route,
    hours:{opensAt:worldMs-1000,closesAt:worldMs+60000},version,expiresAt:worldMs+10000,budget:packet.account.deposit,sku});
   if(row)tokenRows.set(id+'|'+version,{id,version,price:row.metrics.totalCost,scope:current});
   return row;
  }).filter(Boolean);
  return {scope:current,rows};
 }
 const reader=createChoiceReader({
  readSnapshot:async({domain,query})=>{const q=await snapshot();return {authorized:domain==='shopping'&&query===sku,scope:q.scope,query,version:'world-'+q.scope.worldVersion,options:q.rows,complete:true}},
  readCurrentOption:async({domain,query,id})=>{const q=await snapshot();return {authorized:domain==='shopping'&&query===sku,option:q.rows.find(o=>o.id===id)}}
 },choiceReadAuthority);
 const api={
  readScope:async()=>{await read(buyer);return scope()},
  searchOptions:q=>reader.search(q,choiceReadAuthority),
  getOptionDetails:q=>reader.getOptionDetails(q,choiceReadAuthority),
  validateSelection:q=>reader.validateSelection(q,choiceReadAuthority),
  // Test-only injected original owner callback: never requotes a changed
  // price automatically; uses the previously validated exact option/version.
  confirmSelection:async({id,version,scope:expected})=>{
   const quote=tokenRows.get(id+'|'+version);
   if(!quote||quote.scope.worldVersion!==expected.worldVersion)return {status:'owner-declined'};
   const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(id+'|'+version))),x=>x.toString(16).padStart(2,'0')).join('').slice(0,32);
   const request='choice-buy-'+hash,body=command(id,'buy',request,quote.price);
   if(beforeSubmit){const hook=beforeSubmit;beforeSubmit=null;await hook()}
   attempted.push(body);
   const response=await http(buyer,body);
   if(response.status!==200)return {status:'owner-declined'};
   const packet=await response.json(),receipt=env.db.prepare('SELECT request_id,delta FROM society_receipts WHERE actor=? AND request_id=?').get(buyer.id,request);
   assert.equal(receipt.delta,-quote.price);
   return {status:'owner-confirmed',receipt:receipt.request_id,packet};
  }
 };
 const c=createChoiceInteraction({api,storageKey:'isolated-choice-buyer',initialQueries:{shopping:sku},limit:10});
 const move=id=>{originId=id;stand(buyer,id)};
 const changePrice=async(id,price)=>{
  const owner=owners[id===A?0:1];stand(owner,id);
  await read(owner,command(id,'proposePrice','choice-propose-'+price,price));await read(owner,command(id,'approvePrice','choice-approve-'+price));
 };
 const fillCompetitor=async(p,id,n)=>{stand(p,id);return read(p,command(id,'buy','choice-rival-'+n,18))};
 return {c,api,env,buyer,owners,competitors,http,read,command,move,stand,changePrice,fillCompetitor,balance,debits,attempted,setBeforeSubmit:f=>{beforeSubmit=f}};
}
test('original Worker: changed price during final handoff denies debit; user deliberately changes shop, buys once, replay retains receipt',async t=>{
 const f=await fixture(t);console.log('mapped external approach only',approach);
 await f.c.search();const first=f.c.getState().result;
 assert.equal(first.matched,2);assert.equal(first.lowestTotalCost,18);assert(first.options.every(o=>o.availability==='available'));
 assert.equal(first.options.find(o=>o.id===B).metrics.metres,approach.routeMetres);
 assert.equal(f.debits().length,0);
 f.c.select(A);await f.c.validate();assert(f.c.getState().canConfirm);
 // Owner changes price AFTER the choice controller's final fresh read.
 f.setBeforeSubmit(()=>f.changePrice(A,25));await f.c.confirm();
 assert.equal(f.c.getState().confirmed,false);assert.equal(f.debits().length,0);assert.equal(f.balance(f.buyer),100);
 assert.equal(f.attempted.length,1);assert.equal(f.attempted[0].price,18);assert.equal(f.attempted[0].id,A);
 const after=await f.read(f.buyer);assert.equal(after.enterprises[A].price,25);assert.equal(after.enterprises[A].stock,6);
 // No formal movement: place the disposable test actor at the original B counter,
 // as #1084 did. The actual purchase guard still rejects street/vehicle.
 f.move(B);await f.c.search();f.c.configure({mode:'self'});await f.c.search();
 f.c.select(B);await f.c.validate();assert(f.c.getState().canConfirm);
 const before=await f.read(f.buyer);
 await f.c.confirm();assert(f.c.getState().confirmed);assert.equal(f.attempted.length,2);
 const bought=await f.read(f.buyer),receipt=f.debits();assert.equal(bought.account.deposit,82);assert.equal(bought.me.energy-before.me.energy,12);assert.equal(bought.enterprises[B].stock,5);
 assert.equal(bought.enterprises[A].stock,6);assert.equal(receipt.length,1);assert.equal(receipt[0].delta,-18);
 const replay=await f.read(f.buyer,f.attempted[1]);assert.equal(replay.replay,true);assert.equal(replay.enterprises[B].stock,5);assert.equal(f.debits().length,1);assert.equal(f.balance(f.buyer),82);
 assert.equal((await f.http(f.buyer,{...f.attempted[1],price:17})).status,409);
});
test('original Worker: expired quote before final confirm, last-stock competitor wins, no automatic alternate purchase',async t=>{
 const f=await fixture(t);
 await f.c.search();f.c.select(A);await f.c.validate();assert(f.c.getState().canConfirm);
 await f.changePrice(A,19);await f.c.confirm();assert.equal(f.attempted.length,0);assert.equal(f.balance(f.buyer),100);
 f.move(B);
 for(let i=0;i<5;i++)await f.fillCompetitor(f.competitors[i],B,i);
 await f.c.search();f.c.select(B);await f.c.validate();assert(f.c.getState().canConfirm);
 // Last stock vanishes between the controller's final read and original POST.
 f.setBeforeSubmit(()=>f.fillCompetitor(f.competitors[5],B,5));await f.c.confirm();
 assert.equal(f.attempted.length,1);assert.equal(f.debits().length,0);assert.equal(f.balance(f.buyer),100);
 const exhausted=await f.read(f.buyer);assert.equal(exhausted.enterprises[B].stock,0);assert.equal(exhausted.enterprises[A].stock,6);
 // A new deliberate selection at the other exact lawful counter. Street and
 // vehicle positions are not accepted even with the current quote.
 f.move(A);await f.c.search();f.c.select(A);await f.c.validate();assert(f.c.getState().canConfirm);
 const quote=f.c.getState().selected.metrics.totalCost;
 f.stand(f.buyer,A,'street');assert.equal((await f.http(f.buyer,f.command(A,'buy','choice-street-deny',quote))).status,409);
 f.stand(f.buyer,A,A+':1',1);assert.equal((await f.http(f.buyer,f.command(A,'buy','choice-vehicle-deny',quote))).status,409);
 f.stand(f.buyer,A);await f.c.confirm();assert(f.c.getState().confirmed);
 assert.equal(f.debits().length,1);assert.equal(f.debits()[0].delta,-19);assert.equal(f.balance(f.buyer),81);
 const bought=await f.read(f.buyer);assert.equal(bought.enterprises[A].stock,5);assert.equal(bought.enterprises[B].stock,0);
 const replay=await f.read(f.buyer,f.attempted[1]);assert.equal(replay.replay,true);assert.equal(f.debits().length,1);
});
test('original SQLite receipt committed but owner reply lost: UI locks, explicit same original request returns one receipt',async t=>{
 const f=await fixture(t),original=f.api.confirmSelection;
 f.api.confirmSelection=async q=>{const result=await original(q);assert.equal(result.status,'owner-confirmed');throw Error('test-only original response lost after committed receipt')};
 f.move(B);await f.c.search();f.c.select(B);await f.c.validate();assert(f.c.getState().canConfirm);
 await f.c.confirm();assert(f.c.getState().uncertainOutcome);assert.equal(f.balance(f.buyer),82);assert.equal(f.debits().length,1);
 await f.c.confirm();await f.c.search();assert.equal(f.attempted.length,1);
 const replay=await f.read(f.buyer,f.attempted[0]);assert.equal(replay.replay,true);assert.equal(replay.enterprises[B].stock,5);assert.equal(f.debits().length,1);assert.equal(f.balance(f.buyer),82);
});
