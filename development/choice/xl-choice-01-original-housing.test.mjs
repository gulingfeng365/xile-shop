// Original city2d-home-market-bank fixture pattern: real native housing owner,
// original processWorld CAS, SQLite receipt/bank triggers; isolated actors only.
import test from 'node:test';import assert from 'node:assert/strict';
import {sandbox,guest} from '../society/preview.mjs';
import {processWorld} from '../society/worker.mjs';
import {readState} from '../society/storage.mjs';
import {homeTerm,homeMarketView} from '../society/home-market.mjs';
import {shiftMs} from '../../site/city2d-jobs.js';
import {projectNativeHousing,choiceNativeHousingAuthority as H} from './xl-choice-01-native-housing.mjs';
import {createChoiceReader,choiceReadAuthority} from './xl-choice-01-core.mjs';
import {createChoiceInteraction} from './xl-choice-01-interaction.mjs';
const operation=query=>query==='fixture-rent'?'rent':query==='fixture-buy'?'buy':null;
const id=(unit,op)=>'native-home:'+unit+':'+op;
async function fixture(t){
 const env=sandbox();t.after(()=>env.db.close());env.SOCIETY_HOME_MARKET='isolated';
 let now=3600000;env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50});
 const user=await guest(env.db,100000),rivals=await Promise.all(Array.from({length:4},()=>guest(env.db,100000)));
 const visit=(p,command)=>processWorld(env,p.id,command);
 // Persist each current test role through original no-value stride command.
 for(const [i,p] of [user,...rivals].entries())await visit(p,{type:'stride',run:false,request:'choice-home-init-'+i});
 const state=async()=>readState(env.XILE_DB);
 const balance=p=>env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(p.id).deposit;
 const debits=p=>env.db.prepare('SELECT request_id,delta,command FROM society_receipts WHERE actor=? AND delta<0 ORDER BY version').all(p.id);
 const currentScope=r=>({epochId:'explicit-native-housing-fixture',worldVersion:r.version,worldMs:r.state.now,regionId:'city-0'});
 const cache=new Map();
 async function options(query){
  const op=operation(query);
  if(!op)return {ok:false,complete:false,options:[]};
  const packet=await visit(user),r=await state(),scope=currentScope(r);
  const owner={authorityVerified:true,scope,actorId:user.id,mode:'isolated-original-native'};
  // In this isolated original-native fixture, all native rights are in the
  // original state; exact same homeMarketView and private inventory is the
  // authority. Do not supply this proof mode for production formal rights.
  const view=homeMarketView(r.state,user.id);
  assert.deepEqual(packet.homeMarket,view);
  const rights={...owner,tick:r.state.tick,city:0,complete:true,verifiedAvailableUnits:view.quotes.filter(x=>x[0]<30).map(x=>x[0])};
  const data=projectNativeHousing({scope,state:r.state,owner,verifiedRights:rights,city:0,operation:op,expiresAt:scope.worldMs+1000},H);
  assert(data.ok);
  for(const o of data.options){const unit=Number(o.id.split(':')[1]),quote=view.quotes.find(q=>q[0]===unit);assert.equal(o.metrics.totalCost,quote[op==='rent'?1:2]);cache.set(o.id+'|'+o.version,{unit,op,price:o.metrics.totalCost,revision:view.revision,scope})}
  return {...data,scope,view,rights,owner,r};
 }
 const reader=createChoiceReader({
  readSnapshot:async({domain,query})=>{const p=await options(query);return {authorized:domain==='housing'&&p.ok,scope:p.scope,query,version:'native-home-'+p.scope?.worldVersion,complete:p.complete,options:p.options}},
  readCurrentOption:async({domain,query,id})=>{const p=await options(query);return {authorized:domain==='housing'&&p.ok,option:p.options.find(o=>o.id===id)}}
 },choiceReadAuthority);
 let hook=null,attempted=[];
 const api={readScope:async()=>{await visit(user);return currentScope(await state())},searchOptions:q=>reader.search(q,choiceReadAuthority),getOptionDetails:q=>reader.getOptionDetails(q,choiceReadAuthority),validateSelection:q=>reader.validateSelection(q,choiceReadAuthority),
 confirmSelection:async({id,version,scope})=>{
  const offer=cache.get(id+'|'+version);if(!offer||offer.scope.worldVersion!==scope.worldVersion)return {status:'owner-declined'};
  const h=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(id+'|'+version))),x=>x.toString(16).padStart(2,'0')).join('').slice(0,32);
  const request='choice-home-'+h,body={type:'homeMarket',op:offer.op,unit:offer.unit,price:offer.price,request,revision:offer.revision};
  if(hook){const f=hook;hook=null;await f()}
  try{const result=await visit(user,body);attempted.push({body,ok:true});const receipt=env.db.prepare('SELECT request_id,delta FROM society_receipts WHERE actor=? AND request_id=?').get(user.id,request);assert.equal(receipt.delta,-offer.price);return {status:'owner-confirmed',receipt:receipt.request_id,result}}
  catch(e){attempted.push({body,ok:false,message:String(e?.message)});return {status:'owner-declined'}}
 }};
 const c=createChoiceInteraction({api,storageKey:'native-housing-fixture-role',initialQueries:{housing:'fixture-rent'},limit:100});c.setDomain('housing');
 async function rentOrBuy(p,unit,op='rent'){
  const v=await visit(p),quote=v.homeMarket.quotes.find(q=>q[0]===unit);assert(quote);
  const body={type:'homeMarket',op,unit,price:quote[op==='rent'?1:2],request:'fixture-direct-'+crypto.randomUUID(),revision:v.homeMarket.revision};
  const receipt=await visit(p,body);return {receipt,body};
 }
 return {env,c,user,rivals,state,balance,debits,attempted,visit,rentOrBuy,options,advance:async time=>{now=time;await visit(user)},beforeSubmit:f=>{hook=f}};
}
test('original native rent: changed demand quote after final read denies old amount, alternate chosen once with original lease and bank receipt',async t=>{
 const f=await fixture(t);await f.c.search();const r=f.c.getState().result;assert.equal(r.matched,30);assert.equal(r.lowestTotalCost,54);assert(r.options.every(o=>o.availability==='available'));assert(!JSON.stringify(r).includes('homeTitle'));
 f.c.select(id(0,'rent'));await f.c.validate();assert(f.c.getState().canConfirm);const old=f.c.getState().selected.metrics.totalCost;
 // Three new original city leases raise original homeQuote by 2; no fake price edit.
 f.beforeSubmit(async()=>{for(let i=0;i<3;i++)await f.rentOrBuy(f.rivals[i],i+1)});
 await f.c.confirm();assert.equal(f.attempted.length,1);assert.match(f.attempted[0].message,/报价已变化/);assert.equal(f.balance(f.user),100000);assert.equal(f.debits(f.user).length,0);
 await f.c.search();assert.equal(f.c.getState().result.options.find(o=>o.id===id(0,'rent')).metrics.totalCost,old+2);
 f.c.configure({mode:'self'});await f.c.search();f.c.select(id(4,'rent'));await f.c.validate();assert(f.c.getState().canConfirm);
 const selected=f.c.getState().selected.metrics.totalCost,before=await f.state();await f.c.confirm();assert(f.c.getState().confirmed);
 const after=await f.state(),p=after.state.people[f.user.id];assert.equal(p.lease.unit,4);assert.equal(p.lease.until,after.state.tick+homeTerm);assert.equal(p.homeTitle,undefined);
 assert.equal(after.state.firms[9].cash,before.state.firms[9].cash+selected);assert.equal(f.balance(f.user),100000-selected);assert.equal(f.debits(f.user).length,1);
 assert.equal((await f.visit(f.user,f.attempted[1].body)).replay,true);assert.equal(f.balance(f.user),100000-selected);assert.equal(f.debits(f.user).length,1);
});
test('original purchase: race from rival tenancy blocks target, self-selected different title settles exactly once and later cannot overwrite',async t=>{
 const f=await fixture(t);f.c.configure({query:'fixture-buy'});await f.c.search();
 f.c.select(id(0,'buy'));await f.c.validate();f.beforeSubmit(()=>f.rentOrBuy(f.rivals[0],0));await f.c.confirm();
 assert.equal(f.attempted.length,1);assert.match(f.attempted[0].message,/已售出或租用/);assert.equal(f.debits(f.user).length,0);assert.equal(f.balance(f.user),100000);
 await f.c.search();const offer=f.c.getState().result.options.find(o=>o.id===id(1,'buy'));assert(offer);assert(!f.c.getState().result.options.some(o=>o.id===id(0,'buy')));
 f.c.select(offer.id);await f.c.validate();await f.c.confirm();assert(f.c.getState().confirmed);
 const after=await f.state(),p=after.state.people[f.user.id];assert.equal(p.homeTitle.unit,1);assert.equal(p.lease,undefined);assert.equal(p.homeRevision,p.homeTitle.serial);
 assert.equal(after.state.people[f.rivals[0].id].lease.unit,0);assert.equal(f.balance(f.user),100000-offer.metrics.totalCost);
 assert.equal((await f.visit(f.user,f.attempted[1].body)).replay,true);assert.equal(f.debits(f.user).length,1);
 await f.c.search();assert.equal(f.c.getState().result.matched,0);assert.equal(f.c.getState().selected,null);
 assert.deepEqual((await f.state()).state.people[f.user.id].homeTitle,p.homeTitle);
});
test('current role obtains a native lease outside selection, original stale revision cannot overwrite it or auto-renew at explicit expiry',async t=>{
 const f=await fixture(t);await f.c.search();f.c.select(id(0,'rent'));await f.c.validate();
 // Same disposable actor obtains a different original lease after UI final check.
 f.beforeSubmit(()=>f.rentOrBuy(f.user,2));await f.c.confirm();assert.equal(f.c.getState().confirmed,false);assert.match(f.attempted[0].message,/房产状态已变化/);
 const before=await f.state(),lease=before.state.people[f.user.id].lease,rev=before.state.people[f.user.id].homeRevision,cash=f.balance(f.user);
 assert.equal(lease.unit,2);assert.equal(f.debits(f.user).length,1);
 await f.c.search();assert.equal(f.c.getState().result.matched,0);
 // Advance the isolated original game clock, not a real elapsed 7-day run.
 await f.advance((lease.until-1)*shiftMs);
 let active=await f.state();assert.equal(active.state.tick,lease.until-1);assert.equal(active.state.people[f.user.id].lease.until,lease.until);
 await f.c.search();assert.equal(f.c.getState().result.matched,0);
 await f.advance(lease.until*shiftMs);
 const expired=await f.state();assert.equal(expired.state.tick,lease.until);assert.equal(expired.state.people[f.user.id].homeRevision,rev);
 assert.equal(f.debits(f.user).length,1);assert.equal(f.balance(f.user),cash);
 await f.c.search();assert.equal(f.c.getState().selected,null);assert.equal(f.c.getState().canConfirm,false);assert.equal(f.attempted.length,1);
 // Expired lease does not create automatic replacement or title, even if
 // the vendor closed during genuine accelerated economic simulation.
 assert.equal(expired.state.people[f.user.id].homeTitle,undefined);
});
test('separate legal rights proof cannot be inferred from original native market quotes',async t=>{
 const f=await fixture(t),x=await f.options('fixture-rent');
 const q={scope:x.scope,state:x.r.state,owner:x.owner,verifiedRights:{...x.rights,verifiedAvailableUnits:[],complete:false},city:0,operation:'rent',expiresAt:x.scope.worldMs+1000};
 const projected=projectNativeHousing(q,H);assert(projected.ok);assert.equal(projected.complete,false);assert(projected.options.every(o=>o.availability==='unknown'));
 assert.equal(projectNativeHousing({...q,owner:{...x.owner,actorId:'wrong'}},H).ok,false);
 assert.equal(projectNativeHousing(q,Symbol()).ok,false);
});
