import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCityShopCheckout,currentStudyPurchase} from '../../site/city2d-society.js';
import {shiftMs} from '../../site/city2d-jobs.js';
import {sandbox,guest} from '../society/preview.mjs';
import {world63OwnerEntry} from '../society/world63-owner-entry.mjs';
import {create} from '../society/model.mjs';
import {newBlankPlayer} from '../society/player-shape.mjs';
const api='/api/world/world63/society',host='https://isolated-existing-work-study.invalid';
const ids={A:{scope:'a'.repeat(64),cid:'fixture-study-A',generation:1},B:{scope:'b'.repeat(64),cid:'fixture-study-B',generation:1}};
const who=cid=>Object.keys(ids).find(k=>ids[k].cid===cid);
const wrap=(q,key)=>({...q,preview:false,visualReturnScope:ids[key].scope,me:{...q.me,cid:ids[key].cid,generation:ids[key].generation}});
async function fixture(t,{discount=false,trained=false,noExperience=false,studied=false}={}){
 const env=sandbox();t.after(()=>env.db.close());const users={A:await guest(env.db,1000),B:await guest(env.db,1000)};
 const now=shiftMs*1000,clock=Object.freeze({worldMs:now,motionMs:Math.floor(now/50),paused:false,rate:1.5,revision:3,protocol:'world63-dual-phase-v1'});
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const state=create(now),firms={A:6,B:18};state.firms[5].stock=4;
 if(discount)state.districts[0].schoolUntil=state.tick+1;
 // Original synthetic pre-existing career experience. No real employment or
 // elapsed-time advance is claimed. The original clock remains fixed.
 for(const [key,u] of Object.entries(users)){
  const firm=firms[key];state.firms[firm].staff.push(u.id);
  state.people[u.id]={...newBlankPlayer(),cid:ids[key].cid,generation:1,firm,role:0,xp:{[firm]:key==='B'&&noExperience?0:1},
   ...(key==='B'&&trained?{training:{[firm]:1}}:{}),...(key==='B'&&studied?{studied:state.tick}:{})};
 }
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));const app=world63OwnerEntry({});let serial=0;
 const req=(key,path,body)=>app.fetch(new Request(host+path,{method:body?'POST':'GET',headers:{Cookie:'__Host-xile_session='+users[key].token,Origin:host,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})}),env);
 const send=async(key,args,request='isolated-career-study-'+(++serial))=>{const r=await req(key,api,{...args,request}),q=await r.json();if(!r.ok)throw Error(q.error??'original rejected');return wrap(q,key)};
 const read=async key=>{const r=await req(key,api);assert.equal(r.status,200);return wrap(await r.json(),key)};
 const bank=key=>env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(users[key].id)?.deposit??null;
 const receipts=key=>env.db.prepare("SELECT delta,world_ms FROM society_receipts WHERE actor=? AND json_valid(command) AND json_extract(command,'$.type')='study' ORDER BY rowid").all(users[key].id).map(q=>[q.delta,q.world_ms]);
 return {env,clock,users,firms,req,send,read,bank,receipts};
}
const source=readFileSync(process.env.XILE_STUDY_UI||new URL('../../site/city2d-society.js',import.meta.url),'utf8');
const oldSource=process.env.XILE_STUDY_OLD_UI?readFileSync(process.env.XILE_STUDY_OLD_UI,'utf8'):null;
function originalPanel(f,initial){
 const a=oldSource.indexOf("   action(row,'大学进修 "),b=oldSource.indexOf('\n',a);assert.ok(a>0&&b>a);
 return Function('env',`
 let data=env.initial,city=0,controls=[];const row={},calls=[];
 const sync=async args=>{calls.push(args);data=await env.send(data.me.cid,args);return data};
 const action=(host,label,type,args={},disabled=false)=>{const control={label,disabled,callback:()=>sync({type,...args})};controls.push(control);return control;};
 function render(){controls=[];const me=data.me;${oldSource.slice(a,b)}}
 render();return {scope:q=>{data=q;render()},call:()=>controls[0],calls,view:()=>data};
 `)({initial,send:(cid,args)=>f.send(who(cid),args)});
}
if(oldSource)test('original stale A training button actually buys B original work qualification and debits B isolated game account',async t=>{
 const f=await fixture(t),a=await f.read('A'),b=await f.read('B'),h=originalPanel(f,a),old=h.call();assert.equal(old.label,'大学进修 24');h.scope(b);await old.callback();
 assert.deepEqual(h.calls,[{type:'study',firm:5}]);assert.equal(f.bank('A'),1000);assert.equal(f.bank('B'),976);
 assert.equal((await f.read('B')).me.training[f.firms.B],1);assert.equal((await f.read('A')).me.training?.[f.firms.A],undefined);assert.deepEqual(f.receipts('B'),[[-24,f.clock.worldMs]]);
});

