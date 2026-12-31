import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCityShopCheckout,currentHomeMarketTransaction,homeMarketViewSignature,currentHomeReturnIntent,homeSaleAvailability,homeSaleAvailabilityText} from '../../site/city2d-society.js';
import {createOverviewScopeGuard} from '../../site/city2d-rebuild-scope-read.js';
import {sandbox,guest} from '../society/preview.mjs';
import {processWorld} from '../society/worker.mjs';
import {world63OwnerEntry} from '../society/world63-owner-entry.mjs';
import {create} from '../society/model.mjs';
import {readState,writeState} from '../society/storage.mjs';
import {newBlankPlayer} from '../society/player-shape.mjs';
import {wards,apartment} from '../../site/city2d-atlas.js';
import {cityNames} from '../../site/city2d-cities.js';
import {shiftMs} from '../../site/city2d-jobs.js';
import {homeLeaseTiming,homeLeaseTimingText} from '../../site/city2d-world-calendar.js';

const scope='a'.repeat(64),otherScope='b'.repeat(64),cid='isolated-residential-role';
const wrap=(state,identity=cid,generation=1,authScope=scope)=>({...state,preview:false,
 visualReturnScope:authScope,me:{...state.me,cid:identity,generation}});
const offer=(snapshot,op='rent',unit=snapshot.homeMarket.quotes[0]?.[0])=>{
 if(op==='sell'){const {unit,price,serial}=snapshot.homeMarket.sale;return {op,unit,price,serial,revision:snapshot.homeMarket.revision}}
 const row=snapshot.homeMarket.quotes.find(x=>x[0]===unit);
 return {op,unit,price:row[op==='rent'?1:2],revision:snapshot.homeMarket.revision};
};
async function fixture(t){
 const env=sandbox();t.after(()=>env.db.close());env.SOCIETY_HOME_MARKET='isolated';
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:0,rate:50,paused:false});
 const {id}=await guest(env.db,10000);
 return {env,id,read:async()=>wrap(await processWorld(env,id)),
  send:async(cmd,request)=>wrap(await processWorld(env,id,{...cmd,request})),
  deposit:()=>env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(id).deposit,
  receipts:()=>env.db.prepare("SELECT delta FROM society_receipts WHERE actor=? AND json_extract(command,'$.type')='homeMarket' ORDER BY rowid").all(id).map(x=>x.delta)}
}
function controller(latest,{send,refresh,current:additional=()=>true,feedback=()=>{}}){
 let busy=false,authorized=true,city=0,active=latest,changed=0;
 const ticket=()=>({snapshot:active,signature:homeMarketViewSignature(active,city),scope:active.visualReturnScope,cid:active.me.cid,
  generation:active.me.generation,city});
 const current=t=>authorized&&t.snapshot===active&&t.cid===active.me.cid&&t.generation===active.me.generation&&
  t.scope===active.visualReturnScope&&t.signature===homeMarketViewSignature(active,city)&&t.city===city&&additional(t);
 const gate=createCityShopCheckout({current,isBusy:()=>busy,validate:currentHomeMarketTransaction,label:'住房交易',
  commandFor:(t,args)=>({type:'homeMarket',...args,scope:t.scope}),send,refresh,
  confirmed:(t,result)=>result===active&&result?.me.cid===t.cid&&result.me.generation===t.generation&&result.visualReturnScope===t.scope,
  changed:()=>changed++,feedback});
 return {gate,ticket,update:x=>{active=x},authorize:b=>authorized=b,busy:b=>busy=b,changeCity:x=>city=x,get changed(){return changed}};
}
test('original SQLite rent debit/lease/revision/receipt once, including rapidly repeated confirmation and lost committed reply',async t=>{
 const f=await fixture(t),before=await f.read(),args=offer(before);
 let release,h,dispatch=0,reads=0,failRead=true;
 h=controller(before,{send:command=>{dispatch++;return new Promise((resolve,reject)=>{release=async()=>{
  h.update(await f.send(command,'isolated-home-rent-001'));reject(Error('lost original reply after commit'))}})},
  refresh:async()=>{reads++;if(failRead)throw Error('temporary GET failure');const q=await f.read();h.update(q);return q}});
 const original=h.ticket(),first=h.gate.purchase(original,args);
 assert.equal(h.gate.phase(original),'busy');assert.equal(await h.gate.purchase(original,args),false);assert.equal(dispatch,1);
 await release();await first;
 const after=h.ticket();
 assert.equal(after.snapshot.me.lease.unit,args.unit);assert.equal(after.snapshot.homeMarket.revision,1);
 assert.equal(f.deposit(),10000-args.price);assert.deepEqual(f.receipts(),[-args.price]);
 assert.equal(h.gate.phase(after),'verify');assert.equal(await h.gate.purchase(after,args),false);
 await h.gate.verify(after);assert.equal(h.gate.phase(h.ticket()),'verify');assert.equal(reads,1);
 // Another generation, with a real separate identity ticket, cannot clear the old scope's wait.
 h.update(wrap(after.snapshot,'isolated-other-role',2,otherScope));assert.equal(h.gate.phase(h.ticket()),'ready');
 h.update(after.snapshot);assert.equal(h.gate.phase(h.ticket()),'verify');
 failRead=false;await h.gate.verify(h.ticket());assert.equal(reads,2);assert.equal(dispatch,1);
 assert.equal(h.gate.phase(h.ticket()),'ready');assert.deepEqual(f.receipts(),[-args.price]);
 assert.equal(await h.gate.purchase(h.ticket(),args),false,'the original current lease prevents a new rent command');
});
test('actual original purchase and buyback still follow their own price/serial/rights; wrong revision/role/busy quote sends nothing',async t=>{
 const f=await fixture(t),before=await f.read();
 let h,sends=0;h=controller(before,{send:async command=>{const q=await f.send(command,'isolated-home-purchase-'+(++sends));h.update(q);return q},refresh:()=>f.read()});
 const args=offer(before,'buy'),old=h.ticket();
 h.busy(true);assert.equal(await h.gate.purchase(old,args),false);h.busy(false);
 h.authorize(false);assert.equal(await h.gate.purchase(old,args),false);h.authorize(true);
 h.changeCity(1);assert.equal(await h.gate.purchase(old,args),false);h.changeCity(0);
 assert.equal(await h.gate.purchase(old,{...args,price:0}),false);
 assert.equal(await h.gate.purchase(old,{...args,revision:1}),false);
 assert.equal(sends,0);assert.equal(f.deposit(),10000);
 await h.gate.purchase(old,args);
 assert.equal(f.deposit(),10000-args.price);assert.equal(h.ticket().snapshot.me.homeTitle.unit,args.unit);
 const sale=offer(h.ticket().snapshot,'sell');assert.equal(sale.price,Math.floor(args.price*.9));
 assert.equal(await h.gate.purchase(h.ticket(),{...sale,serial:99}),false);
 assert.equal(await h.gate.purchase(old,args),false);
 await h.gate.purchase(h.ticket(),sale);
 assert.equal(f.deposit(),10000-args.price+sale.price);assert.deepEqual(f.receipts(),[-args.price,sale.price]);assert.equal(sends,2);
 assert.equal(h.ticket().snapshot.me.homeTitle,undefined);
});
test('read-only signature includes physical original role/lease and quote, but unchanged same-role GET can reuse selection',async t=>{
 const f=await fixture(t),before=await f.read(),sig=homeMarketViewSignature(before,0),args=offer(before);
 assert.equal(homeMarketViewSignature(structuredClone(before),0),sig);
 assert.notEqual(homeMarketViewSignature(wrap(before,cid,2),0),sig);
 const changed=structuredClone(before);changed.homeMarket.quotes[0][1]+=1;
 assert.notEqual(homeMarketViewSignature(changed,0),sig);assert.equal(currentHomeMarketTransaction(changed,0,args),false);
 assert.equal(currentHomeMarketTransaction({...before,paused:true},0,args),false);
 assert.equal(currentHomeMarketTransaction({...before,account:{deposit:0}},0,args),false);
 assert.equal(currentHomeMarketTransaction({...before,account:{deposit:10000,frozen:true}},0,args),false);
 assert.deepEqual(f.receipts(),[]);
});

