// Actual extracted source fixture: no game, account, API/ticket or browser.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SourceTextModule} from 'node:vm';
import {stage,specification} from './stage-r1264-metro-fare-unverified-display.mjs';
const files=process.argv.slice(2),names=Object.keys(specification);
if(files.length!==names.length)throw Error('pass the four exact R1264 leaves in specification order');
const original=new Map(names.map((name,i)=>[name,readFileSync(files[i],'utf8')])),out=stage(original);
for(const name of names){new SourceTextModule(original.get(name));new SourceTextModule(out.leaves.get(name))}
const metro=names[0],old=original.get(metro),next=out.leaves.get(metro);
function extract(s){const i=s.indexOf('  function actions() {'),j=s.indexOf('  return freeze({',i);assert(i>=0&&j>i);return s.slice(i,j)}
const make=s=>new Function('env','const {mirror,linked,inflight,canAlightIntent,expired,groundConflict,metered,currentFare}=env;'+extract(s)+';return actions();');
const before=make(old),after=make(next);
function verify(metered,fare,options={}){
 const source=[{id:'board',label:'上车 · 东06',disabled:options.doorClosed??false},{id:'wait',label:'候车',disabled:false},{id:'alight',label:'下车',disabled:false},{id:'exit',label:'出站',disabled:false},{id:'transfer:next',label:'换乘',disabled:false},{id:'passage',label:'地下通道',disabled:false},{id:'transfer:denied',label:'未许可接驳',disabled:false}];
 const env={mirror:{actions:()=>source},linked:new Set(['transfer:next']),inflight:options.busy??false,canAlightIntent:()=>options.alight??false,expired:options.expired??false,groundConflict:options.conflict??false,metered,currentFare:()=>fare};
 const a=before(env),b=after(env);
 assert.deepEqual(b.map(x=>[x.id,x.disabled]),a.map(x=>[x.id,x.disabled]),'no gate change');
 for(let i=0;i<a.length;i++){
   const p=a[i],q=b[i];assert.equal(q.label,!metered&&['wait','board'].includes(p.id)?p.label+' · 票价未核实':p.label);
 }
 assert.deepEqual(source[0],{id:'board',label:'上车 · 东06',disabled:options.doorClosed??false},'no original action mutation');
 return b;
}
const unknown=verify(false,null);assert.equal(unknown[0].label,'上车 · 东06 · 票价未核实');
for(const opts of [{doorClosed:true},{busy:true},{busy:true,alight:true},{expired:true},{conflict:true}])verify(false,null,opts);
const zero=verify(true,{payable:true,offer:'verified',amount:0});assert(zero[0].label.endsWith('免付'));
const paid=verify(true,{payable:true,offer:'verified',amount:1});assert(paid[0].label.endsWith('1 币'));
for(const fare of [null,{payable:false,notice:'游戏存款不足。'},{payable:true,amount:1}])assert(verify(true,fare)[0].disabled);
assert.equal(after({mirror:{actions:()=>[{id:'exit',label:'出站',disabled:false}]},linked:new Set(),inflight:false,canAlightIntent:()=>false,expired:false,groundConflict:false,metered:false,currentFare:()=>null})[0].label,'出站');
const actionTail=s=>s.slice(s.indexOf('    act:async (id,approval)=>'),s.indexOf('    acknowledge:'));
assert.equal(actionTail(old),actionTail(next),'byte-identical original act and approval logic');
console.log('12 actual extracted presentation cases; eligibility, source objects, original act and payment semantics identical; four exact original/candidate full source syntax/inverse');
