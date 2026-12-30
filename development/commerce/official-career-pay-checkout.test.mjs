import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCityShopCheckout,currentCareerPay,currentCareerExit,currentCareerStart,originalCareerStartAvailability} from '../../site/city2d-society.js';
import {sandbox,guest} from '../society/preview.mjs';
import {world63OwnerEntry} from '../society/world63-owner-entry.mjs';
import {create,act} from '../society/model.mjs';
import {newBlankPlayer} from '../society/player-shape.mjs';
import {jobAt,shiftMs,address} from '../../site/city2d-jobs.js';
const api='/api/world/world63/society',host='https://isolated-existing-wage-receipt.invalid';
const ids={A:{scope:'a'.repeat(64),cid:'fixture-completed-shift-A',generation:1},B:{scope:'b'.repeat(64),cid:'fixture-completed-shift-B',generation:1}};
const who=cid=>Object.keys(ids).find(k=>ids[k].cid===cid);
const wrap=(q,key)=>({...q,preview:false,visualReturnScope:ids[key].scope,me:{...q.me,cid:ids[key].cid,generation:ids[key].generation}});
async function fixture(t,{closed=false,missingBank=false,shift={A:"full",B:"full"},startEnergy=null}={}){
 const env=sandbox();t.after(()=>env.db.close());const users={A:await guest(env.db,1000),B:await guest(env.db,1000)};
 // Explicit synthetic pre-existing completed-shift checkpoint, not a claim of
 // attendance or elapsed production time. The fixed isolated clock never moves.
 const now=shiftMs*1000,clock=Object.freeze({worldMs:now,motionMs:Math.floor(now/50),paused:false,rate:1.5,revision:3,protocol:'world63-dual-phase-v1'});
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const state=create(now),firms={A:6,B:18},pay={};for(const [key,u] of Object.entries(users)){
  const f=state.firms[firms[key]],wage=jobAt(f,0).pay;pay[key]=wage;assert.ok(f.cash>=wage);
  // Reserve the input checkpoint escrow from the existing fixture employer's
  // existing funds, following the same original completed-duty accounting.
  const kind=shift[key]??"full",done=kind==="full"||kind==="partial"||kind==="zero";
  if(startEnergy){
   // Original application, using an isolated pre-existing certificate.
   // No invented official employment or attendance history.
   state.people[u.id]={...newBlankPlayer(),cid:ids[key].cid,generation:1,energy:startEnergy[key],certificates:{[firms[key]+'-0']:true}};
   assert.equal(act(state,u.id,{type:'apply',firm:firms[key],role:0}),0);
  }else{
   if(done)f.cash-=wage;f.staff.push(u.id);
   state.people[u.id]={...newBlankPlayer(),cid:ids[key].cid,generation:1,firm:firms[key],role:0,work:kind==="none"?null:{done,elapsed:kind==="full"?shiftMs:kind==="partial"?shiftMs/2:0,...(done?{escrow:wage}:{}),last:now}};
  }
  if(closed&&key==='A'){f.open=false;f.hiring=false;}
 }
 if(missingBank)env.db.prepare('DELETE FROM bank_accounts WHERE user_id=?').run(users.B.id);
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));const app=world63OwnerEntry({});let serial=0;
 const request=(key,body)=>app.fetch(new Request(host+api,{method:body?'POST':'GET',headers:{Cookie:'__Host-xile_session='+users[key].token,Origin:host,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})}),env);
 const send=async(key,args,requestId='isolated-career-existing-pay-'+(++serial))=>{
  if(startEnergy&&args.type==='start'){
   // This is the original legacy presence schema and an isolated original
   // workplace fixture, not signed-new-map arrival or a real player's pose.
   const f=state.firms[firms[key]];env.db.prepare('INSERT OR REPLACE INTO society_presence VALUES(?,?,?,?,?,?,?)').run(users[key].id,'fixture-'+key,address(f.city,f.sector).id+':1',420,250,0,Date.now());
  }
  const r=await request(key,{...args,request:requestId}),q=await r.json();if(!r.ok)throw Error(q.error??'original rejected');return wrap(q,key);
 };
 const read=async key=>{const r=await request(key);assert.equal(r.status,200);return wrap(await r.json(),key);};
 const bank=key=>env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(users[key].id)?.deposit??null;
 const receipts=key=>env.db.prepare("SELECT delta,json_extract(command,'$.type') kind,world_ms FROM society_receipts WHERE actor=? AND json_valid(command) AND json_extract(command,'$.type') IN ('pay','cancel','handover','quit') ORDER BY rowid").all(users[key].id).map(q=>[q.kind,q.delta,q.world_ms]);
 const startReceipts=key=>env.db.prepare("SELECT delta FROM society_receipts WHERE actor=? AND json_extract(command,'$.type')='start' ORDER BY rowid").all(users[key].id).map(q=>q.delta);
 return {env,clock,users,firms,pay,send,read,request,bank,receipts,startReceipts};
}
const source=readFileSync(process.env.XILE_CAREER_PAY_UI||new URL('../../site/city2d-society.js',import.meta.url),'utf8');
const exitOldSource=process.env.XILE_CAREER_EXIT_OLD_UI?readFileSync(process.env.XILE_CAREER_EXIT_OLD_UI,'utf8'):null;
const oldSource=process.env.XILE_CAREER_PAY_OLD_UI?readFileSync(process.env.XILE_CAREER_PAY_OLD_UI,'utf8'):null;
function panel(initial,{send,read,src=source,loss=false}={}){
 const guarded=src.includes('const careerPayViewCurrent='),ga=src.indexOf(' const careerPayViewCurrent='),gb=src.indexOf(' const roadVisualTime=',ga),ta=src.indexOf('   const careerPayTicket='),tb=src.indexOf('   if(data.officialBackpackAvailable===true)renderOfficialShelf();',ta);
 const xa=src.indexOf('    const careerExitAction='),xb=src.indexOf('    if(!work){',xa);
 const pa=src.indexOf('     const ownPayBankMissing='),pb=src.indexOf("     if(work.done&&employer.sector===9)",pa);assert.ok(pa>0&&pb>pa);if(guarded)assert.ok(ga>0&&gb>ga&&ta>0&&tb>ta);
 const ya=src.indexOf("    if(!work){",xa),yb=src.indexOf("\n    else{",ya),ea=src.indexOf("     if(!work.done){\n      el(box,'p',work.offSite",pb),eb=src.indexOf("     if(work.done&&!work.delivered)",ea);assert.ok(ya>0&&yb>ya&&ea>0&&eb>ea);
 return Function('env',`
 const {initial,send,read,createCityShopCheckout,currentCareerPay,currentCareerExit,currentCareerStart,originalCareerStartAvailability,jobAt,shiftMs}=env;
 const world63OwnerPlay=true,world63ReadOnly=false,document={hidden:false},dialog={open:true},notice={},body={children:[],isConnected:true,contains:n=>n.isConnected};
 let data=initial,city=62,tab=3,busy=false,sessionRejected=false,visualReturnScope=data.visualReturnScope,mapScopeReadState='confirmed',currentLoss=env.loss,controls=[],cards=[];
 const commandQueue=[],visualReturnPending=false,sceneWakePending=false,sceneAsleep=false;
 const roleGeneration=q=>q?.me?.generation,volunteerScope=()=>({scope:visualReturnScope,cid:data.me.cid,generation:data.me.generation,scene:1,traffic:1});
 const cityShopRoleCurrent=t=>mapScopeReadState==='confirmed'&&t.scope===visualReturnScope&&data.visualReturnScope===t.scope&&t.cid===data.me.cid&&t.generation===roleGeneration(data)&&dialog.open&&!document.hidden;
 const calls=[],reads=[];const sync=async args=>{if(args){calls.push(args);const result=await send(data.me.cid,args);if(currentLoss){currentLoss=false;throw Error('lost reply after actual original payment');};data=result;return result;}reads.push('GET');data=await read(data.me.cid);return data};
 const node=(tag,text)=>({tag,text,isConnected:true,children:[],setAttribute(k,v){this[k]=v}});const el=(r,tag,text)=>{const item=node(tag,text);r.children.push(item);return item};
 const card=(name,detail)=>{const item=node('card',name);item.detail=detail;cards.push(item);return item};
 const button=(r,label,callback,disabled=false)=>{const item={label,callback,disabled,isConnected:true,setAttribute(k,v){this[k]=v}};r.children.push(item);controls.push(item);return item};
 const action=(r,label,type,args={},disabled=false)=>button(r,label,()=>sync({type,...args}),disabled||data.paused);
 ${guarded?src.slice(ga,gb):''}
 function render(){for(const n of [...cards,...controls])n.isConnected=false;cards=[];controls=[];body.children=[];
 ${guarded?src.slice(ta,tb):''}
 const me=data.me,work=me.work,employer=data.firms[me.firm];if(employer){const box=card('work',''),j=jobAt(employer,me.role);
 ${xa>=0?src.slice(xa,xb):''}
 ${src.slice(ya,yb)}
 if(work){${src.slice(pa,pb)}
 ${src.slice(ea,eb)}
 }}}
 render();return {render,scope:q=>{data=q;visualReturnScope=q.visualReturnScope;render()},view:()=>data,cards:()=>cards,find:label=>controls.find(x=>x.label===label),call:label=>{const item=controls.find(x=>x.label===label);if(!item)throw Error('missing '+label);return item},calls,reads,notice,phase:${guarded?'()=>careerPayCheckout.phase({...volunteerScope(),snapshot:data,city,anchor:body})':'()=>null'},busy:v=>busy=v,readState:v=>mapScopeReadState=v};
 `)({initial,send,read,createCityShopCheckout,currentCareerPay,currentCareerExit,currentCareerStart,originalCareerStartAvailability,jobAt,shiftMs,loss});
}
const ui=(f,s,options={})=>panel(s,{send:(cid,args)=>f.send(who(cid),args),read:cid=>f.read(who(cid)),...options});
const payLabel=(f,key)=>'领薪 '+f.pay[key];

