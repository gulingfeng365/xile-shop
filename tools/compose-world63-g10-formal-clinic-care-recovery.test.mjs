import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {performFormalClinicCare,viewFormalClinicReceipts} from '../development/society/world63-formal-clinic.mjs';
import {composeFormalCareRecovery,createFormalCareRecovery,hostHash} from './compose-world63-g10-formal-clinic-care-recovery.mjs';
const host=readFileSync(process.env.XILE_CARE_HOST_R838??process.env.XILE_CARE_HOST,'utf8'),sha=s=>createHash('sha256').update(s).digest('hex');
assert.equal(sha(host),hostHash);
const ownerSource=readFileSync(new URL('../development/society/world63-formal-clinic.mjs',import.meta.url),'utf8');
assert.equal(createHash('sha1').update('blob '+Buffer.byteLength(ownerSource)+'\0').update(ownerSource).digest('hex'),'a7a04e4350c96147e8c1bd39350f1551cda8cf69');
const candidate=composeFormalCareRecovery(host);
const ctx={scope:'a'.repeat(64),cid:'fixture-patient',generation:2,firm:4,snapshot:{},scene:1,traffic:1,city:0,tab:5};
const good=()=>true;
function fixture(){const firms=Array(5).fill(null);firms[4]={sector:4,city:0,open:true,sealed:false,cash:0,stock:5};return {now:100000,tick:2,people:{p:{cid:ctx.cid,generation:ctx.generation,health:10,energy:20}},firms}}
function service(s,id){return performFormalClinicCare(s,'p',4,id,{recover:()=>{},serverSpot:{room:'hospital:1',x:420,y:250},atHospital:()=>true})}
function own(s){return {...s.people.p,formalClinicReceipts:viewFormalClinicReceipts(s.people.p)}}
function setup(){
 const map=new Map();let n=0,available=true;
 const storage=()=>{if(!available)throw Error('unavailable');return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}};
 return {make:()=>createFormalCareRecovery({storage,digest:async s=>sha(s),uuid:()=>`clinic-fixture-${++n}`}),map,storage,disable:()=>{available=false}};
}
test('actual old generic queue and exact shipped formal owner demonstrate unintended double debit with distinct request IDs',()=>{
 const a=host.indexOf(' const action=(root,label,type,args={},disabled=false)=>{'),b=host.indexOf(' const incident=incidentDialog',a);
 const i=host.indexOf(' async function sync(command){'),j=host.indexOf('  if(busy)return;',i);
 const requests=[],commandQueue=[],controls=[];
 const box={world63OwnerPlay:true,world63ReadOnly:false,tab:5,busy:false,dialog:{open:true},document:{body:{hasAttribute:()=>false}},data:{paused:false},
  requests,commandQueue,controls,button:(r,label,fn,disabled)=>controls.push({fn,disabled})};
 vm.createContext(box);vm.runInContext(host.slice(a,b)+host.slice(i,j)+'busy=true;requests.push(command)};action({}, "医院护理 12","clinic",{firm:4},false)',box);
 controls[0].fn();controls[0].fn();assert.equal(requests.length,1);assert.equal(commandQueue.length,1);
 const s=fixture(),first=service(s,'old-fixture-1'),second=service(s,'old-fixture-2');
 assert.equal(first.delta,-12);assert.equal(second.delta,-12);assert.equal(s.people.p.health,80);assert.equal(s.firms[4].stock,3);
});
test('Native SQLite synthetic lost response/reload confirms own exact receipt, one real owner cost, later independent care remains permitted',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'clinic-receipt-'));const p=join(dir,'care.sqlite'),{make,map}=setup();
 try{
  let m=make(),t=await m.begin(ctx,good);assert.ok(t);assert.equal(await m.begin(ctx,good),null);
  assert.ok(![...map.values()][0].includes(ctx.cid));
  let db=new DatabaseSync(p);db.exec("CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,PRIMARY KEY(actor,request_id));CREATE TABLE state(body TEXT);");
  db.prepare('INSERT INTO state VALUES(?)').run(JSON.stringify(fixture()));
  function read(){return JSON.parse(db.prepare('SELECT body FROM state').get().body)}
  function send(ticket){const body=JSON.stringify({...ticket.command,request:ticket.request}),prior=db.prepare('SELECT command FROM society_receipts WHERE actor=? AND request_id=?').get('p',ticket.request);
   if(prior){assert.equal(prior.command,body);return {me:own(read()),replay:true}}
   const s=read(),r=service(s,ticket.request);assert.equal(r.ok,true);
   db.exec('BEGIN IMMEDIATE');try{db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?)').run('p',ticket.request,body,r.delta);db.prepare('UPDATE state SET body=?').run(JSON.stringify(s));db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}
   return {me:own(s),replay:false}
  }
  send(t);db.close();m=make();db=new DatabaseSync(p);assert.equal(m.read(ctx).state,'pending');assert.equal(m.retry(ctx,good),null);
  assert.equal(await m.confirmRead(ctx,own(read()),good),'confirmed');assert.equal(m.read(ctx).state,'empty');
  assert.equal(db.prepare('SELECT sum(delta) n FROM society_receipts').get().n,-12);assert.equal(read().people.p.health,45);assert.equal(read().firms[4].stock,4);
  const next=await m.begin(ctx,good);assert.notEqual(next.request,t.request);
  const reply=send(next);assert.equal(m.confirmReply(next,reply,true),true);assert.equal(db.prepare('SELECT sum(delta) n FROM society_receipts').get().n,-24);assert.equal(read().people.p.health,80);db.close();
 }finally{rmSync(dir,{recursive:true,force:true})}
});
test('unknown/noncommitted response needs fresh read and explicit same-ID retry; different role/hospital and late receipt do not cross',async()=>{
 const {make}=setup(),m=make(),s=fixture(),t=await m.begin(ctx,good);
 assert.equal(m.confirmReply(t,{error:'network'},true),false);assert.equal(m.retry(ctx,good),null);
 assert.equal(await m.confirmRead({...ctx,cid:'other'},own(s),good),'unknown');
 assert.equal(await m.confirmRead({...ctx,firm:16},own(s),good),'other-hospital');
 assert.equal(await m.confirmRead(ctx,own(s),good),'retry-ready');
 assert.equal(m.ready({...ctx,snapshot:{}}),false);assert.equal(m.ready({...ctx,scene:2}),false);
 const retry=m.retry(ctx,good);assert.equal(retry.request,t.request);assert.equal(m.retry(ctx,good),null);
 const result=service(s,retry.request);assert.equal(result.delta,-12);
 assert.equal(m.confirmReply(retry,{me:own(s),replay:false},false),false);
 const replay=service(s,retry.request);assert.equal(replay.delta,0);
 assert.equal(m.confirmReply(retry,{me:own(s),replay:true},true),true);assert.equal(m.read(ctx).state,'empty');
});
test('definitive original owner rejection unlocks only after own fresh receipt check; invalid/unknown response stays pending',async()=>{
 const {make,disable}=setup(),m=make(),s=fixture(),t=await m.begin(ctx,good);s.people.p.health=100;s.people.p.energy=100;
 assert.equal(service(s,t.request).reason,'care-not-needed');
 assert.equal(m.knownRejection(t,{error:'当前无需护理。 操作结果未确认'},true),false);
 assert.equal(m.knownRejection(t,{error:'当前无需护理。'},false),false);
 assert.equal(m.knownRejection(t,{error:'当前无需护理。'},true),true);
 assert.equal(m.read(ctx).state,'pending');assert.equal(await m.begin(ctx,good),null);
 assert.equal(await m.confirmRead(ctx,own(s),good),'rejected');assert.equal(m.read(ctx).state,'empty');
 assert.notEqual((await m.begin(ctx,good)).request,t.request);
 disable();assert.equal(await m.begin(ctx,good),null);
});
test('actual R838 inserted controls use existing sync body and suppress stale/duplicate without changing shared sync, sanitation or price',async()=>{
 assert.equal(candidate.after,'1ae87a6d3bbc84bf9bac5727761f862e310ecb8212b06a556930ef05c5d5be5d');
 const start=candidate.output.indexOf(' const formalCareRecovery='),end=candidate.output.indexOf(' function clinicCareReadout',start);
 const oldStart=host.indexOf('   const payload=command&&JSON.stringify(command)'),oldEnd=host.indexOf('   const readCity=city,readCrew=overviewCrew();',oldStart);
 const bodyLogic=host.slice(oldStart,oldEnd),support=candidate.output.slice(start,end);
 const {storage}=setup(),s=fixture(),requests=[],root={isConnected:true};
 const data={me:own(s),paused:false};const box={crypto:globalThis.crypto,TextEncoder,sessionStorage:storage(),requests,root,world63OwnerPlay:true,world63ReadOnly:false,busy:false,pending:null,
  data,tab:5,city:0,visualReturnPending:false,sceneWakePending:false,sceneAsleep:false,sessionRejected:false,visualReturnScope:ctx.scope,
  volunteerScope:()=>({scope:ctx.scope,cid:ctx.cid,generation:ctx.generation,scene:1,traffic:1}),volunteerCurrent:t=>t.scope===ctx.scope,dialog:{open:true,addEventListener:()=>{}},document:{hidden:false},roleGeneration:d=>d?.me?.generation,
  notice:{},render:()=>{},service:(id)=>service(s,id),own:()=>own(s),button:()=>{},el:()=>{}};
 vm.createContext(box);
 vm.runInContext(support+'\nasync function sync(command){'+bodyLogic+'\n requests.push(JSON.parse(pending.body)); busy=true;const r=service(JSON.parse(pending.body).request);await new Promise(resolve=>setTimeout(resolve,1));busy=false;pending=null;data={...data,me:own()};return {me:data.me,replay:r.replay};}\nglobalThis.submit=submitFormalCare;globalThis.context=careContext;',box);
 box.setTimeout=setTimeout;
 const ticket=box.context();await Promise.all([box.submit(ticket,root),box.submit(ticket,root)]);assert.equal(requests.length,1);assert.equal(s.people.p.health,45);
 root.isConnected=false;await box.submit(box.context(),root);assert.equal(requests.length,1);
 const oldSync=host.slice(host.indexOf(' async function sync(command){'),host.indexOf(' function open(c,k,index,section=1'));
 assert.ok(candidate.output.includes(oldSync));assert.ok(candidate.output.includes("action(row,'完成义务清洁','clinic',{firm:city*12+4,op:'clean-finish'});"));
});