function panel(f,initial,{send=(cid,args)=>f.send(who(cid),args),loss=false}={}){
 const ga=source.indexOf(' const studyViewCurrent='),gb=source.indexOf(' const clinicCareViewCurrent=',ga);
 const pa=source.indexOf('   const studyPrice='),pb=source.indexOf('   const peerMarketTicket=',pa);
 assert.ok(ga>0&&gb>ga&&pa>0&&pb>pa);
 return Function('env',`
 const {initial,send,read,createCityShopCheckout,currentStudyPurchase}=env;
 const world63OwnerPlay=true,world63ReadOnly=false,document={hidden:false},dialog={open:true},notice={},body={contains:n=>n.isConnected};
 let data=initial,city=0,tab=5,busy=false,visualReturnScope=data.visualReturnScope,mapScopeReadState='confirmed',currentLoss=env.loss,controls=[],row;
 const commandQueue=[],visualReturnPending=false,sceneWakePending=false,sceneAsleep=false,stallOtherModal=()=>false;
 const roleGeneration=q=>q?.me?.generation,volunteerScope=()=>({scope:visualReturnScope,cid:data.me.cid,generation:data.me.generation,scene:1,traffic:1});
 const cityShopRoleCurrent=t=>mapScopeReadState==='confirmed'&&t.scope===visualReturnScope&&data.visualReturnScope===t.scope&&t.cid===data.me.cid&&t.generation===roleGeneration(data)&&dialog.open&&!document.hidden;
 const calls=[],reads=[];const sync=async args=>{if(args){calls.push(args);const result=await send(data.me.cid,args);if(currentLoss){currentLoss=false;throw Error('lost reply after original purchase')}data=result;return result}reads.push('GET');data=await read(data.me.cid);return data};
 const el=(host,tag,text)=>({tag,text});
 const button=(host,label,callback,disabled=false)=>{const n={label,callback,disabled,isConnected:true};controls.push(n);return n};
 const action=(host,label,type,args={},disabled=false)=>button(host,label,()=>sync({type,...args}),disabled||data.paused);
 ${source.slice(ga,gb)}
 function render(){if(row)row.isConnected=false;for(const c of controls)c.isConnected=false;row={isConnected:true};controls=[];const me=data.me;
 ${source.slice(pa,pb)}
 }
 render();return {scope:q=>{data=q;visualReturnScope=q.visualReturnScope;render()},view:()=>data,call:label=>{const found=controls.find(x=>x.label===label);if(!found)throw Error('missing '+label);return found},find:label=>controls.find(x=>x.label===label),
  calls,reads,phase:()=>studyCheckout.phase({...volunteerScope(),snapshot:data,city,anchor:row}),readState:v=>mapScopeReadState=v};
 `)({initial,send,read:cid=>f.read(who(cid)),createCityShopCheckout,currentStudyPurchase,loss});
}
test('new stale A university purchase cannot affect B; explicit B original normal 24 charges once and only credits B current employer',async t=>{
 const f=await fixture(t),a=await f.read('A'),b=await f.read('B'),h=panel(f,a),old=h.call('大学进修 24');h.scope(b);await old.callback();assert.deepEqual(h.calls,[]);assert.equal(f.bank('B'),1000);
 const stock=b.firms[5].stock,cash=b.firms[5].cash,control=h.call('大学进修 24');assert.equal(control.disabled,false);await control.callback();await control.callback();
 assert.deepEqual(h.calls,[{type:'study',firm:5}]);assert.equal(f.bank('B'),976);assert.equal(f.bank('A'),1000);assert.equal(h.view().me.training[f.firms.B],1);assert.equal(h.view().me.studied,b.tick);assert.equal(h.view().firms[5].stock,stock-1);assert.equal(h.view().firms[5].cash,cash+24);assert.deepEqual(f.receipts('B'),[[-24,f.clock.worldMs]]);
 assert.equal(h.call('大学进修 24').disabled,true);const res=await f.req('B',api,{type:'study',firm:5,request:'second-same-shift-original'});assert.equal(res.status,409);assert.equal(f.bank('B'),976);
});
test('original public education discount remains 12 and original stock/revenue/qualification once',async t=>{
 const f=await fixture(t,{discount:true}),a=await f.read('A'),h=panel(f,a),control=h.call('大学进修 12');assert.equal(control.disabled,false);await control.callback();
 assert.equal(f.bank('A'),988);assert.equal(h.view().firms[5].cash,a.firms[5].cash+12);assert.equal(h.view().firms[5].stock,a.firms[5].stock-1);assert.equal(h.view().me.training[f.firms.A],1);assert.deepEqual(f.receipts('A'),[[-12,f.clock.worldMs]]);
});
test('unknown original committed training needs same-CID explicit GET even after training disables purchase; no new debit',async t=>{
 const f=await fixture(t),h=panel(f,await f.read('A'),{loss:true}),old=h.call('大学进修 24');await old.callback();assert.equal(f.bank('A'),976);assert.equal(h.phase(),'verify');await old.callback();assert.equal(h.calls.length,1);
 h.scope(await f.read('B'));assert.equal(h.find('只读刷新进修账目'),undefined);assert.equal(f.bank('B'),1000);
 h.scope(await f.read('A'));assert.equal(h.view().me.training[f.firms.A],1);assert.equal(h.call('大学进修 24').disabled,true);await h.call('只读刷新进修账目').callback();assert.equal(h.phase(),'ready');assert.deepEqual(h.reads,['GET']);assert.deepEqual(f.receipts('A'),[[-24,f.clock.worldMs]]);
});
test('rapid same-role clicks create exactly one original study debit and no additional queue',async t=>{
 const f=await fixture(t),a=await f.read('A');let release;const gate=new Promise(r=>release=r);
 const h=panel(f,a,{send:async(cid,args)=>{await gate;return f.send(who(cid),args)}}),control=h.call('大学进修 24'),one=control.callback();await control.callback();assert.equal(h.phase(),'busy');assert.equal(h.calls.length,1);release();await one;assert.deepEqual(f.receipts('A'),[[-24,f.clock.worldMs]]);
});
test('original missing experience, previous training and previously used shift are blocked without any debit',async t=>{
 for(const opt of [{noExperience:true},{trained:true},{studied:true}]){
  const f=await fixture(t,opt),b=await f.read('B'),h=panel(f,b),control=h.call('大学进修 24');assert.equal(control.disabled,true);await control.callback();assert.deepEqual(h.calls,[]);assert.equal(f.bank('B'),1000);assert.deepEqual(f.receipts('B'),[]);
  if(!opt.trained){const r=await f.req('B',api,{type:'study',firm:5,request:'original-ineligible'});assert.equal(r.status,409);assert.equal(f.bank('B'),1000)}
 }
});
test('original bank/funds and exact known employer, training tick and discount guards fail closed; no new location requirement',async t=>{
 const f=await fixture(t),a=await f.read('A'),h=panel(f,a),args={type:'study',firm:5,employer:f.firms.A,role:a.me.role,price:24,tick:a.tick};assert.equal(currentStudyPurchase(a,0,args),true);
 for(const bad of [{...args,employer:f.firms.B},{...args,role:4},{...args,price:12},{...args,tick:a.tick-1},{...args,firm:17}])assert.equal(currentStudyPurchase(a,0,bad),false);
 for(const bank of [{deposit:23,frozen:0},{deposit:100,frozen:1},null])assert.equal(currentStudyPurchase({...a,account:bank},0,args),false);
 h.readState('transient');await h.call('大学进修 24').callback();assert.deepEqual(h.calls,[]);assert.equal(f.bank('A'),1000);assert.equal((await f.read('A')).now,f.clock.worldMs);
});
