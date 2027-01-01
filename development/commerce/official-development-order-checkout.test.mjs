import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from '../society/preview.mjs';
import {world63OwnerEntry} from '../society/world63-owner-entry.mjs';
import {create} from '../society/model.mjs';
import {newBlankPlayer} from '../society/player-shape.mjs';
import {shiftMs} from '../../site/city2d-jobs.js';
import {districtSites,byDoor,builds,developmentEntrance} from '../../site/city2d-development.js';
import {createCityShopCheckout} from '../../site/city2d-society.js';
import {createLicensedShopViewGuard,currentOriginalDevelopmentOrder} from '../../site/city2d-enterprise.js';
import {simulate,region,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {cityNames} from '../../site/city2d-cities.js';

const api='/api/world/world63/society',host='https://isolated-development-order.invalid';
const identity={A:{scope:'a'.repeat(64),cid:'isolated-development-A',generation:1},
 B:{scope:'b'.repeat(64),cid:'isolated-development-B',generation:1}};
const wrap=(q,key)=>({...q,preview:false,visualReturnScope:identity[key].scope,me:{...q.me,cid:identity[key].cid,generation:identity[key].generation}});
async function fixture(t,{derelict=false,balance=1000}={}){
 const env=sandbox();t.after(()=>env.db.close());
 const users={A:await guest(env.db,balance),B:await guest(env.db,1000)};
 const now=shiftMs*1000,clock={worldMs:now,motionMs:Math.floor(now/50),rate:1.5,paused:false,revision:3,protocol:'world63-dual-phase-v1'};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const s=create(now);for(const [key,user] of Object.entries(users))s.people[user.id]={...newBlankPlayer(),cid:identity[key].cid,generation:1};
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(s));
 const site=districtSites.find(q=>q.city===0&&q.slot===(derelict?3:2)),board=developmentEntrance(site.id);
 const world=region(simulate(0));expand(world,0,()=>{});
 const nativePoint=()=>world.at(site.i*width,originY(site.j)).stops[site.id];
 assert.deepEqual(nativePoint().slice(0,2),[board.x,board.y],'original generated exact board matches original server entrance');
 const app=world63OwnerEntry({});let serial=0;
 const req=(key,path,body)=>app.fetch(new Request(host+path,{method:body?'POST':'GET',
  headers:{Cookie:'__Host-xile_session='+users[key].token,Origin:host,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json'},
  ...(body?{body:JSON.stringify(body)}:{})}),env);
 const send=async(key,cmd)=>{const r=await req(key,api,{...cmd,request:'isolated-build-order-'+(++serial)});const q=await r.json();
  if(!r.ok)throw Error(q.error??'original rejected');return wrap(q,key)};
 const read=async key=>wrap(await(await req(key,api)).json(),key);
 const presence=async(key,p=board)=>{const q=await req(key,api+'/presence',{...p,vehicle:false});return q.status===200};
 const initial=await read('A'),other=await read('B');
 assert.equal(initial.development,undefined,'genuine original fresh world has optional development collection absent');
 assert.equal(await presence('A'),true);assert.equal(await presence('B'),true);
 const bank=key=>env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(users[key].id).deposit;
 const receipts=key=>env.db.prepare("SELECT delta,json_extract(command,'$.kind') kind FROM society_receipts WHERE actor=? AND json_extract(command,'$.type')='develop' ORDER BY rowid").all(users[key].id).map(q=>[q.kind,q.delta]);
 return {site,board,world,initial,other,send,read,presence,bank,receipts};
}
const file=readFileSync(process.env.XILE_DEVELOPMENT_UI||new URL('../../site/city2d.js',import.meta.url),'utf8');
const start=file.indexOf('let officialDevelopmentCheckout,developmentOrderCleanup;'),stop=file.indexOf('\nimport {titleLabel,rescueMotionPlan}',start);
let ui;
if(start>=0&&stop>start)ui=file.slice(start,stop);
else{
 const a=file.indexOf('  if(lot?.site&&byDoor.has(k)){'),b=file.indexOf('  if(lot?.rebuilt&&lot.site)',a);assert.ok(a>0&&b>a);
 ui='function openOfficialDevelopmentNotice(k,lot){'+file.slice(a,b)+'}';
}
const societySrc=readFileSync(new URL('../../site/city2d-society.js',import.meta.url),'utf8');
const ss=societySrc.indexOf(' const developmentOrderReady='),se=societySrc.indexOf(' return {developmentOrderReady,tryDevelopmentOrder,',ss);
assert.ok(ss>0&&se>ss);const adapter=societySrc.slice(ss,se);
function panel(f,{send,read,refresh,footing=()=>true}={}){
 const harness=Function('env',`
 const {f,send,read,refresh,footing,identity,byDoor,builds,developmentEntrance,cityNames,
   createCityShopCheckout,createLicensedShopViewGuard,currentOriginalDevelopmentOrder}=env;
 const world=f.world,world63OwnerPlay=true,world63ReadOnly=false;
 const document=Object.assign(new EventTarget(),{hidden:false}),window=new EventTarget(),modal=Object.assign(new EventTarget(),{open:false,
  showModal(){this.open=true},close(){this.open=false;this.dispatchEvent(new Event('close'))}});
 let currentKey='A',data=f.initial,visualReturnScope=data.visualReturnScope,x=f.board.x,y=f.board.y,
  nearId=f.site.id,busy=false,mapScopeReadState='confirmed',sessionRejected=false,visualReturnPending=false,
  sceneWakePending=false,sceneAsleep=false;
 const commandQueue=[];
 const roleGeneration=q=>q?.me?.generation??q?.life?.generation;
 const sync=async cmd=>{const r=await(cmd?send(currentKey,cmd):read(currentKey));if(r&&!r.error)data=r;return r};
 `+adapter+`
 const society={visualReturnScope:()=>visualReturnScope,tradeSnapshot:()=>data,sessionRejected:()=>sessionRejected,
  mapScopeReadState:()=>mapScopeReadState,developmentOrderReady,tryDevelopmentOrder,
  compete:sync,sceneTime:()=>data.now};
 const fields={title:{textContent:''},body:{textContent:'',append(t){this.textContent+=t}},rides:{
  children:[],replaceChildren(){this.children=[]},append(q){this.children.push(q)},contains(q){return this.children.includes(q)}},
  visit:{hidden:false,removeAttribute(){}}},$=id=>fields[id],calls=[];
 const near=()=>nearId,canPlanAtFeet=()=>true,tell=s=>calls.push(s),online={refresh:()=>refresh(currentKey),confirmedFooting:footing};
 const button=(label,click)=>({label,click,disabled:false});
 const development=data.development??{};
 `+ui+`
 return {show:()=>{openOfficialDevelopmentNotice(f.site.id,world.venues.get(f.site.id));return modal.open},
  modal,fields,calls,update:q=>{data=q},role:(key,q)=>{currentKey=key;data=q;visualReturnScope=q.visualReturnScope;window.dispatchEvent(new Event('xile-npc-communication-scope'))},
  busy:v=>busy=v,queue:v=>{commandQueue.length=0;if(v)commandQueue.push({})},foot:(u,v)=>{x=u;y=v},readState:s=>mapScopeReadState=s,
  choose:label=>fields.rides.children.find(q=>q.label.startsWith(label)),newest:()=>data,tryDevelopmentOrder};
 `);
 return harness({f,send:send??f.send,read:read??f.read,refresh:refresh??f.presence,footing,identity,byDoor,builds,developmentEntrance,cityNames,
  createCityShopCheckout,createLicensedShopViewGuard,currentOriginalDevelopmentOrder});
}
const quote=(f)=>({type:'develop',id:f.site.id,kind:1});
test('actual original development menu cannot use an earlier role button for another account at the same valid original board',async t=>{
 const f=await fixture(t),requests=[];
 const p=panel(f,{send:async(key,cmd)=>{requests.push(key);return f.send(key,cmd)}});
 assert.equal(p.show(),true);const old=p.choose('建生鲜小店');assert.ok(old);
 p.role('B',f.other);await old.click();
 assert.equal(requests.length,0);assert.deepEqual(f.receipts('A'),[]);assert.deepEqual(f.receipts('B'),[]);
 assert.equal(f.bank('A'),1000);assert.equal(f.bank('B'),1000);
 assert.match(p.fields.body.textContent,/旧订单已隐藏/);
});
test('actual original narrow adapter never queues while busy, old scope/CID or unrelated command; real 86-unit check and owner remain',async t=>{
 const f=await fixture(t),requests=[];
 const p=panel(f,{send:async(key,cmd)=>{requests.push(cmd);return f.send(key,cmd)}});
 const ticket={...identity.A,snapshot:f.initial};
 p.busy(true);assert.match((await p.tryDevelopmentOrder(quote(f),ticket)).error,/未提交/);p.busy(false);
 p.queue(true);assert.match((await p.tryDevelopmentOrder(quote(f),ticket)).error,/未提交/);p.queue(false);
 assert.match((await p.tryDevelopmentOrder({type:'shop',id:f.site.id,kind:1},ticket)).error,/未提交/);
 assert.equal(requests.length,0);
 p.role('B',f.other);assert.match((await p.tryDevelopmentOrder(quote(f),ticket)).error,/未提交/);
 assert.equal(requests.length,0);assert.deepEqual(f.receipts('A'),[]);assert.deepEqual(f.receipts('B'),[]);
});
test('actual board footing failure and movement across original 86-unit limit are not uncertain paid requests',async t=>{
 const f=await fixture(t),requests=[];let release,footing=false;
 const p=panel(f,{send:async(key,cmd)=>{requests.push(cmd);return f.send(key,cmd)},refresh:()=>new Promise(resolve=>{release=async()=>resolve(await f.presence('A'))}),footing:()=>footing});
 p.show();let click=p.choose('建生鲜小店');assert.ok(click&&!click.disabled);
 const going=click.click();await release();await going;
 assert.equal(requests.length,0);assert.equal(p.choose('只读刷新施工'),undefined);
 footing=true;click=p.choose('建生鲜小店');const attempt=click.click();
 p.foot(f.board.x+86,f.board.y);await release();await attempt;
 assert.equal(requests.length,0);assert.equal(f.bank('A'),1000);assert.deepEqual(f.receipts('A'),[]);
});
test('original construction 240 once at the actual board, double/alternative clicks and lost response only explicit read, no ownership grant',async t=>{
 const f=await fixture(t),requests=[];let release,reads=0;
 const p=panel(f,{send:async(key,cmd)=>{requests.push(cmd);await f.send(key,cmd);throw Error('lost completed authentic construction reply')},
  read:async key=>{reads++;return f.read(key)},refresh:()=>new Promise(resolve=>{release=async()=>resolve(await f.presence('A'))})});
 p.show();assert.match(p.fields.body.textContent,/建设不等于租铺.*产权.*营业执照/);
 const first=p.choose('建生鲜小店'),other=p.choose('建街坊公寓');
 assert.match(first.label,/240 联邦币/);const inflight=first.click();await first.click();await other.click();
 assert.equal(requests.length,0);await release();await inflight;
 assert.deepEqual(requests,[quote(f)]);assert.equal(f.bank('A'),760);assert.deepEqual(f.receipts('A'),[[1,-240]]);
 assert.ok(p.choose('只读刷新施工'));assert.equal(p.choose('建生鲜小店'),undefined);await p.choose('只读刷新施工').click();
 assert.equal(reads,1);assert.match(p.fields.body.textContent,/工程正在施工/);
 assert.equal(p.newest().development[f.site.id].phase,'building');assert.equal(p.newest().enterprises?.[f.site.id],undefined);
 assert.equal(f.bank('B'),1000);assert.deepEqual(f.receipts('B'),[]);
});
test('real original demolition fee60 only on its original derelict site, no new owner',async t=>{
 const f=await fixture(t,{derelict:true}),p=panel(f);p.show();const demolish=p.choose('委托拆除');assert.ok(demolish&&!demolish.disabled);assert.match(demolish.label,/60 联邦币/);
 await demolish.click();assert.equal(f.bank('A'),940);assert.deepEqual(f.receipts('A'),[[-1,-60]]);
 const actual=await f.read('A');assert.equal(actual.development[f.site.id].phase,'clearing');assert.equal(actual.enterprises?.[f.site.id],undefined);
});
test('actual originally authorized concurrent builder changes phase before a stale purchase; original owner refuses without new debit',async t=>{
 const f=await fixture(t),requests=[];
 const p=panel(f,{send:async(key,cmd)=>{requests.push(cmd);return f.send(key,cmd)}});
 p.show();const old=p.choose('建生鲜小店');
 const original=await f.send('B',quote(f));assert.equal(original.development[f.site.id].phase,'building');
 await old.click();assert.equal(requests.length,1);assert.equal(f.bank('A'),1000);assert.equal(f.bank('B'),760);
 assert.deepEqual(f.receipts('A'),[]);assert.deepEqual(f.receipts('B'),[[1,-240]]);
 assert.ok(p.choose('只读刷新施工'));await p.choose('只读刷新施工').click();
 assert.match(p.fields.body.textContent,/工程正在施工/);assert.equal(p.choose('建生鲜小店'),undefined);
});

test('actual current isolated insufficient deposit disables original construction choices without presence or mutation',async t=>{
 const f=await fixture(t,{balance:100}),requests=[];let positions=0;
 const p=panel(f,{send:async(key,cmd)=>{requests.push(cmd);return f.send(key,cmd)},refresh:async key=>{positions++;return f.presence(key)}});
 p.show();const build=p.choose('建生鲜小店');assert.ok(build&&build.disabled);
 await build.click();assert.equal(positions,0);assert.equal(requests.length,0);assert.equal(f.bank('A'),100);
 assert.deepEqual(f.receipts('A'),[]);
});
