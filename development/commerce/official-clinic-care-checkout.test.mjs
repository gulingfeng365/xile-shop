import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCityShopCheckout,currentClinicCare} from '../../site/city2d-society.js';
import {address,shiftMs} from '../../site/city2d-jobs.js';
import {sandbox,guest} from '../society/preview.mjs';
import {world63OwnerEntry} from '../society/world63-owner-entry.mjs';
import {create} from '../society/model.mjs';
import {newBlankPlayer} from '../society/player-shape.mjs';
const api='/api/world/world63/society',host='https://isolated-existing-game-clinic.invalid',label='医院护理 12',habitLabel='医院护理 · 12 联邦币 · 各项瘾力 −45';
const ids={A:{scope:'a'.repeat(64),cid:'fixture-care-A',generation:1},B:{scope:'b'.repeat(64),cid:'fixture-care-B',generation:1}};
const who=cid=>Object.keys(ids).find(k=>ids[k].cid===cid);
const wrap=(q,key)=>({...q,preview:false,visualReturnScope:ids[key].scope,me:{...q.me,cid:ids[key].cid,generation:ids[key].generation}});
const point={room:address(0,4).id+':1',x:200,y:220,vehicle:false};
async function fixture(t){
 const env=sandbox();t.after(()=>env.db.close());const users={A:await guest(env.db,1000),B:await guest(env.db,1000)};
 const now=shiftMs*1000,clock=Object.freeze({worldMs:now,motionMs:Math.floor(now/50),paused:false,rate:1.5,revision:3,protocol:'world63-dual-phase-v1'});
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const state=create(now);
 // Fixed synthetic game state, no real medical advice or actual patient data.
 for(const [key,u] of Object.entries(users))state.people[u.id]={...newBlankPlayer(),cid:ids[key].cid,generation:1,health:20,energy:20,habits:{coffee:{level:70,rising:true,elapsed:0}}};
 const f=state.firms[4];f.stock=4;
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));const app=world63OwnerEntry({});let serial=0;
 const req=(key,path,body)=>app.fetch(new Request(host+path,{method:body?'POST':'GET',headers:{Cookie:'__Host-xile_session='+users[key].token,Origin:host,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})}),env);
 const send=async(key,args,request='isolated-game-care-'+(++serial))=>{const r=await req(key,api,{...args,request}),q=await r.json();if(!r.ok)throw Error(q.error??'original rejected');return wrap(q,key)};
 const read=async key=>{const r=await req(key,api);assert.equal(r.status,200);return wrap(await r.json(),key)};
 const presence=async(key,p=point)=>{const r=await req(key,api+'/presence',p);return r.status===200};
 const bank=key=>env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(users[key].id)?.deposit??null;
 const receipts=key=>env.db.prepare("SELECT delta,world_ms FROM society_receipts WHERE actor=? AND json_valid(command) AND json_extract(command,'$.type')='clinic' ORDER BY rowid").all(users[key].id).map(q=>[q.delta,q.world_ms]);
 return {env,clock,users,req,send,read,presence,bank,receipts};
}
const source=readFileSync(process.env.XILE_CLINIC_UI||new URL('../../site/city2d-society.js',import.meta.url),'utf8'),oldSource=process.env.XILE_CLINIC_OLD_UI?readFileSync(process.env.XILE_CLINIC_OLD_UI,'utf8'):null;
function panel(initial,{send,read,refresh,src=source,loss=false,footing=false,tab:openingTab=5}={}){
 const guarded=src.includes('const clinicCareViewCurrent='),ga=src.indexOf(' const clinicCareViewCurrent='),gb=src.indexOf(" dialog.addEventListener('close',()=>overviewGrace.clear());",ga);
 const ca=src.indexOf('  const formalClinicCare='),cb=src.indexOf('  if(tab===13||',ca);
 const readoutA=src.indexOf(' function clinicCareReadout('),readoutB=src.indexOf(' const careerShiftDisplay=',readoutA);
 const ra=src.indexOf('   const careStatus=world63OwnerPlay?clinicCareReadout'),rb=src.indexOf('   if(world63OwnerPlay){',ra);
 const ha=src.indexOf('     const careStatus=world63OwnerPlay?clinicCareReadout',rb),hb=src.indexOf('\n    }',ha);
 assert.ok(readoutA>0&&readoutB>readoutA&&ra>0&&rb>ra&&ha>rb&&hb>ha);if(guarded)assert.ok(ga>0&&gb>ga&&ca>0&&cb>ca);
 return Function('env',`
 const {initial,send,read,refresh,createCityShopCheckout,currentClinicCare}=env;
 const world63OwnerPlay=true,world63ReadOnly=false,document=Object.assign(new EventTarget(),{hidden:false,querySelectorAll:()=>[]}),window=new EventTarget(),dialog=Object.assign(new EventTarget(),{open:true}),notice={},body={isConnected:true,contains:n=>n.isConnected,children:[]};
 let data=initial,city=0,tab=env.openingTab,busy=false,visualReturnScope=data.visualReturnScope,mapScopeReadState='confirmed',currentLoss=env.loss,hasFooting=env.footing,controls=[],cards=[];
 const commandQueue=[],visualReturnPending=false,sceneWakePending=false,sceneAsleep=false,stallOtherModal=()=>false;
 const roleGeneration=q=>q?.me?.generation,volunteerScope=()=>({scope:visualReturnScope,cid:data.me.cid,generation:data.me.generation,scene:1,traffic:1});
 const cityShopRoleCurrent=t=>mapScopeReadState==='confirmed'&&t.scope===visualReturnScope&&data.visualReturnScope===t.scope&&t.cid===data.me.cid&&t.generation===roleGeneration(data)&&dialog.open&&!document.hidden;
 const calls=[],reads=[],positions=[];const online={confirmedFooting:()=>hasFooting,refresh:async()=>{positions.push('presence');hasFooting=await refresh(data.me.cid);return hasFooting}};
 const sync=async args=>{if(args){calls.push(args);const result=await send(data.me.cid,args);if(currentLoss){currentLoss=false;throw Error('lost original care response')}data=result;return result;}reads.push('GET');data=await read(data.me.cid);return data};
 const node=(tag,text)=>({tag,text,isConnected:true,children:[]});const el=(r,tag,text)=>{const item=node(tag,text);r.children.push(item);return item};
 const card=(name,detail)=>{const item=node('card',name);item.detail=detail;cards.push(item);return item};
 const button=(r,label,callback,disabled=false)=>{const item={label,callback,disabled,isConnected:true};r.children.push(item);controls.push(item);return item};
 const action=(r,label,type,args={},disabled=false)=>button(r,label,()=>sync({type,...args}),disabled||data.paused);
 ${src.slice(readoutA,readoutB)}
 ${guarded?src.slice(ga,gb):''}
 function render(){for(const n of [...cards,...controls])n.isConnected=false;cards=[];controls=[];body.children=[];const me=data.me;
 ${guarded?src.slice(ca,cb):''}
 if(tab===5){const row=card('hospital','');${src.slice(ra,rb)}}
 if(tab===3&&data.life?.meters?.length){const habit=card('habits','');${src.slice(ha,hb)}}
 }
 render();return {scope:q=>{data=q;visualReturnScope=q.visualReturnScope;render()},tab:v=>{tab=v;render()},view:()=>data,
  call:label=>{const item=controls.find(x=>x.label===label);if(!item)throw Error('missing '+label);return item},find:label=>controls.find(x=>x.label===label),
  calls,reads,positions,phase:${guarded?'()=>clinicCareCheckout.phase({...volunteerScope(),snapshot:data,city,tab,anchor:body})':'()=>null'},readState:v=>mapScopeReadState=v};
 `)({initial,send,read,refresh,createCityShopCheckout,currentClinicCare,loss,footing,openingTab});
}
const ui=(f,s,options={})=>panel(s,{send:(cid,args)=>f.send(who(cid),args),read:cid=>f.read(who(cid)),refresh:cid=>f.presence(who(cid)),...options});