test('stale A completed-shift pay card cannot collect current B wage; current B explicit original pay credits exactly B escrow',async t=>{
 const f=await fixture(t),a=await f.read('A'),b=await f.read('B'),h=ui(f,a),old=h.call(payLabel(f,'A'));h.scope(b);await old.callback();assert.deepEqual(h.calls,[]);assert.equal(f.bank('A'),1000);assert.equal(f.bank('B'),1000);assert.equal((await f.read('A')).me.work.done,true);assert.equal((await f.read('B')).me.work.done,true);const before=b.firms[f.firms.B].cash;await h.call(payLabel(f,'B')).callback();assert.deepEqual(h.calls,[{type:'pay'}]);assert.equal(f.bank('B'),1000+f.pay.B);assert.equal(f.bank('A'),1000);assert.equal(h.view().me.work,null);assert.equal(h.view().firms[f.firms.B].cash,before);assert.deepEqual(f.receipts('B'),[['pay',f.pay.B,f.clock.worldMs]]);
});
test('rapid repeated same-role pay emits one actual wage receipt and does not alter already reserved company cash',async t=>{
 const f=await fixture(t),a=await f.read('A'),cash=a.firms[f.firms.A].cash;let release;const gate=new Promise(r=>release=r);const h=ui(f,a,{send:async(cid,args)=>{await gate;return f.send(who(cid),args)}}),button=h.call(payLabel(f,'A')),first=button.callback();await button.callback();assert.equal(h.calls.length,1);assert.equal(h.phase(),'busy');release();await first;assert.equal(f.bank('A'),1000+f.pay.A);assert.equal(h.view().firms[f.firms.A].cash,cash);assert.deepEqual(f.receipts('A'),[['pay',f.pay.A,f.clock.worldMs]]);assert.equal(h.view().me.work,null);
});
test('lost original wage receipt: old card blocked, current role can verify even after another read shows work already cleared',async t=>{
 const f=await fixture(t),a=await f.read('A'),h=ui(f,a,{loss:true});await h.call(payLabel(f,'A')).callback();assert.equal(f.bank('A'),1000+f.pay.A);assert.equal(h.phase(),'verify');assert.equal(h.call(payLabel(f,'A')).disabled,true);await h.call(payLabel(f,'A')).callback();assert.equal(h.calls.length,1);h.scope(await f.read('B'));assert.equal(h.find('只读刷新工资账目'),undefined);assert.equal(f.bank('B'),1000);h.scope(await f.read('A'));assert.equal(h.view().me.work,null);assert.equal(h.find(payLabel(f,'A')),undefined);await h.call('只读刷新工资账目').callback();assert.equal(h.phase(),'ready');assert.deepEqual(h.reads,['GET']);assert.equal(h.calls.length,1);assert.deepEqual(f.receipts('A'),[['pay',f.pay.A,f.clock.worldMs]]);
});
test('lost original wage after former closed employer removes role, but same CID still recovers via explicit read-only control',async t=>{
 const f=await fixture(t,{closed:true}),a=await f.read('A'),h=ui(f,a,{loss:true});await h.call(payLabel(f,'A')).callback();assert.equal(f.bank('A'),1000+f.pay.A);h.scope(await f.read('A'));assert.equal(h.view().me.firm,null);assert.equal(h.view().me.work,null);assert.equal(h.phase(),'verify');await h.call('只读刷新工资账目').callback();assert.equal(h.phase(),'ready');assert.deepEqual(h.reads,['GET']);assert.deepEqual(f.receipts('A'),[['pay',f.pay.A,f.clock.worldMs]]);
});
test('missing bank keeps existing explicit account link and disables original pay; no new bank, wages or account choice created',async t=>{
 const f=await fixture(t,{missingBank:true}),s=await f.read('B');assert.equal(s.account,null);const h=ui(f,s),button=h.call(payLabel(f,'B'));assert.equal(button.disabled,true);assert.equal(button['aria-describedby'],'career-pay-bank-prerequisite');const link=h.cards().flatMap(q=>q.children).find(n=>n.tag==='a');assert.equal(link.href,'/bank.html');await button.callback();assert.equal(h.calls.length,0);assert.equal(f.bank('B'),null);assert.deepEqual(f.receipts('B'),[]);
});
test('original pay guard requires exact original completed elapsed, matching escrow, bank and view; no change to actual calendar or work input',async t=>{
 const f=await fixture(t),a=await f.read('A'),args={type:'pay',firm:a.me.firm,role:a.me.role,work:a.me.work};assert.equal(currentCareerPay(a,62,args),true);for(const work of [{...a.me.work,done:false},{...a.me.work,elapsed:shiftMs-1},{...a.me.work,elapsed:shiftMs+1},{...a.me.work,escrow:f.pay.A-1}])assert.equal(currentCareerPay({...a,me:{...a.me,work}},0,{...args,work}),false);assert.equal(currentCareerPay({...a,account:{...a.account,frozen:1}},0,args),false);assert.equal(currentCareerPay({...a,account:{deposit:Number.MAX_SAFE_INTEGER,frozen:0}},0,args),false);assert.equal(currentCareerPay(a,0,{...args,work:{...a.me.work}}),false);const h=ui(f,a);const button=h.call(payLabel(f,'A'));h.busy(true);await button.callback();assert.equal(h.calls.length,0);h.busy(false);h.readState('transient');await button.callback();assert.equal(h.calls.length,0);assert.equal(f.bank('A'),1000);assert.equal((await f.read('A')).now,f.clock.worldMs);
});
test('original frozen bank rejection keeps the pre-existing completed shift escrow and emits no wage receipt',async t=>{
 const f=await fixture(t);f.env.db.prepare('UPDATE bank_accounts SET frozen=1 WHERE user_id=?').run(f.users.B.id);const q=await f.read('B'),h=ui(f,q);assert.equal(h.call(payLabel(f,'B')).disabled,true);await h.call(payLabel(f,'B')).callback();assert.equal(h.calls.length,0);const res=await f.request('B',{type:'pay',request:'isolated-wage-frozen-original'});assert.equal(res.status,409);assert.equal(f.bank('B'),1000);assert.equal((await f.read('B')).me.work.escrow,f.pay.B);assert.deepEqual(f.receipts('B'),[]);
});
if(oldSource)test('actual original cached A pay callback uses current legitimate B completed shift in untouched original wage owner (isolated only)',async t=>{
 const f=await fixture(t),a=await f.read('A'),h=ui(f,a,{src:oldSource}),old=h.call(payLabel(f,'A'));h.scope(await f.read('B'));await old.callback();assert.deepEqual(h.calls,[{type:'pay'}]);assert.equal(f.bank('A'),1000);assert.equal(f.bank('B'),1000+f.pay.B);assert.equal((await f.read('B')).me.work,null);assert.deepEqual(f.receipts('B'),[['pay',f.pay.B,f.clock.worldMs]]);
});