// Execute the actual original residential UI block, including cached quote,
// callback and button wiring. Synthetic DOM only; genuine original market/SQL.
const ui=readFileSync(process.env.XILE_HOME_CHECKOUT_UI||new URL('../../site/city2d-society.js',import.meta.url),'utf8');
const a=ui.indexOf(ui.includes('   const homeReturnButton=')?'   const homeReturnButton=':'   const homeTiming=world63OwnerPlay?homeLeaseTiming(data):null;');
const b=ui.indexOf('   const careStatus=',a);
assert.ok(a>0&&b>a);
const quoteBlock=ui.slice(a,b);
const gateStart=ui.indexOf(' const homeMarketViewCurrent=');
const gateEnd=ui.indexOf(ui.includes(' const companyViewCurrent=')?' const companyViewCurrent=':" dialog.addEventListener('close',()=>overviewGrace.clear());",gateStart);
const gateBlock=gateStart>=0&&gateEnd>gateStart?ui.slice(gateStart,gateEnd):'';
const lifecycle=ui.split('\n').filter(q=>q.startsWith(' const armSceneWake=')||q.startsWith(' const resumeScene=')).join('\n');
assert.ok(lifecycle.includes('const armSceneWake=')&&lifecycle.includes('const resumeScene='));
assert.match(ui,/window.addEventListener\('pagehide',armSceneWake\)/);assert.match(ui,/window.addEventListener\('pageshow',event=>\{if\(event.persisted\)resumeScene\(\)\}\)/);
function dom(parent,tag,text=''){
 const node={tag,text,value:'',disabled:false,children:[],parent,
  get isConnected(){return this===bodyRoot||!!this.parent?.isConnected},
  append(...items){for(const x of items){if(x.parent)x.parent.children=x.parent.children.filter(q=>q!==x);x.parent=this;this.children.push(x)}},
  replaceChildren(){this.children.forEach(x=>x.parent=null);this.children=[]},
  contains(n){return n===this||this.children.some(x=>x.contains(n))},setAttribute(){},scrollIntoView(){}};
 if(parent)parent.append(node);return node;
}
let bodyRoot;
function actualPanel(initial,{send,read=()=>initial}){
 bodyRoot=dom(null,'body');
 const env={body:bodyRoot,initial,scope:initial.visualReturnScope,cityNames,wards,apartment,homeLeaseTiming,homeLeaseTimingText,
  homeMarketViewSignature,createCityShopCheckout,currentHomeMarketTransaction,currentHomeReturnIntent,homeSaleAvailability,homeSaleAvailabilityText,send,read};
 const script=Function('env',`
 const {body,initial,scope,cityNames,wards,apartment,homeLeaseTiming,homeLeaseTimingText,
  homeMarketViewSignature,createCityShopCheckout,currentHomeMarketTransaction,currentHomeReturnIntent,homeSaleAvailability,homeSaleAvailabilityText,send,read}=env;
 const world63OwnerPlay=true,document={hidden:false},dialog={open:true,close(){this.open=false}},notice={};
 let visualReturnScope=scope,data=initial,city=0,tab=5,busy=false,currentListing=null,mapScopeReadState='confirmed',sceneWakeEpoch=1,trafficFocusEpoch=1;
 const routes=[];
 const commandQueue=[],visualReturnPending=false;
 let sceneWakePending=false,sceneAsleep=false,enterpriseClockAccepted=true,activeOverviewRead=null;
 const readSceneOnWake=()=>{};
 `+lifecycle+`
 const el=(p,tag,text='')=>env.dom(p,tag,text),card=(title,detail)=>{const n=el(body,'article',title);el(n,'p',detail);return n},
 button=(p,label,fn,disabled=false)=>{const n=el(p,'button',label);n.onclick=fn;n.disabled=disabled;return n},
 action=(p,label)=>button(p,label,()=>{}),roomInfo=()=>'',travel=(...args)=>routes.push(args);
 const volunteerScope=()=>({scope:visualReturnScope,cid:data.me.cid,generation:data.me.generation,scene:sceneWakeEpoch,traffic:trafficFocusEpoch});
 const roleGeneration=q=>q?.me?.generation;
 const cityShopRoleCurrent=t=>mapScopeReadState==='confirmed'&&t.scope===visualReturnScope&&data.visualReturnScope===t.scope&&
  t.cid===data.me.cid&&t.generation===data.me.generation&&t.scene===sceneWakeEpoch&&t.traffic===trafficFocusEpoch&&dialog.open&&!document.hidden;
 const sync=async command=>{const q=await(command?send(command):read());if(q&&!q.error)data=q;return q};
 `+gateBlock+`
 function render(){body.replaceChildren();const me=data.me,work=me.work,row=card('market','');`+quoteBlock+`}
 return {render,update:q=>data=q,busy:b=>busy=b,readState:s=>mapScopeReadState=s,tab:n=>tab=n,
  scope:s=>visualReturnScope=s,pagehide:()=>armSceneWake(),pageshow:q=>{resumeScene();sceneWakePending=false;data=q;},notice,body,routes};
 `);
 return script({...env,dom});
}
function find(node,predicate){if(predicate(node))return node;for(const n of node.children){const q=find(n,predicate);if(q)return q}return null}
const button=(p,label)=>find(p.body,n=>n.tag==='button'&&n.text.startsWith(label));
function chooseFirst(p){
 const list=find(p.body,n=>n.tag==='select'&&n.children.some(q=>/七天/.test(q.text)));
 // Actual select defaults to first option in the browser; the fake DOM
 // selects it explicitly and runs the same list onchange callback.
 list.value=list.children[0].value;list.onchange();
 button(p,'租七天').onclick();
 return button(p,'确认租住七天');
}
test('actual housing card callback refuses currently busy/transient/stale role even when a stale connected confirmation remains',async t=>{
 const f=await fixture(t),initial=await f.read(),sends=[];
 // Use the actual original market quote and card controls throughout. The
 // "busy" condition is an unrelated in-progress shared operation, not a
 // second pointer event on a disabled button.
 const p=actualPanel(initial,{send:async command=>{sends.push(command);return initial}});p.render();
 let confirm=chooseFirst(p);assert.ok(confirm);
 p.busy(true);confirm.onclick();
 await Promise.resolve();await Promise.resolve();assert.equal(sends.length,0);
 p.busy(false);p.render();confirm=chooseFirst(p);p.readState('transient');confirm.onclick();
 await Promise.resolve();assert.equal(sends.length,0);
 p.readState('confirmed');p.render();confirm=chooseFirst(p);p.update(wrap(initial,cid,2));
 confirm.onclick();await Promise.resolve();assert.equal(sends.length,0);assert.deepEqual(f.receipts(),[]);
});
test('actual rented-housing confirmation and lost-reply UI provides one explicit read-only verification after the original lease payment',async t=>{
 const f=await fixture(t),initial=await f.read();let sends=0,reads=0;
 const p=actualPanel(initial,{send:async command=>{sends++;await f.send(command,'isolated-home-ui-001');throw Error('response lost after commit')},
  read:async()=>{reads++;return f.read()}});p.render();
 const confirm=chooseFirst(p);assert.ok(confirm);confirm.onclick();
 for(let i=0;i<30&&!button(p,'只读刷新住房账目');i++)await new Promise(r=>setTimeout(r,10));
 const verify=button(p,'只读刷新住房账目');assert.ok(verify,'uncertain original payment prompts a separate GET');
 assert.equal(sends,1);assert.equal(reads,0);assert.equal(f.receipts().length,1);
 verify.onclick();for(let i=0;i<30&&button(p,'只读刷新住房账目');i++)await new Promise(r=>setTimeout(r,10));
 assert.equal(button(p,'只读刷新住房账目'),null);assert.equal(reads,1);assert.equal(sends,1);
 const saved=await f.read();assert.equal(saved.homeMarket.revision,1);assert.equal(saved.me.lease.unit,initial.homeMarket.quotes[0][0]);assert.equal(f.receipts().length,1);
});

