import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCityShopCheckout,currentStreetStallAction} from '../../site/city2d-society.js';
import {sandbox,guest} from '../society/preview.mjs';
import {world63OwnerEntry} from '../society/world63-owner-entry.mjs';
import {create} from '../society/model.mjs';
import {newBlankPlayer} from '../society/player-shape.mjs';
import {shiftMs} from '../../site/city2d-jobs.js';
import {streetStops} from '../../site/city2d-geometry.js';

const scope='a'.repeat(64),cid='isolated-stall-actor',host='https://fixture-stall-checkout.invalid',api='/api/world/world63/society';
const [x,y]=streetStops.home;
const wrap=(q,identity=cid,generation=1)=>({...q,preview:false,visualReturnScope:scope,me:{...q.me,cid:identity,generation}});
async function fixture(t){
 const env=sandbox();t.after(()=>env.db.close());const seller=await guest(env.db,1000),buyer=await guest(env.db,1000);
 const now=shiftMs*1000,clock={worldMs:now,motionMs:Math.floor(now/50),paused:false,rate:1.5,revision:3,protocol:'world63-dual-phase-v1'};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const state=create(now);for(const a of [seller,buyer])state.people[a.id]=newBlankPlayer();
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
 const app=world63OwnerEntry({});let serial=0;
 const req=(user,path,body)=>app.fetch(new Request(host+path,{method:body?'POST':'GET',
  headers:{Cookie:'__Host-xile_session='+user.token,Origin:host,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json'},
  ...(body?{body:JSON.stringify(body)}:{})}),env);
 const send=async(user,cmd)=>{const r=await req(user,api,{...cmd,request:'isolated-stall-candidate-'+(++serial)});const q=await r.json();
  if(!r.ok)throw Error(q.error??'original rejected');return wrap(q)};
 const read=async user=>wrap(await(await req(user,api)).json());
 const presence=async(user,point=[x,y])=>{const r=await req(user,api+'/presence',{room:'street',x:point[0],y:point[1],vehicle:false});return r.status===200};
 const init=await read(seller),price=init.firms[8].price;
 for(let i=0;i<3;i++)await send(seller,{type:'shop',firm:8,price});
 assert.equal(await presence(seller),true);assert.equal(await presence(buyer),true);
 const s=await send(seller,{type:'stall',op:'open',item:8,amount:2,price:125});
 const b=await read(buyer);
 assert.equal(s.me.stall.left,2);assert.equal(s.me.bag[8],1);
 return {seller,buyer,s,b,send,read,presence,price,number:s.me.stall.number,city:s.me.stall.city,
  bank:user=>env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(user.id).deposit,
  receipts:user=>env.db.prepare("SELECT delta,json_extract(command,'$.op') op FROM society_receipts WHERE actor=? AND json_extract(command,'$.type')='stall' ORDER BY rowid").all(user.id).map(q=>[q.op,q.delta])};
}
const src=readFileSync(process.env.XILE_STALL_CHECKOUT_UI||new URL('../../site/city2d-society.js',import.meta.url),'utf8');
const gateStart=src.indexOf(' const stallOtherModal='),gateEnd=src.indexOf(" dialog.addEventListener('close',()=>overviewGrace.clear());",gateStart);
const gateBlock=gateStart>=0?src.slice(gateStart,gateEnd):'';
const start=src.indexOf('   const marketScope=visualReturnScope,marketCity=city,marketActor=me.cid,marketGeneration=roleGeneration(data);');
const end=src.indexOf('   if(towns.length>3){',start);assert.ok(start>0&&end>start);
const marketBlock=src.slice(start,end);
function actualPanel(initial,selectedCity,{send,read,refresh,footing=()=>true}){
 const harness=Function('env',`
 const {initial,selectedCity,send,read,refresh,footing,scope,createCityShopCheckout,currentStreetStallAction}=env;
 const world63OwnerPlay=true,world63ReadOnly=false,document=Object.assign(new EventTarget(),{hidden:false,querySelectorAll:()=>[]}),
 window=new EventTarget(),dialog=Object.assign(new EventTarget(),{open:true}),notice={},body={contains:r=>r.isConnected};
 let data=initial,city=selectedCity,tab=5,busy=false,mapScopeReadState='confirmed',visualReturnScope=scope;
 const commandQueue=[],visualReturnPending=false,sceneWakePending=false,sceneAsleep=false;
 const roleGeneration=q=>q?.me?.generation;
 const volunteerScope=()=>({scope:visualReturnScope,cid:data.me.cid,generation:data.me.generation,scene:1,traffic:1});
 const cityShopRoleCurrent=t=>mapScopeReadState==='confirmed'&&t.scope===visualReturnScope&&data.visualReturnScope===t.scope&&
  t.cid===data.me.cid&&t.generation===data.me.generation&&dialog.open&&!document.hidden;
 const online={refresh,confirmedFooting:footing};
 const sync=async cmd=>{const q=await(cmd?send(cmd):read());if(q&&!q.error)data=q;return q};
 const el=(host,tag,text)=>host.children.push({tag,text}),button=(host,label,callback,disabled=false)=>{host.children.push({tag:'button',label,callback,disabled})};
 `+gateBlock+`
 let old=null,current=null;
 function render(){
  if(old)old.isConnected=false;const row=old={isConnected:true,children:[]};const me=data.me;
  `+marketBlock+`
  current=counter;
 }
 return {render,counter:()=>current,buttons:()=>old.children,update:q=>data=q,busy:b=>busy=b,readState:s=>mapScopeReadState=s,
  role:q=>{data=q;window.dispatchEvent(new Event('xile-npc-communication-scope'))},hide:v=>{document.hidden=v;document.dispatchEvent(new Event('visibilitychange'))},
  newest:()=>data,notice};
 `);
 return harness({initial,selectedCity,send,read,refresh,footing,scope,createCityShopCheckout,currentStreetStallAction});
}
const buy=(f)=>({number:f.number,price:125});
const verify=p=>p.buttons().find(q=>q.label==='只读刷新街摊账目');
test('actual legacy street stall callback cannot send after a role/visibility change during original async presence',async t=>{
 const f=await fixture(t),requests=[];let release,refreshes=0;
 const p=actualPanel(f.b,f.city,{send:async cmd=>{requests.push(cmd);return f.send(f.buyer,cmd)},read:()=>f.read(f.buyer),
  refresh:()=>{refreshes++;return new Promise(resolve=>{release=async()=>resolve(await f.presence(f.buyer))})}});
 p.render();const old=p.counter(),inflight=old('buy',buy(f));
 assert.equal(refreshes,1);p.role(wrap(f.b,'other-isolated-character',2));await release();await inflight;
 assert.equal(requests.length,0);assert.equal(f.bank(f.buyer),1000);assert.deepEqual(f.receipts(f.buyer),[]);
 p.role(f.b);p.render();const click=p.counter(),next=click('buy',buy(f));p.hide(true);p.hide(false);
 await release();await next;assert.equal(requests.length,0);assert.equal(f.bank(f.buyer),1000);
 assert.equal(verify(p),undefined,'no transaction was submitted, so no uncertain receipt');
});
test('actual original presence + stall purchase single flight; committed lost reply blocks further purchases until explicit GET',async t=>{
 const f=await fixture(t),requests=[];let reads=0,refreshes=0,release;
 const p=actualPanel(f.b,f.city,{send:async cmd=>{requests.push(cmd);await f.send(f.buyer,cmd);throw Error('reply lost')},
  read:async()=>{reads++;return f.read(f.buyer)},refresh:()=>{refreshes++;return new Promise(resolve=>{release=async()=>resolve(await f.presence(f.buyer))})}});
 p.render();const click=p.counter(),one=click('buy',buy(f));await click('buy',buy(f));
 assert.equal(refreshes,1);assert.equal(requests.length,0);await release();await one;
 assert.deepEqual(requests,[{type:'stall',op:'buy',...buy(f)}]);assert.equal(f.bank(f.buyer),875);
 assert.deepEqual(f.receipts(f.buyer),[['buy',-125]]);assert.ok(verify(p));assert.equal(reads,0);
 await p.counter()('buy',buy(f));assert.equal(requests.length,1);assert.equal(refreshes,1);
 await verify(p).callback();assert.equal(reads,1);assert.equal(verify(p),undefined);
 assert.equal(p.newest().me.bag[8],1);assert.equal(p.newest().stalls.find(q=>q.number===f.number).left,1);
 assert.equal((await f.read(f.seller)).me.stall.till,125);assert.equal(requests.length,1);
});
test('unconfirmed physical footing, unknown quote and busy shared request are preflight failures, not uncertain debits',async t=>{
 const f=await fixture(t),requests=[];let refreshes=0,foot=false;
 const p=actualPanel(f.b,f.city,{send:async cmd=>{requests.push(cmd);return f.send(f.buyer,cmd)},read:()=>f.read(f.buyer),
  refresh:async()=>{refreshes++;return f.presence(f.buyer)},footing:()=>foot});
 p.render();await p.counter()('buy',{...buy(f),price:0});assert.equal(refreshes,0);
 p.busy(true);await p.counter()('buy',buy(f));p.busy(false);assert.equal(refreshes,0);
 await p.counter()('buy',buy(f));assert.equal(refreshes,1);assert.equal(verify(p),undefined);assert.equal(requests.length,0);
 foot=true;await p.counter()('buy',buy(f));assert.equal(requests.length,1);assert.equal(f.bank(f.buyer),875);
});
test('original seller may restock, collect confirmed paid 125, close and legitimately open a new street stall; no duplicate original bank receipt',async t=>{
 const f=await fixture(t);assert.equal(await f.presence(f.buyer),true);
 await f.send(f.buyer,{type:'stall',op:'buy',...buy(f)});
 let s=await f.read(f.seller);assert.equal(s.me.stall.till,125);assert.equal(s.me.stall.left,1);
 let requests=[];const p=actualPanel(s,f.city,{send:async cmd=>{requests.push(cmd);return f.send(f.seller,cmd)},read:()=>f.read(f.seller),refresh:()=>f.presence(f.seller)});
 p.render();const refill=p.counter();await refill('restock',{number:f.number});assert.equal(p.newest().me.stall.left,2);assert.equal(p.newest().me.bag[8],0);
 const collect=p.counter();await collect('collect',{number:f.number});assert.equal(p.newest().me.stall.till,0);assert.equal(f.bank(f.seller),1000-3*f.price+125);
 await collect('collect',{number:f.number});assert.equal(requests.length,2);
 await p.counter()('close',{number:f.number});assert.equal(p.newest().me.stall,undefined);assert.equal(p.newest().me.bag[8],2);
 await p.counter()('open',{item:8,amount:1,price:90});assert.equal(p.newest().me.stall.left,1);assert.equal(p.newest().me.stall.price,90);
 assert.deepEqual(requests.map(q=>q.op),['restock','collect','close','open']);
 assert.deepEqual(f.receipts(f.seller),[['open',0],['restock',0],['collect',125],['close',0],['open',0]]);
});
