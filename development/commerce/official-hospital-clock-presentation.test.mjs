import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {resolve,basename} from 'node:path';
import {pathToFileURL} from 'node:url';
import {registerHooks} from 'node:module';
import {handleIncident} from '../society/incidents.mjs';

// Default: exact repository modules. Optional owner-approved public artifact
// directory exercises the actual published module/import chain independently.
const publicDir=process.env.XILE_HOSPITAL_PUBLIC_DIR;
const candidate=process.env.XILE_HOSPITAL_CANDIDATE;
let incidentModule;
if(publicDir){
 registerHooks({
  resolve(specifier,context,next){
   if(specifier.startsWith('asset:')||context.parentURL?.startsWith('asset:')){
    return {url:specifier.startsWith('asset:')?specifier:new URL(specifier,context.parentURL).href,shortCircuit:true};
   }
   return next(specifier,context)
  },
  load(url,context,next){
   if(!url.startsWith('asset:'))return next(url,context);
   const name=basename(new URL(url).pathname);assert.match(name,/^[a-zA-Z0-9_.-]+\.m?js$/);
   const path=name==='city2d-incident.js'&&candidate?candidate:[resolve(publicDir,'extras-r1051',name),resolve(publicDir,'assets',name),resolve(publicDir,name)].find(existsSync);
   assert.ok(path,'missing actual published module '+name);
   return {format:'module',source:readFileSync(path,'utf8'),shortCircuit:true}
  }
 });
 incidentModule=await import('asset://signed/city2d-incident.js');
}else{
 incidentModule=await import(candidate?pathToFileURL(resolve(candidate)).href:new URL('../../site/city2d-incident.js',import.meta.url).href);
}
const incidentDialog=incidentModule.incidentDialog;
const origin=100_000_000,due=origin+120_000;
const report={number:71,city:0,stage:'hospital',start:origin,due,detail:'隔离留观记录'};
function snapshot({worldMs=origin,motionMs=1000,rate=1.5,revision=3,paused=false,legacy=false,report:current=report,cid='fixture-A',generation=1,scope='a'.repeat(64)}={}){
 const trafficClock=legacy?{worldMs,rate,paused}:{worldMs,motionMs,rate,revision,paused,protocol:'world63-dual-phase-v1'};
 return {now:worldMs,paused,preview:false,visualReturnScope:scope,me:{cid,generation},worldLifePolicy:{mortality:'disabled'},
  trafficClock,life:{report:{...current},name:'隔离角色',generation}};
}
const noop=()=>{};
function fixture(t){
 let wall=0,nextFrame,posts=[],travel=[];
 const original=new Map();
 const set=(n,value)=>{original.set(n,Object.getOwnPropertyDescriptor(globalThis,n));Object.defineProperty(globalThis,n,{value,writable:true,configurable:true})};
 t.after(()=>{for(const [n,d] of original){if(d)Object.defineProperty(globalThis,n,d);else delete globalThis[n]}});
 set('performance',{now:()=>wall});set('requestAnimationFrame',fn=>(nextFrame=fn,1));set('cancelAnimationFrame',noop);
 const docEvents=new Map(),winEvents=new Map(),nodes=new Map();
 const listen=(map,name,fn)=>{if(!map.has(name))map.set(name,[]);map.get(name).push(fn)};
 const emit=(map,name,event={})=>{for(const fn of map.get(name)??[])fn(event)};
 const ctx=new Proxy({canvas:{width:720,height:268},measureText:()=>({width:10}),createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})},{get:(o,k)=>k in o?o[k]:noop});
 const mk=(root=false)=>({dataset:{},hidden:false,textContent:'',children:[],parent:null,disabled:false,
  get isConnected(){return root||!!this.parent?.isConnected},append(x){x.parent=this;this.children.push(x)},
  replaceChildren(){for(const n of this.children)n.parent=null;this.children=[]},setAttribute:noop,removeAttribute:noop,
  querySelectorAll:()=>[],getContext:()=>ctx,classList:{add:noop,remove:noop}});
 const get=id=>{if(!nodes.has(id))nodes.set(id,mk(true));return nodes.get(id)};
 const document={hidden:false,getElementById:get,createElement:()=>mk(),body:mk(true),addEventListener:(name,fn)=>listen(docEvents,name,fn)};
 set('document',document);set('addEventListener',(name,fn)=>listen(winEvents,name,fn));
 get('incident').hidden=true;
 const panel=incidentDialog(x=>posts.push(x),x=>travel.push(x),noop);
 const finish=(name='办理出院')=>get('incidentChoices').children.find(x=>x.textContent===name)??null;
 const frame=()=>nextFrame?.(wall);
 return {panel,posts,travel,finish,stage:()=>get('incident').dataset.stage,clock:()=>get('incidentClock').textContent,observe:q=>{panel.observe(q);frame()},advance:ms=>{wall+=ms;frame()},
  get now(){return wall},hide(){document.hidden=true;emit(docEvents,'visibilitychange');emit(winEvents,'pagehide');frame()},show(){document.hidden=false;emit(docEvents,'visibilitychange');emit(winEvents,'pageshow',{persisted:true});frame()},
  setRaw:q=>panel.observe(q),frame};
}
test('the real original slow-rate hospital read uses 1.5x and does not offer release at 2.4s or on an unconfirmed estimated boundary',t=>{
 const h=fixture(t);h.observe(snapshot());assert.equal(h.clock(),'约 80 秒');assert.equal(h.finish(),null);
 h.advance(2400);assert.equal(h.panel.time()-origin,3600);assert.equal(h.clock(),'约 78 秒');assert.equal(h.finish(),null);
 // Another authorized original read at the current real phase must not make
 // an improperly offered control disappear. It is still not due.
 h.observe(snapshot({worldMs:origin+3600,motionMs:3400}));assert.equal(h.finish(),null);assert.equal(h.clock(),'约 78 秒');
 h.advance(77600);assert.equal(h.panel.time(),due);assert.equal(h.clock(),'等待最新正式时钟确认');assert.equal(h.finish(),null);
 h.observe(snapshot({worldMs:due,motionMs:81000}));const valid=h.finish();assert.ok(valid);assert.equal(h.clock(),'');
 valid.onclick();assert.deepEqual(h.posts,[{type:'rideDecision',number:71,stage:'hospital',choice:'finish'}]);
});
test('the legitimate original legacy 50x clock retains the accurate three-second estimate; actual read decides the exact deadline',t=>{
 const h=fixture(t);h.observe(snapshot({legacy:true,rate:50}));assert.equal(h.clock(),'约 3 秒');assert.equal(h.finish(),null);
 h.advance(2399);assert.equal(h.clock(),'约 1 秒');assert.equal(h.finish(),null);
 h.advance(1);assert.equal(h.clock(),'等待最新正式时钟确认');assert.equal(h.finish(),null);
 h.observe(snapshot({legacy:true,rate:50,worldMs:due}));assert.ok(h.finish());assert.equal(h.posts.length,0);
});
test('an authoritative paused original clock freezes the hospital estimate; lawful resume is based on the new sample and rate',t=>{
 const h=fixture(t);h.observe(snapshot({paused:true,rate:0}));assert.equal(h.clock(),'世界时钟已暂停');assert.equal(h.finish(),null);
 h.advance(240000);assert.equal(h.panel.time(),origin);assert.equal(h.finish(),null);
 h.observe(snapshot({rate:1.5,revision:4}));assert.equal(h.clock(),'约 80 秒');h.advance(1000);assert.equal(h.clock(),'约 79 秒');assert.equal(h.finish(),null);
});
test('a missing, mismatched or regressive public clock is not a confirmed hospital release or a made-up countdown',t=>{
 const h=fixture(t);h.observe({...snapshot(),trafficClock:null});assert.equal(h.clock(),'等待确认正式世界时钟');
 h.advance(120000);assert.equal(h.finish(),null);assert.equal(h.panel.time(),origin);
 h.observe({...snapshot(),trafficClock:{...snapshot().trafficClock,rate:99}});assert.equal(h.clock(),'等待确认正式世界时钟');assert.equal(h.finish(),null);
 h.observe({...snapshot({paused:true,rate:0}),paused:false});assert.equal(h.clock(),'等待确认正式世界时钟');
 h.observe(snapshot({worldMs:origin+1000,motionMs:2000,revision:7}));assert.equal(h.clock(),'约 80 秒');
 h.observe(snapshot({worldMs:due,motionMs:81000,revision:6}));assert.equal(h.clock(),'等待确认正式世界时钟');assert.equal(h.finish(),null);
 h.observe(snapshot({worldMs:due,motionMs:81000,revision:8}));assert.ok(h.finish());assert.equal(h.posts.length,0);
});
test('ordinary transient read error invalidates an eligible hospital control, which cannot dispatch until a fresh authoritative read',t=>{
 const h=fixture(t);const current=snapshot({worldMs:due,motionMs:81000});h.observe(current);const old=h.finish();assert.ok(old);
 h.panel.error('暂态原GET中断');old.onclick();assert.equal(h.posts.length,0);h.frame();assert.equal(h.clock(),'等待确认正式世界时钟');assert.equal(h.finish(),null);
 h.observe(current);const restored=h.finish();assert.ok(restored);old.onclick();assert.equal(h.posts.length,0);restored.onclick();assert.equal(h.posts.length,1);
});
test('a revised actual hospital stay or role changes the original confirmation identity immediately, even before the new paint',t=>{
 const h=fixture(t);h.observe(snapshot({worldMs:due,motionMs:81000}));const old=h.finish();assert.ok(old);
 const extended={...report,due:due+60000};h.setRaw(snapshot({worldMs:due,motionMs:81000,report:extended}));old.onclick();assert.equal(h.posts.length,0);
 h.frame();assert.equal(h.clock(),'约 40 秒');assert.equal(h.finish(),null);
 h.observe(snapshot({worldMs:extended.due,motionMs:121000,report:extended}));const oldRole=h.finish();assert.ok(oldRole);
 h.setRaw(snapshot({worldMs:extended.due,motionMs:121000,report:extended,cid:'fixture-B',generation:2,scope:'b'.repeat(64)}));
 oldRole.onclick();assert.equal(h.posts.length,0);h.frame();assert.ok(h.finish());h.finish().onclick();assert.equal(h.posts.length,1);
});
test('background/foreground or missing role response cannot extrapolate an old hospital sample and click through the original eligibility',t=>{
 const h=fixture(t);const current=snapshot({worldMs:due,motionMs:81000});h.observe(current);const old=h.finish();assert.ok(old);
 h.hide();h.advance(60_000);h.show();old.onclick();assert.equal(h.posts.length,0);assert.equal(h.clock(),'等待确认正式世界时钟');assert.equal(h.finish(),null);
 h.observe(current);assert.ok(h.finish());const prior=h.finish();h.setRaw({now:due,paused:false});prior.onclick();assert.equal(h.posts.length,0);h.frame();assert.equal(h.finish(),null);
 h.observe(current);assert.ok(h.finish());const same=h.finish();
 h.setRaw({...current,visualReturnScope:null});same.onclick();assert.equal(h.posts.length,0);h.frame();assert.equal(h.finish(),null);assert.equal(h.clock(),'等待确认正式世界时钟');
 h.observe(current);assert.ok(h.finish());assert.equal(h.posts.length,0);
});
test('unchanged original intercept timer does not acquire hospital or custody timing rules',t=>{
 const h=fixture(t);h.observe(snapshot({report:{...report,stage:'intercept'}}));assert.equal(h.clock(),'约 3 秒');
 h.advance(2400);assert.equal(h.clock(),'');assert.equal(h.finish(),null);assert.equal(h.posts.length,0);
});
test('the existing isolated fictional owner still rejects a hospital finish before the actual due, and accepts only its own original due/role record',()=>{
 const p={health:35,incident:{...report},recordLife:[]};
 const state={now:due-1};
 const command={type:'rideDecision',number:report.number,stage:'hospital',choice:'finish'};
 const check=(ok,msg)=>{if(!ok)throw Error(msg??'invalid original action')};
 assert.throws(()=>handleIncident(state,'isolated-hospital-role',p,command,check,noop),/尚未到办理时间/);
 assert.equal(p.health,35);assert.equal(p.incident.stage,'hospital');
 state.now=due;
 assert.throws(()=>handleIncident(state,'isolated-hospital-role',p,{...command,number:72},check,noop),/事件已更新/);
 const receipt=handleIncident(state,'isolated-hospital-role',p,command,check,noop);
 assert.equal(receipt[0],0);assert.equal(p.incident.stage,'custody');
});