const exitLabel=(f,key,quit=false)=>[quit?'结清工资并离职 · ':'提前结算 ',Math.floor(f.pay[key]/2),' 联邦币'].join('');
test('stale A partial-work settlement cannot clear B original work or credit B bank; explicit B settles partial once',async t=>{
 const f=await fixture(t,{shift:{A:'partial',B:'partial'}}),a=await f.read('A'),b=await f.read('B'),h=ui(f,a),old=h.call(exitLabel(f,'A'));
 h.scope(b);await old.callback();assert.deepEqual(h.calls,[]);assert.equal(f.bank('A'),1000);assert.equal(f.bank('B'),1000);
 const before=b.firms[f.firms.B].cash,wage=f.pay.B,earned=Math.floor(wage/2);
 await h.call(exitLabel(f,'B')).callback();assert.deepEqual(h.calls,[{type:'cancel'}]);assert.equal(f.bank('B'),1000+earned);assert.equal(f.bank('A'),1000);
 assert.equal(h.view().me.work,null);assert.equal(h.view().me.firm,f.firms.B);assert.equal(h.view().firms[f.firms.B].cash,before+wage-earned);
 assert.deepEqual(f.receipts('B'),[['cancel',earned,f.clock.worldMs]]);assert.ok((await f.read('A')).me.work);
});
test('original handover and cancel are zero-pay operations; same role can use original legal coworker and reputation effect',async t=>{
 const f=await fixture(t,{shift:{A:'unfinished',B:'unfinished'},missingBank:true});
 const a=await f.read('A'),b=await f.read('B'),ha=ui(f,a),hb=ui(f,b);
 const hand=ha.call('提前交接');assert.equal(hand.disabled,false);await hand.callback();
 assert.equal(ha.view().me.work,null);assert.equal(ha.view().me.lastShift.type,'提前交接');assert.equal(ha.view().me.lastShift.covered,true);
 assert.equal(f.bank('A'),1000);assert.deepEqual(f.receipts('A'),[['handover',0,f.clock.worldMs]]);
 const drop=hb.call('放弃本班');assert.equal(drop.disabled,false);await drop.callback();
 assert.equal(hb.view().me.work,null);assert.equal(hb.view().me.lastShift.type,'放弃本班');assert.equal(f.bank('B'),null);assert.deepEqual(f.receipts('B'),[['cancel',0,f.clock.worldMs]]);
});
test('plain lawful quit uses exact original role; stale A cannot quit B while current B can normally leave without a bank',async t=>{
 const f=await fixture(t,{shift:{A:'none',B:'none'},missingBank:true}),h=ui(f,await f.read('A')),old=h.call('离职');
 h.scope(await f.read('B'));await old.callback();assert.equal(h.calls.length,0);assert.equal(h.view().me.firm,f.firms.B);
 await h.call('离职').callback();assert.deepEqual(h.calls,[{type:'quit'}]);assert.equal(h.view().me.firm,null);assert.equal(h.view().me.role,null);assert.equal(f.bank('B'),null);
 assert.equal((await f.read('A')).me.firm,f.firms.A);assert.deepEqual(f.receipts('B'),[['quit',0,f.clock.worldMs]]);
});
test('unknown partial quit receipt requires read-only recovery after employer is cleared; no second wage or quit',async t=>{
 const f=await fixture(t,{shift:{A:'partial',B:'partial'}}),a=await f.read('A'),h=ui(f,a,{loss:true}),old=h.call(exitLabel(f,'A',true)),cash=a.firms[f.firms.A].cash;
 await old.callback();assert.equal(h.phase(),'verify');await old.callback();assert.equal(h.calls.length,1);const earned=Math.floor(f.pay.A/2);
 assert.equal(f.bank('A'),1000+earned);assert.equal(f.bank('B'),1000);assert.deepEqual(f.receipts('A'),[['quit',earned,f.clock.worldMs]]);
 h.scope(await f.read('B'));assert.equal(h.find('只读刷新工资账目'),undefined);
 h.scope(await f.read('A'));assert.equal(h.view().me.firm,null);assert.equal(h.view().me.work,null);assert.equal(h.view().firms[f.firms.A].cash,cash+f.pay.A-earned);
 await h.call('只读刷新工资账目').callback();assert.equal(h.phase(),'ready');assert.deepEqual(h.reads,['GET']);assert.deepEqual(h.calls,[{type:'quit',settle:true}]);
});
test('original full-work pay and quit settlement share one in-flight gate: one wage, original experience and no duplicated escrow',async t=>{
 const f=await fixture(t),a=await f.read('A'),h=ui(f,a,{send:async(cid,args)=>{await gate;return f.send(who(cid),args)}});let release;const gate=new Promise(r=>release=r);
 const quit=h.call('结清工资并离职 · '+f.pay.A+' 联邦币'),pay=h.call(payLabel(f,'A')),pending=quit.callback();await pay.callback();assert.equal(h.calls.length,1);
 release();await pending;assert.equal(h.view().me.firm,null);assert.equal(h.view().me.xp[f.firms.A],1);assert.equal(f.bank('A'),1000+f.pay.A);assert.equal(h.view().firms[f.firms.A].cash,a.firms[f.firms.A].cash);assert.deepEqual(f.receipts('A'),[['quit',f.pay.A,f.clock.worldMs]]);
});
test('frozen bank blocks positive partial but original zero settlement returns entire reserved company amount without a bank',async t=>{
 const f=await fixture(t,{shift:{A:'partial',B:'zero'},missingBank:true});f.env.db.prepare('UPDATE bank_accounts SET frozen=1 WHERE user_id=?').run(f.users.A.id);
 const a=await f.read('A'),ha=ui(f,a),b=await f.read('B'),hb=ui(f,b),cash=b.firms[f.firms.B].cash;
 const cancel=ha.call(exitLabel(f,'A'));assert.equal(cancel.disabled,true);await cancel.callback();assert.deepEqual(ha.calls,[]);
 const rejected=await f.request('A',{type:'cancel',request:'original-frozen-partial-cancel'});assert.equal(rejected.status,409);assert.equal(f.bank('A'),1000);assert.deepEqual(f.receipts('A'),[]);assert.equal((await f.read('A')).me.work.escrow,f.pay.A);
 await hb.call('提前结算 0 联邦币').callback();assert.equal(f.bank('B'),null);assert.equal(hb.view().me.work,null);assert.equal(hb.view().firms[f.firms.B].cash,cash+f.pay.B);assert.deepEqual(f.receipts('B'),[['cancel',0,f.clock.worldMs]]);
});
test('career exit scope, exact shift reference, paused state, pending review and action arguments remain fenced',async t=>{
 const f=await fixture(t,{shift:{A:'partial',B:'partial'}}),a=await f.read('A'),args={type:'cancel',firm:a.me.firm,role:a.me.role,work:a.me.work};assert.equal(currentCareerExit(a,62,args),true);
 for(const bad of [{...args,firm:99},{...args,role:4},{...args,work:{...args.work}},{...args,type:'handover'},{...args,type:'quit'},{...args,settle:true}])assert.equal(currentCareerExit(a,62,bad),false);
 assert.equal(currentCareerExit({...a,paused:true},62,args),false);assert.equal(currentCareerExit({...a,me:{...a.me,review:[1]}},62,{...args,type:'quit',settle:true}),false);
 const h=ui(f,a);h.readState('transient');await h.call(exitLabel(f,'A')).callback();assert.deepEqual(h.calls,[]);assert.equal((await f.read('A')).now,f.clock.worldMs);
});
if(exitOldSource)test('original stale A direct partial settlement actually clears B isolated legitimate original shift and credits B, not A',async t=>{
 const f=await fixture(t,{shift:{A:'partial',B:'partial'}}),h=ui(f,await f.read('A'),{src:exitOldSource}),old=h.call(exitLabel(f,'A'));h.scope(await f.read('B'));await old.callback();assert.deepEqual(h.calls,[{type:'cancel'}]);assert.equal(f.bank('A'),1000);assert.equal(f.bank('B'),1000+Math.floor(f.pay.B/2));assert.equal((await f.read('B')).me.work,null);assert.ok((await f.read('A')).me.work);
});
if(exitOldSource)test('original stale A direct settle-and-resign actually clears B isolated legitimate original role',async t=>{
 const f=await fixture(t,{shift:{A:'partial',B:'partial'}}),h=ui(f,await f.read('A'),{src:exitOldSource}),old=h.call(exitLabel(f,'A',true));h.scope(await f.read('B'));await old.callback();assert.deepEqual(h.calls,[{type:'quit',settle:true}]);assert.equal((await f.read('B')).me.firm,null);assert.equal((await f.read('A')).me.firm,f.firms.A);assert.equal(f.bank('B'),1000+Math.floor(f.pay.B/2));
});

