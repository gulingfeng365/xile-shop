import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {composeFormalCareRecovery,createFormalCareRecovery} from './compose-world63-g10-formal-clinic-care-recovery.mjs';
import {performFormalClinicCare,viewFormalClinicReceipts} from '../development/society/world63-formal-clinic.mjs';
const host=readFileSync(process.env.XILE_CARE_HOST_R849??process.env.XILE_CARE_HOST,'utf8'),sha=s=>createHash('sha256').update(s).digest('hex');
const pin='d177396e343c0e3e5a27262b76c7c0f70226b2db3229360846ab16239f391407';assert.equal(sha(host),pin);
const candidate=composeFormalCareRecovery(host,pin);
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
test('actual R849 inserted controls use existing sync body and suppress stale/duplicate without changing shared sync, sanitation or price',async()=>{
 assert.equal(candidate.after,'450c86a3eed3c43e0fe30155bbbef092a606fb5ac07a444185fa1375188c8e76');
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