test('original regular hospital same-actor purchase deducts exactly 12, stock one and own game care receipt; stale A card does not charge B',async t=>{
 const f=await fixture(t);assert.equal(await f.presence('A'),true);assert.equal(await f.presence('B'),true);
 const a=await f.read('A'),b=await f.read('B'),h=ui(f,a,{footing:true}),old=h.call(label);h.scope(b);
 await old.callback();assert.deepEqual(h.calls,[]);assert.equal(f.bank('A'),1000);assert.equal(f.bank('B'),1000);
 const before=b.firms[4],control=h.call(label);assert.equal(control.disabled,false);await control.callback();
 assert.deepEqual(h.calls,[{type:'clinic',firm:4}]);assert.equal(f.bank('B'),988);assert.equal(f.bank('A'),1000);
 assert.equal(h.view().me.health,55);assert.equal(h.view().me.energy,60);assert.equal(h.view().firms[4].stock,before.stock-1);assert.equal(h.view().firms[4].cash,before.cash+12);
 assert.deepEqual(f.receipts('B'),[[-12,f.clock.worldMs]]);assert.equal(h.view().me.formalClinicReceipts[0].amount,12);assert.equal(h.view().me.formalClinicReceipts[0].hospitalPresenceVerified,true);
});
test('unknown original committed care blocks either tab until same-role explicit GET, can then choose a second original legitimate care',async t=>{
 const f=await fixture(t),a=await f.read('A'),h=ui(f,a,{loss:true});await h.call(label).callback();assert.equal(f.bank('A'),988);assert.equal(h.phase(),'verify');
 h.tab(3);assert.ok(h.view().life.meters.some(m=>m.key==='coffee'));const other=h.call(habitLabel);assert.equal(other.disabled,true);await other.callback();assert.equal(h.calls.length,1);
 h.scope(await f.read('B'));assert.equal(h.find('只读刷新护理账目'),undefined);assert.equal(f.bank('B'),1000);
 h.scope(await f.read('A'));await h.call('只读刷新护理账目').callback();assert.equal(h.phase(),'ready');assert.deepEqual(h.reads,['GET']);
 await h.call(habitLabel).callback();assert.equal(f.bank('A'),976);assert.deepEqual(f.receipts('A'),[[-12,f.clock.worldMs],[-12,f.clock.worldMs]]);
 assert.equal(h.view().me.health,90);assert.equal(h.view().me.energy,100);assert.equal(h.view().life.meters.length,0);
});
test('one in-flight physical preflight shared by both care entries; role switch before refresh resolves does not submit',async t=>{
 const f=await fixture(t),a=await f.read('A');let release;const gate=new Promise(r=>release=r);
 const h=ui(f,a,{refresh:async cid=>{await gate;return f.presence(who(cid));}}),old=h.call(label),one=old.callback();
 await old.callback();assert.deepEqual(h.positions,['presence']);h.scope(await f.read('B'));h.tab(3);
 await h.call(habitLabel).callback();release();await one;assert.deepEqual(h.calls,[]);assert.equal(f.bank('A'),1000);assert.equal(f.bank('B'),1000);
});
test('no confirmed presence and wrong original room preserve existing refusal with no care or charge',async t=>{
 const f=await fixture(t),a=await f.read('A'),none=ui(f,a,{refresh:async()=>false});await none.call(label).callback();assert.deepEqual(none.calls,[]);assert.equal(f.bank('A'),1000);
 const wrong=ui(f,a,{refresh:cid=>f.presence(who(cid),{...point,room:address(0,6).id+':1'})});await wrong.call(label).callback();assert.deepEqual(wrong.calls,[{type:'clinic',firm:4}]);assert.equal(f.bank('A'),1000);assert.deepEqual(f.receipts('A'),[]);assert.equal((await f.read('A')).me.health,20);
});
test('original frozen/insufficient funds and unverified stock disable purchase without changing patient or bank',async t=>{
 const f=await fixture(t);f.env.db.prepare('UPDATE bank_accounts SET frozen=1 WHERE user_id=?').run(f.users.A.id);f.env.db.prepare('UPDATE bank_accounts SET deposit=11 WHERE user_id=?').run(f.users.B.id);
 for(const key of ['A','B']){const snap=await f.read(key),h=ui(f,snap);assert.equal(h.call(label).disabled,true);await h.call(label).callback();assert.deepEqual(h.calls,[]);assert.deepEqual(f.receipts(key),[]);}
 const a=await f.read('A'),good={...a,account:{deposit:100,frozen:0}},args={type:'clinic',firm:4};assert.equal(currentClinicCare(good,0,args),true);
 assert.equal(currentClinicCare(good,1,args),false);assert.equal(currentClinicCare(good,0,{...args,op:'clean-start'}),false);assert.equal(currentClinicCare({...good,me:{...good.me,health:100,energy:100},life:{meters:[]}},0,args),false);
});
if(oldSource)test('old cached A ordinary care callback really treats and debits B currently authenticated game account in original isolated owner',async t=>{
 const f=await fixture(t);assert.equal(await f.presence('B'),true);const h=ui(f,await f.read('A'),{src:oldSource}),old=h.call(label);
 h.scope(await f.read('B'));await old.callback();assert.deepEqual(h.calls,[{type:'clinic',firm:4}]);assert.equal(f.bank('B'),988);assert.equal(f.bank('A'),1000);assert.equal((await f.read('B')).me.health,55);assert.equal((await f.read('A')).me.health,20);
});