// The original official endpoint supplies the genuine clock, role and read
// scope. The authorized fixture uses an isolated DB and fixed clock only.
async function officialResidenceFixture(t,key){
 const env=sandbox();t.after(()=>env.db.close());const user=await guest(env.db,10000),now=0;
 const clock={worldMs:now,motionMs:0,rate:1.5,paused:false,revision:3,protocol:'world63-dual-phase-v1'};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const state=create(now);state.people[user.id]={...newBlankPlayer(),cid:'fixture-residence-'+key,generation:1};
 env.db.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").run(now);
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
 const app=world63OwnerEntry({}),host='https://isolated-residence.invalid',path='/api/world/world63/society';
 async function request(command){
  const response=await app.fetch(new Request(host+path,{method:command?'POST':'GET',headers:{Cookie:'__Host-xile_session='+user.token,Origin:host,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json'},...(command?{body:JSON.stringify(command)}:{})}),env);
  const q=await response.json();assert.equal(response.status,200,q.error);return q;
 }
 return {read:()=>request(),send:(command,requestId)=>request({...command,request:requestId}),receipts:()=>env.db.prepare("SELECT delta FROM society_receipts WHERE actor=? AND json_extract(command,'$.type')='homeMarket' ORDER BY rowid").all(user.id).map(x=>x.delta)};
}
test('original rented home current menu returns the same authorized room intent after a harmless refresh, without moving or another payment',async t=>{
 const f=await officialResidenceFixture(t,'A'),before=await f.read(),args=offer(before,'rent',0);await f.send({type:'homeMarket',...args,scope:before.visualReturnScope},'isolated-menu-return-rent-A');const rented=await f.read();
 assert.equal(rented.me.lease.unit,0);const expected=currentHomeReturnIntent(rented,0);assert.ok(expected);assert.equal(expected.door,apartment(0).id);
 let commands=0;const p=actualPanel(rented,{send:()=>{commands++;throw Error('navigation must not write')}});
 p.render();const go=button(p,'回公寓');assert.ok(go&&!go.disabled);p.update(await f.read());go.onclick();
 assert.deepEqual(p.routes,[[expected,false,'official-residence']]);assert.equal(commands,0);assert.deepEqual(f.receipts(),[-args.price]);
});
test('old connected A housing control cannot navigate as B or after expiry/change; valid independently purchased owner has same authorized menu fallback',async t=>{
 const f=await officialResidenceFixture(t,'A'),initial=await f.read(),first=offer(initial,'rent',0);await f.send({type:'homeMarket',...first,scope:initial.visualReturnScope},'isolated-rent-A');const rented=await f.read();
 const p=actualPanel(rented,{send:()=>{throw Error('no write')}});p.render();const old=button(p,'回公寓');assert.ok(old&&!old.disabled);
 // Account B is an independently isolated original owner, not copied A right.
 const b=await officialResidenceFixture(t,'B'),q=await b.read(),buy=offer(q,'buy',1);await b.send({type:'homeMarket',...buy,scope:q.visualReturnScope},'isolated-buy-B');const owned=await b.read();
 p.update(owned);p.scope(owned.visualReturnScope);old.onclick();assert.deepEqual(p.routes,[]);
 assert.equal(currentHomeReturnIntent(owned,0),null);assert.ok(currentHomeReturnIntent(owned,1));
 p.update({...owned,homeMarket:null});p.render();const go=button(p,'回公寓');assert.ok(go&&!go.disabled);go.onclick();assert.deepEqual(p.routes,[[currentHomeReturnIntent(owned,1),false,'official-residence']]);
 assert.equal(currentHomeReturnIntent({...owned,me:{...owned.me,homeRevision:owned.me.homeRevision+1}},1),null);
 const expired={...rented,trafficClock:{...rented.trafficClock,worldMs:rented.me.lease.until*shiftMs}};
 assert.equal(homeLeaseTiming(expired)?.active,false);assert.equal(currentHomeReturnIntent(expired,0),null);
 const expiredPanel=actualPanel(expired,{send:()=>{throw Error('no write')}});expiredPanel.render();assert.equal(button(expiredPanel,'回公寓'),null);assert.deepEqual(expiredPanel.routes,[]);
});

// Genuine original home holder. The provider's own firm state is varied
// only in the isolated checkpoint; actual quote, owner action and ledger
// continue to run the unmodified original transaction and SQLite guard.
test('real original cross-city buyback rejects known closed, sealed and cash-poor provider; UI preserves home and legitimate sale',async t=>{
 const f=await fixture(t),before=await f.read();
 const [unit]=before.homeMarket.quotes.find(q=>wards[q[0]].city===1),buy=offer(before,'buy',unit),provider=wards[unit].city*12+9;
 await f.send({type:'homeMarket',...buy},'isolated-sale-readiness-buy');
 const owned=await f.read(),sell=offer(owned,'sell'),balance=f.deposit(),good=structuredClone(owned.firms[provider]);
 assert.equal(owned.me.homeTitle.unit,unit);assert.equal(homeSaleAvailability(owned,unit,sell.price),'ready');
 assert.equal(currentHomeMarketTransaction(owned,0,sell),true,'selected city is not the provider city');
 const setProvider=async fields=>{
  const {version,state,previous}=await readState(f.env.XILE_DB);Object.assign(state.firms[provider],fields);
  await f.env.XILE_DB.batch(writeState(f.env.XILE_DB,state,version,previous));return f.read();
 };
 for(const [fields,status,error] of [
  [{open:false,sealed:0,cash:good.cash},'closed',/营造社暂停办理/],
  [{open:true,sealed:1,cash:good.cash},'closed',/营造社暂停办理/],
  [{open:true,sealed:0,cash:sell.price-1},'funds',/营造社暂无足够回购资金/]]){
  const invalid=await setProvider(fields);
  assert.equal(invalid.homeMarket.sale.unit,unit);assert.equal(invalid.homeMarket.sale.price,sell.price);
  assert.equal(invalid.firms[9].open,true);assert.equal(homeSaleAvailability(invalid,unit,sell.price),status);
  assert.equal(currentHomeMarketTransaction(invalid,0,sell),false);
  assert.notEqual(homeMarketViewSignature(invalid,0),homeMarketViewSignature(owned,0));
  await assert.rejects(f.send({type:'homeMarket',...sell},'isolated-denied-'+JSON.stringify(fields)),error);
  assert.equal(f.deposit(),balance);assert.deepEqual(f.receipts(),[-buy.price]);
  const p=actualPanel(invalid,{send:()=>{throw Error('Disabled sale must not write')}});p.render();
  assert.ok(button(p,'售回 ').disabled);assert.ok(button(p,'回公寓')&&!button(p,'回公寓').disabled);
  assert.ok(find(p.body,n=>n.text===homeSaleAvailabilityText(status)));
 }
 const valid=await setProvider({open:true,sealed:0,cash:good.cash});
 const p=actualPanel(valid,{send:async command=>f.send(command,'isolated-sale-readiness-valid'),read:()=>f.read()});p.render();
 button(p,'售回 ').onclick();assert.ok(!button(p,'确认售回').disabled);button(p,'确认售回').onclick();
 for(let i=0;i<20&&f.receipts().length!==2;i++)await new Promise(r=>setTimeout(r,10));
 assert.deepEqual(f.receipts(),[-buy.price,sell.price]);assert.equal(f.deposit(),balance+sell.price);assert.equal((await f.read()).me.homeTitle,undefined);
});
test('owner buyback advisory does not invent missing public provider fields or use the selected city; loses cached confirmation when known availability changes',async t=>{
 const f=await fixture(t),before=await f.read(),buy=offer(before,'buy');await f.send({type:'homeMarket',...buy},'isolated-sale-advisory-buy');
 const owned=await f.read(),sell=offer(owned,'sell'),i=wards[sell.unit].city*12+9,unknown=structuredClone(owned);delete unknown.firms[i].cash;
 assert.equal(homeSaleAvailability(unknown,sell.unit,sell.price),null);assert.equal(currentHomeMarketTransaction(unknown,1,sell),true);
 assert.match(homeSaleAvailabilityText(null),/待核实/);
 const p=actualPanel(owned,{send:()=>{throw Error('Stale confirmation must not write')}});p.render();button(p,'售回 ').onclick();const stale=button(p,'确认售回');assert.ok(!stale.disabled);
 const invalid=structuredClone(owned);invalid.firms[i].cash=sell.price-1;p.update(invalid);p.render();assert.ok(button(p,'售回 ').disabled);
 assert.equal(button(p,'确认售回'),null);stale.onclick();await Promise.resolve();assert.deepEqual(f.receipts(),[-buy.price]);
});

test('same-role confirmed housing quote after original pagehide/persisted pageshow builds a fresh current callback and supports the original explicit rent',async t=>{
 const f=await officialResidenceFixture(t,'cached-page-lifecycle'),before=await f.read(),initial=offer(before,'rent');
 let sends=0;
 const p=actualPanel(before,{send:async command=>{sends++;return f.send(command,'isolated-fresh-listing-after-pagehide')}});
 p.render();const old=chooseFirst(p);assert.ok(old&&!old.disabled);assert.deepEqual(f.receipts(),[]);
 // The actual installed pagehide owner advances the scene epoch. In this
 // lifecycle ordering there is no intervening visibilitychange/old-card clear.
 // Its actual pageshow owner resumes the scene and ordinary GET confirms the
 // very same authenticated role's unchanged quote and existing housing rights.
 p.pagehide();const refreshed=await f.read();assert.equal(homeMarketViewSignature(refreshed,0),homeMarketViewSignature(before,0));
 p.pageshow(refreshed);p.render();
 assert.equal(old.isConnected,false,'an old payment confirmation must not be carried into a resumed scene');
 old.onclick();assert.equal(sends,0);
 const current=chooseFirst(p);
 assert.ok(current&&!current.disabled,'same-role confirmed quote must allow a new explicit confirmation after page lifecycle');
 current.onclick();
 for(let i=0;i<30&&f.receipts().length===0;i++)await new Promise(r=>setTimeout(r,10));
 assert.equal(sends,1);assert.deepEqual(f.receipts(),[-initial.price]);assert.equal((await f.read()).me.lease.unit,initial.unit);
 old.onclick();await Promise.resolve();assert.equal(sends,1);
});

test('ordinary confirmed same-role harmless GET keeps the existing manual housing choice in its original view epoch, without auto-payment',async t=>{
 const f=await officialResidenceFixture(t,'unchanged-listing'),before=await f.read();let sends=0;
 const p=actualPanel(before,{send:async()=>{sends++;throw Error('no write')}});p.render();const confirm=chooseFirst(p);assert.ok(confirm);
 const same=await f.read();assert.equal(homeMarketViewSignature(same,0),homeMarketViewSignature(before,0));p.update(same);p.render();
 assert.equal(button(p,'确认租住七天'),confirm);assert.ok(confirm.isConnected&&!confirm.disabled);assert.equal(sends,0);assert.deepEqual(f.receipts(),[]);
});
