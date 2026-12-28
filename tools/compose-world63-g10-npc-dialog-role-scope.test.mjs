import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash,webcrypto} from 'node:crypto';
import vm from 'node:vm';
import {composeNpcDialog,cityHash,societyHash} from './compose-world63-g10-npc-dialog-role-scope.mjs';
const city=readFileSync(process.env.XILE_NPC_CITY,'utf8');
const society=readFileSync(process.env.XILE_NPC_SOCIETY,'utf8');
const composed=composeNpcDialog(city,society);
const extract=s=>s.slice(s.indexOf('function setupNpcDialog(){'),s.indexOf('\nif(talk&&!world63ReadOnly',s.indexOf('function setupNpcDialog(){')));
const hash=s=>createHash('sha256').update(s).digest('hex');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}}
function fixture(source,{formal=true,delayHash=false}={}){
 const window=new EventTarget(),events=new EventTarget();
 const create=()=>Object.assign(new EventTarget(),{value:'',hidden:false,disabled:false,textContent:'',style:{},dataset:{},setAttribute(){},focus(){}});
 const elements=new Map(),el=id=>{if(!elements.has(id))elements.set(id,create());return elements.get(id)};
 el('npcWho').querySelectorAll=()=>[];
 const talk=Object.assign(new EventTarget(),{open:false,showModal(){this.open=true},close(){this.open=false;this.dispatchEvent(new Event('close'))}});
 const clerk={uid:'synthetic-npc-1',name:'街坊',key:'desk',role:'店员'};
 let scope='synthetic-role-a',uuid=0;
 const req=[];
 const fetch=(url,options)=>{const gate=deferred();req.push({url,options,...gate});return gate.promise};
 const snapshot={communicationsAllowed:()=>true,npcCommunicationScope:()=>scope,residentAgeTime:()=>0};
 const digest=delayHash?deferred():null;
 window.crypto={subtle:digest?{digest:()=>digest.promise}:webcrypto.subtle,randomUUID:()=>String(++uuid)};
 const ctx={window,Event,AbortController,TextEncoder,setTimeout,clearTimeout,fetch,
  $:el,clerk,residents:{desk:clerk},talk,modal:{open:false},world63OwnerPlay:formal,society:snapshot,
  document:{querySelector:()=>create()},clearInput(){},addEventListener:(...args)=>events.addEventListener(...args),
  profileLine:()=>'',residentProfile:()=>({}),talkTo:null};
 vm.runInNewContext(extract(source)+'\nsetupNpcDialog()',ctx);
 const result=(index,line,posting=false,extra={})=>req[index].resolve({ok:true,headers:{get:()=> 'application/json'},json:async()=>({ok:true,npc:{uid:clerk.uid},[posting?'reply':'greeting']:line,...extra})});
 const open=async()=>{el('npcOpen').onclick();await tick();result(req.length-1,'hello');await tick()};
 const submit=async(value='same text')=>{el('npcMessage').value=value;const prior=req.length;const p=el('npcForm').onsubmit({preventDefault(){}});for(let i=0;i<500&&req.length===prior;i++)await new Promise(resolve=>setTimeout(resolve,2));assert.ok(req.length>prior,"synthetic POST did not start");return {p}};
 const change=value=>{scope=value;window.dispatchEvent(new Event('xile-npc-communication-scope'))};
 return {el,talk,req,result,open,submit,change,digest,scope:()=>scope};
}
test('actual R838 scope gap, stale asynchronous reply and nonce across role',async()=>{
 const f=fixture(city);await f.open();const a=await f.submit();assert.equal(f.req.length,2);
 f.change('synthetic-role-b');assert.equal(f.talk.open,true);
 f.result(1,'old role reply',true);await a.p;assert.equal(f.el('npcReply').textContent,'old role reply');
 const b=await f.submit();assert.equal(f.req.length,3);f.req[2].reject(Error('lost'));await b.p;
 const old=JSON.parse(f.req[2].options.body).requestId;
 f.el('npcClose').onclick();f.change('synthetic-role-c');await f.open();
 const c=await f.submit();assert.equal(JSON.parse(f.req[4].options.body).requestId,old);
 f.result(4,'reply',true);await c.p;
});
test('new same-role retry retains original nonce; verified changed role closes and clears old state',async()=>{
 const f=fixture(composed.city);await f.open();const a=await f.submit();const old=JSON.parse(f.req[1].options.body).requestId;
 f.req[1].reject(Error('unknown'));await a.p;f.el('npcClose').onclick();await f.open();
 const b=await f.submit();assert.equal(JSON.parse(f.req[3].options.body).requestId,old);
 f.change('synthetic-role-b');assert.equal(f.talk.open,false);assert.equal(f.el('npcReply').textContent,'');assert.equal(f.el('npcMessage').value,'');assert.equal(f.req[3].options.signal.aborted,true);
 f.result(3,'old role reply',true);await b.p;assert.equal(f.el('npcReply').textContent,'');
 await f.open();const c=await f.submit();assert.notEqual(JSON.parse(f.req[5].options.body).requestId,old);
 f.result(5,'new role reply',true);await c.p;assert.equal(f.el('npcReply').textContent,'new role reply');
 assert.deepEqual(Object.keys(JSON.parse(f.req[5].options.body)),['uid','message','requestId']);
});
test('temporary unavailable same identity closes old panel without dropping original opaque token',async()=>{
 const f=fixture(composed.city);await f.open();const a=await f.submit();const old=JSON.parse(f.req[1].options.body).requestId;
 f.change(null);assert.equal(f.talk.open,false);f.result(1,'must not show',true);await a.p;
 f.change('synthetic-role-a');await f.open();const b=await f.submit();assert.equal(JSON.parse(f.req[3].options.body).requestId,old);
 f.result(3,'same role receipt',true,{replayed:true});await b.p;assert.equal(f.el('npcStatus').textContent,'已确认上次送达，未重复发送。');
});
test('role changes while computing digest cannot produce a stale POST',async()=>{
 const f=fixture(composed.city,{delayHash:true});await f.open();
 f.el('npcMessage').value='synthetic draft';const p=f.el('npcForm').onsubmit({preventDefault(){}});
 f.change('synthetic-role-b');f.digest.resolve(new Uint8Array(32));await p;
 assert.equal(f.req.length,1);assert.equal(f.talk.open,false);assert.equal(f.el('npcMessage').value,'');
});
test('preview unchanged in allowed use and packet has no added identity data',async()=>{
 const f=fixture(composed.city,{formal:false});await f.open();const a=await f.submit();f.change('synthetic-role-b');assert.equal(f.talk.open,true);f.result(1,'preview reply',true);await a.p;assert.equal(f.el('npcReply').textContent,'preview reply');
});
test('exact source pins and role/epoch gate in actual host',()=>{
 assert.equal(hash(city),cityHash);assert.equal(hash(society),societyHash);
 assert.ok(composed.society.includes('npcPrevious?.trafficClock?.epoch!==result.trafficClock?.epoch'));
 assert.ok(composed.society.includes('data?.visualReturnScope!==visualReturnScope'));
 assert.ok(composed.society.includes('JSON.stringify([visualReturnScope,data.me.cid,roleGeneration(data),data.trafficClock?.epoch??null])'));
 assert.throws(()=>composeNpcDialog(city+'\n',society),/wrong verified/);
 console.log('candidate',composed.after);
});
test('actual candidate host scope uses current verified CID generation and epoch; unverified snapshot denied',()=>{
 const marker='npcCommunicationScope:()=>{';
 const start=composed.society.indexOf(marker)+marker.indexOf('()=>');
 const end=composed.society.indexOf(',compete:',start);
 const roleLine=/const roleGeneration=result=>[^;]+;/.exec(composed.society)[0];
 const token='a'.repeat(64),base={me:{cid:'synthetic-a',generation:1},visualReturnScope:token,trafficClock:{epoch:'world-a'}};
 const context={world63OwnerPlay:true,communications:true,sessionRejected:false,visualReturnScope:token,data:base};
 const reader=vm.runInNewContext(roleLine+'\n'+composed.society.slice(start,end),context);
 const a=reader();assert.ok(a);
 context.data={...base,me:{...base.me,cid:'synthetic-b'}};assert.notEqual(reader(),a);
 context.data={...base,me:{...base.me,generation:2}};assert.notEqual(reader(),a);
 context.data={...base,trafficClock:{epoch:'world-b'}};assert.notEqual(reader(),a);
 context.data={...base,visualReturnScope:'b'.repeat(64)};assert.equal(reader(),null);
 context.data=base;context.sessionRejected=true;assert.equal(reader(),null);
 context.sessionRejected=false;context.communications=false;assert.equal(reader(),null);
});
