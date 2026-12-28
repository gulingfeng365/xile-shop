// Reuse the exact reviewed #1297/#1261 owner setup, original bus seat/ticket
// schema and real map survey. Only synthetic test actors, external occupancy,
// grant, fare approvals and game/motion clock; not a serving route.
import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';
import {surveyLine} from '../../site/city2d-apricot-network.js';
import {metre} from '../../site/city2d-grid.js';
import {readPaidChoiceScope,readPaidWaitingChoice,choicePaidWaitingAuthority as A} from './xl-choice-01-paid-waiting.mjs';
import {createChoiceReader,choiceReadAuthority} from './xl-choice-01-core.mjs';
import {createChoiceInteraction} from './xl-choice-01-interaction.mjs';
const fixtureUrl=new URL('../society/world63-paid-owner-current-native.test.mjs',import.meta.url);
const original=readFileSync(fixtureUrl,'utf8'),anchor="\ntest('#304/#330 paid owner exact reviewed fare";
const blob=createHash('sha1').update('blob '+Buffer.byteLength(original)+'\0').update(original).digest('hex');
assert.equal(blob,'dc2cc199b6b7d1e1a3be441ee63e83af74f34cc8','review original owner setup changes');
assert.equal(original.indexOf(anchor),original.lastIndexOf(anchor));assert(original.indexOf(anchor)>0);
let prefix=original.slice(0,original.indexOf(anchor));
const expose='return {sql,db,clock,env,actors,newToken,line,policy,base,time,owner,epoch,updateRole,close:()=>sql.close(),unblock(){external=[];surfaceVersion++}};';
assert(prefix.includes(expose));
// Expose the already-created map and synthetic external test surface for an
// explicit last-seat race. No production source or owner guard is changed.
prefix=prefix.replace(expose,expose.replace('sql,db,clock','world:w,sql,db,clock').replace('unblock(){','occupyAll(){external=Array.from({length:36},(_,i)=>"v-city:"+(i+1));surfaceVersion++},unblock(){'));
prefix=prefix.replace(/from ['"](\.\.?\/[^'"]+)['"]/g,(_m,p)=>'from '+JSON.stringify(new URL(p,fixtureUrl).href)).replaceAll('import.meta.url',JSON.stringify(fixtureUrl.href));
const F=await import('data:text/javascript;base64,'+Buffer.from(prefix+'\nexport {setup,req,result,createManagedCompany};').toString('base64'));
async function fixture(t){
 const f=await F.setup();t.after(f.close);
 let owner=f.owner();assert(owner);
 const [a,b,payee]=f.actors,route=f.line.runs[0].key;
 const company=F.createManagedCompany({id:'fixture-transit',owner:b.uid,executives:[b.uid],approvers:[a.uid],requireSeparateApprover:true});
 const before=JSON.parse(f.sql.prepare('SELECT body FROM society_world WHERE singleton=1').get().body);
 f.sql.prepare('UPDATE society_world SET body=? WHERE singleton=1').run(JSON.stringify({...before,enterprises:{[company.id]:company}}));
 f.sql.prepare('INSERT INTO bus_route_operators VALUES(?,?,?,?,?,1)').run(f.epoch,f.line.key,company.id,payee.uid,'fixture-reviewed-route');
 const ticket=async(p,msg)=>{const r=await owner.ticket(F.req(p,msg),f.env);return {http:r.status,...await r.json()}};
 const fare=async amount=>{
  const proposal=await ticket(b.token,{op:'propose',line:f.line.key,amount});assert(proposal.ok,JSON.stringify(proposal));
  const approval=await ticket(a.token,{op:'approve',line:f.line.key,proposal:proposal.proposal});assert(approval.ok,JSON.stringify(approval));return approval;
 };
 f.time(f.base+1500);await fare(2);
 assert((await F.result(owner,f.env,a.token,{op:'place'})).ok);
 f.time(f.base+1900);assert((await F.result(owner,f.env,a.token,{op:'step',sequence:1,direction:'east'})).ok);
 f.time(f.base+2000);assert((await F.result(owner,f.env,a.token,{op:'wait',route,sequence:2})).ok);
 let quote=null;
 const explicitQuote=async()=>{
  const got=await ticket(a.token,{op:'quote',route,sequence:2});assert(got.ok,JSON.stringify(got));quote=got;return got;
 };
 await explicitQuote();
 // Existing surveyed physical line, not a second navigation network. Original
 // owner compiled this once; the exact shared survey API is called once here to
 // expose the already-verified route geometry for the read projection.
 const survey=surveyLine(f.world,f.line);let item;do item=survey.next();while(!item.done);
 const table=item.value;assert(table);
 const run=table.index.get(route).get(quote.from);assert(run.leg.length/metre>400);assert.equal(run.to,quote.to);
 const scope=()=>readPaidChoiceScope({request:F.req(a.token),env:f.env,regionId:'fixture-apricot-paid-run'},A);
 const rows=async()=>{
  const s=await scope();
  const row=s?await readPaidWaitingChoice({request:F.req(a.token),env:f.env,owner,scope:s,offerId:quote.offer,surveyedTable:table},A):null;
  return {scope:s,row};
 };
 const cache=new Map();
 const reader=createChoiceReader({
  readSnapshot:async({domain,query})=>{const p=await rows();if(p.row)cache.set(p.row.id+'|'+p.row.version,{offer:quote.offer,route,sequence:quote.sequence});return {authorized:domain==='transport'&&query==='fixture-paid-leg',scope:p.scope,query,version:'existing-waiting-intent',complete:false,options:p.row?[p.row]:[]}},
  readCurrentOption:async({domain,query,id})=>{const p=await rows();if(p.row)cache.set(p.row.id+'|'+p.row.version,{offer:quote.offer,route,sequence:quote.sequence});return {authorized:domain==='transport'&&query==='fixture-paid-leg',option:p.row?.id===id?p.row:null}}
 },choiceReadAuthority);
 let beforeSubmit=null,attempted=[];
 const api={readScope:scope,searchOptions:q=>reader.search(q,choiceReadAuthority),getOptionDetails:q=>reader.getOptionDetails(q,choiceReadAuthority),validateSelection:q=>reader.validateSelection(q,choiceReadAuthority),
 confirmSelection:async({id,version})=>{
  const r=cache.get(id+'|'+version);if(!r)return {status:'owner-declined'};
  if(beforeSubmit){const hook=beforeSubmit;beforeSubmit=null;await hook()}
  const body={op:'confirm',route:r.route,sequence:r.sequence,offer:r.offer},result=await ticket(a.token,body);attempted.push({body,result});
  if(result.ok&&result.state==='issued')return {status:'owner-confirmed',receipt:result.leaseId};
  return {status:'owner-declined'}
 }};
 const c=createChoiceInteraction({api,storageKey:'isolated-paid-role',initialQueries:{transport:'fixture-paid-leg'},limit:5});c.setDomain('transport');c.configure({mode:'self'});
 const count=name=>f.sql.prepare('SELECT count(*) n FROM '+name).get().n;
 const totals=()=>[f.sql.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(a.uid).deposit,
 f.sql.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(payee.uid).deposit,count('bus_ticket'),count('world63_confirmed_bus_rides'),count('society_receipts WHERE delta<>0'),count('world63_bus_motion WHERE lease IS NOT NULL')];
 async function door(){
  assert.equal((await F.result(owner,f.env,a.token,{op:'advance'})).doorOpen,false);
  f.time(f.base+2040);assert.equal((await F.result(owner,f.env,a.token,{op:'advance'})).doorOpen,true);
 }
 return {...f,a,b,payee,route,table,api,c,rows,attempted,totals,count,explicitQuote,fare,door,ticket,scope,setBeforeSubmit:x=>{beforeSubmit=x},getQuote:()=>quote,recreate(){owner=f.owner()},currentOwner:()=>owner,ownerHandle:msg=>F.result(owner,f.env,a.token,msg)};
}
test('original paid bus: explicit prior quote only, original frame and surveyed nonzero route; reprice refusal and deliberate confirmation once',async t=>{
 const f=await fixture(t);const q0=f.getQuote(),before=f.totals(),offers=f.count('bus_wait_offer');
 assert.equal(await readPaidWaitingChoice({request:F.req(f.b.token),env:f.env,owner:f.currentOwner(),scope:await f.scope(),offerId:q0.offer,surveyedTable:f.table},A),null);
 await f.c.search();assert.equal(f.count('bus_wait_offer'),offers);assert.equal(f.c.getState().result.options[0].availability,'unknown');
 await f.door();await f.c.search();
 let row=f.c.getState().result.options[0];assert.equal(row.availability,'available');assert.equal(row.metrics.totalCost,2);assert(row.metrics.rideMetres>400);t.diagnostic('original surveyed single leg '+row.metrics.rideMetres+' m');
 assert.equal(row.expiresAt,null);assert.equal(row.expiresMotionMs,q0.expiresMotionMs);assert.notEqual(row.expiresMotionMs, row.updatedAt);
 f.c.select(row.id);await f.c.validate();assert(f.c.getState().canConfirm);assert.equal(f.count('bus_wait_offer'),offers);
 // Original approvals change fare before confirm; G revalidates original
 // active rate and no replacement quote or sale happens automatically.
 await f.fare(3);await f.c.confirm();assert.equal(f.attempted.length,0);assert.deepEqual(f.totals(),before);assert.equal(f.count('bus_wait_offer'),offers);
 await f.explicitQuote();await f.c.search();row=f.c.getState().result.options[0];assert.equal(row.metrics.totalCost,3);
 f.c.select(row.id);await f.c.validate();
 // Actual original owner tariff change after final confirmation read, old
 // original offer is sent without accepting the changed amount.
 f.setBeforeSubmit(()=>f.fare(4));await f.c.confirm();assert.equal(f.attempted.length,1);assert.equal(f.attempted[0].result.ok,false);assert.deepEqual(f.totals(),before);
 await f.explicitQuote();await f.c.search();row=f.c.getState().result.options[0];assert.equal(row.metrics.totalCost,4);f.c.select(row.id);await f.c.validate();
 // Normal same-role clock progression within the original read frame:
 // no frozen game clock demanded from player; same offer still exact,
 // independently verified current frame/role and original confirm.
 f.time(f.base+2080);await f.c.confirm();
 assert(f.c.getState().confirmed,JSON.stringify(f.c.getState()));assert.equal(f.attempted.length,2);assert.equal(f.attempted[1].result.amount,4);
 assert.deepEqual(f.totals(),[96,4,1,1,2,1]);
 const receipt=f.sql.prepare('SELECT * FROM bus_ticket').get(),ride=f.sql.prepare('SELECT * FROM world63_confirmed_bus_rides').get();
 assert.equal(receipt.lease,ride.lease_id);assert.equal(receipt.vehicle,ride.vehicle_id);assert.equal(receipt.amount,4);
 assert.deepEqual(f.sql.prepare('SELECT command,delta FROM society_receipts WHERE delta<>0 ORDER BY delta').all().map(r=>[r.command,r.delta]),[['bus-fare',-4],['bus-revenue',4]]);
 f.recreate();const replay=await f.ticket(f.newToken,f.attempted[1].body);assert(replay.ok&&replay.replay);assert.equal(replay.leaseId,receipt.lease);assert.deepEqual(f.totals(),[96,4,1,1,2,1]);
});
test('actual original expired quote and lost boarding frame fail after final read, no ticket/seat/debit',async t=>{
 const f=await fixture(t);await f.door();await f.c.search();const row=f.c.getState().result.options[0];assert.equal(row.availability,'available');f.c.select(row.id);await f.c.validate();const before=f.totals();
 f.setBeforeSubmit(()=>f.time(f.base+33000));await f.c.confirm();
 assert.equal(f.attempted.length,1);assert.equal(f.attempted[0].result.ok,false);assert.deepEqual(f.totals(),before);
 await f.c.search();assert.equal(f.c.getState().result.options.length,0);assert.equal(f.c.getState().canConfirm,false);
});
test('original last-seat gate changes to full synthetic external occupancy after final read; no alternative automatic fare',async t=>{
 const f=await fixture(t);await f.door();await f.c.search();const row=f.c.getState().result.options[0];assert.equal(row.availability,'available');f.c.select(row.id);await f.c.validate();const before=f.totals();
 f.setBeforeSubmit(async()=>{
  f.occupyAll();f.time(f.base+2080);await f.ownerHandle({op:'advance'});f.time(f.base+2120);await f.ownerHandle({op:'advance'});
 });
 await f.c.confirm();assert.equal(f.attempted.length,1);assert.equal(f.attempted[0].result.ok,false);assert.deepEqual(f.totals(),before);
 await f.c.search();const next=f.c.getState().result.options[0];assert(next?.availability!=='available');assert.equal(f.c.getState().canConfirm,false);
});