const custody={...report,stage:'custody',due:origin+60*50_000,detail:'隔离羁押记录'};
const exitLabel='办理离所';
test('1.5x custody never offers early release; estimated zero and a newer public clock do not replace the original due read',t=>{
 const h=fixture(t);
 h.observe(snapshot({report:custody}));assert.equal(h.clock(),'约 2000 秒');assert.equal(h.finish(exitLabel),null);
 h.advance(60_000);assert.equal(h.clock(),'约 1940 秒');assert.equal(h.finish(exitLabel),null);
 h.observe(snapshot({report:custody,worldMs:origin+90_000,motionMs:61_000}));
 assert.equal(h.clock(),'约 1940 秒');assert.equal(h.finish(exitLabel),null);assert.equal(h.posts.length,0);
 h.advance(1_940_000);assert.equal(h.clock(),'等待最新正式时钟确认');assert.equal(h.finish(exitLabel),null);
 const atDue=snapshot({report:custody,worldMs:custody.due,motionMs:2_001_000});
 h.observe({...atDue,now:custody.due-1});assert.equal(h.clock(),'等待最新正式时钟确认');assert.equal(h.finish(exitLabel),null);
 h.observe(atDue);assert.equal(h.clock(),'');assert.ok(h.finish(exitLabel));assert.equal(h.posts.length,0);
 h.finish(exitLabel).onclick();assert.deepEqual(h.posts,[{type:'rideDecision',number:custody.number,stage:'custody',choice:'finish'}]);
});
test('original legacy 50x custody is accurate, and an authoritative pause needs a fresh resumption sample',t=>{
 const h=fixture(t);
 h.observe(snapshot({report:custody,legacy:true,rate:50}));assert.equal(h.clock(),'约 60 秒');
 h.advance(60_000);assert.equal(h.clock(),'等待最新正式时钟确认');assert.equal(h.finish(exitLabel),null);
 const paused=snapshot({report:custody,paused:true,rate:0,revision:4,motionMs:2_060_000});
 h.observe(paused);h.advance(1_000_000);assert.equal(h.clock(),'世界时钟已暂停');assert.equal(h.finish(exitLabel),null);
 h.observe(snapshot({report:custody,revision:5,motionMs:2_060_000}));assert.equal(h.clock(),'约 2000 秒');
 h.advance(60000);assert.equal(h.clock(),'约 1940 秒');assert.equal(h.posts.length,0);
});
test('background, GET failure, missing role scope and role/report changes invalidate the custody button, not the original travel',t=>{
 const h=fixture(t),atDue=snapshot({report:custody,worldMs:custody.due,motionMs:2_001_000});
 h.observe(atDue);let old=h.finish(exitLabel);assert.ok(old);assert.equal(h.travel.length,1);
 h.panel.error('原GET中断');old.onclick();h.frame();assert.equal(h.finish(exitLabel),null);assert.equal(h.clock(),'等待确认正式世界时钟');assert.equal(h.travel.length,1);
 h.observe(atDue);old=h.finish(exitLabel);assert.ok(old);h.hide();h.show();old.onclick();assert.equal(h.finish(exitLabel),null);assert.equal(h.travel.length,1);
 h.observe(atDue);old=h.finish(exitLabel);assert.ok(old);
 h.setRaw({...atDue,visualReturnScope:null});old.onclick();h.frame();assert.equal(h.finish(exitLabel),null);assert.equal(h.travel.length,1);
 h.observe(atDue);old=h.finish(exitLabel);assert.ok(old);
 h.setRaw(snapshot({report:{...custody,number:72},worldMs:custody.due,motionMs:2_001_000,cid:'fixture-B',generation:2,scope:'b'.repeat(64)}));
 old.onclick();h.frame();assert.equal(h.posts.length,0);assert.ok(h.finish(exitLabel));
});
test('an original escort keeps the prior phase, estimated arrival, and single station travel before the custody panel',t=>{
 const h=fixture(t),arrival=origin+300_000,dest={i:1,j:1,name:'隔离警务点'};
 const transfer={...custody,escortAt:origin,journey:{arrival,dest},due:arrival+60*50_000};
 h.observe(snapshot({legacy:true,rate:50,report:transfer}));assert.equal(h.stage(),'escort');
 assert.equal(h.clock(),'距抵达约 6 秒');assert.equal(h.finish(exitLabel),null);assert.deepEqual(h.travel,[]);
 h.advance(6_000);assert.equal(h.stage(),'custody');assert.equal(h.clock(),'约 60 秒');
 assert.equal(h.finish(exitLabel),null);assert.deepEqual(h.travel,[dest]);assert.equal(h.posts.length,0);
 h.observe(snapshot({legacy:true,rate:50,report:transfer,worldMs:arrival}));assert.deepEqual(h.travel,[dest]);assert.equal(h.posts.length,0);
});
test('the unchanged fictional owner rejects not-due or mismatched custody and permits only the original due event',()=>{
 const p={health:80,incident:{...custody},recordLife:[]};
 const state={now:custody.due-1};
 const command={type:'rideDecision',number:custody.number,stage:'custody',choice:'finish'};
 const check=(ok,msg)=>{if(!ok)throw Error(msg??'invalid original action')};
 assert.throws(()=>handleIncident(state,'isolated-custody-role',p,command,check,noop),/尚未到办理时间/);assert.equal(p.incident.due,custody.due);
 state.now=custody.due;
 assert.throws(()=>handleIncident(state,'isolated-custody-role',p,{...command,number:72},check,noop),/事件已更新/);
 const receipt=handleIncident(state,'isolated-custody-role',p,command,check,noop);
 assert.equal(receipt[0],0);assert.equal(p.incident,undefined);assert.equal(p.health,80);
});