const startOldSource=process.env.XILE_CAREER_START_OLD_UI?readFileSync(process.env.XILE_CAREER_START_OLD_UI,'utf8'):null;
test('original real ordinary employee at low energy cannot start; after buying and eating an original meal, legal start creates one zero-pay shift, not completed attendance',async t=>{
 const f=await fixture(t,{startEnergy:{A:9,B:70}}),before=await f.read('A');assert.equal(before.me.firm,6);assert.equal(before.me.energy,9);assert.equal(before.me.work,null);
 if(startOldSource){const old=ui(f,before,{src:startOldSource}),control=old.call('接班');assert.equal(control.disabled,false);await assert.rejects(control.callback(),/需要先用餐/);assert.deepEqual(old.calls,[{type:'start'}]);}
 else await assert.rejects(f.send('A',{type:'start'}),/需要先用餐/);
 assert.equal(f.bank('A'),1000);assert.deepEqual(f.startReceipts('A'),[]);assert.equal((await f.read('A')).me.work,null);
 const h=ui(f,before);assert.ok(h.call('接班').disabled);await h.call('接班').callback();assert.deepEqual(h.calls,[]);assert.match(h.cards().flatMap(x=>x.children).map(x=>x.text).join(' '),/体力不足 10/);
 const price=before.firms[6].price;await f.send('A',{type:'shop',firm:6,price});const recovered=await f.send('A',{type:'eat'});assert.equal(recovered.me.energy,44);h.scope(await f.read('A'));
 const go=h.call('接班');assert.equal(go.disabled,false);await go.callback();await go.callback();assert.deepEqual(h.calls,[{type:'start'}]);
 const after=await f.read('A');assert.equal(after.me.work.elapsed,0);assert.equal(after.me.work.done,false);assert.equal(after.me.work.offSite,false);
 assert.deepEqual(f.startReceipts('A'),[0]);assert.deepEqual(f.receipts('A'),[]);assert.equal(f.bank('A'),1000-price);
});
test('old start callback would start current B original work; new exact owner snapshot and in-flight receipt guard never does so',async t=>{
 if(startOldSource){const legacy=await fixture(t,{startEnergy:{A:50,B:70}}),h=ui(legacy,await legacy.read('A'),{src:startOldSource}),old=h.call('接班');h.scope(await legacy.read('B'));await old.callback();assert.deepEqual(legacy.startReceipts('A'),[]);assert.deepEqual(legacy.startReceipts('B'),[0]);assert.ok((await legacy.read('B')).me.work);}
 const f=await fixture(t,{startEnergy:{A:50,B:70},missingBank:true}),h=ui(f,await f.read('A'),{loss:true}),old=h.call('接班');h.scope(await f.read('B'));await old.callback();assert.deepEqual(h.calls,[]);
 assert.equal(f.bank('B'),null);assert.equal(h.call('接班').disabled,false,'original zero-pay start never requires a new bank or salary');await h.call('接班').callback();assert.equal(h.phase(),'verify');await h.call('接班').callback();
 assert.deepEqual(h.calls,[{type:'start'}]);assert.deepEqual(f.startReceipts('B'),[0]);assert.deepEqual(f.startReceipts('A'),[]);assert.equal(f.bank('B'),null);assert.ok((await f.read('B')).me.work);
 h.scope(await f.read('B'));await h.call('只读刷新工资账目').callback();assert.equal(h.phase(),'ready');assert.deepEqual(h.reads,['GET']);assert.deepEqual(f.startReceipts('B'),[0]);
});
test('existing closed employer refuses start, missing optional read never fabricates block; known unit/tram/role changes preserve original start eligibility only',async t=>{
 const f=await fixture(t,{closed:true,startEnergy:{A:50,B:70}}),a=await f.read('A'),b=await f.read('B');assert.equal(a.firms[a.me.firm].open,false);assert.match(originalCareerStartAvailability(a).note,/停业/);
 const h=ui(f,a);assert.equal(h.call('接班').disabled,true);await h.call('接班').callback();assert.deepEqual(h.calls,[]);await assert.rejects(f.send('A',{type:'start'}),/无法接班/);assert.deepEqual(f.startReceipts('A'),[]);
 const args={type:'start',firm:b.me.firm,role:b.me.role,work:b.me.work};assert.equal(currentCareerStart(b,0,args),true);assert.equal(currentCareerStart({...b,me:{...b.me,assignment:{test:true}}},0,args),false);assert.equal(currentCareerStart({...b,me:{...b.me,tram:{test:true}}},0,args),false);assert.equal(currentCareerStart(b,0,{...args,firm:6}),false);
 const old=structuredClone(b);delete old.me.energy;assert.equal(originalCareerStartAvailability(old).blocked,false);assert.match(originalCareerStartAvailability(old).note,/待核实/);assert.equal(currentCareerStart(old,0,args),true);
});
