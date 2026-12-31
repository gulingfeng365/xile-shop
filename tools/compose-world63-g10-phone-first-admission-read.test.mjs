import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {composePhoneFirstRead,hostHash} from './compose-world63-g10-phone-first-admission-read.mjs';
const source=readFileSync(process.env.XILE_PHONE_HOST,'utf8');
const composed=composePhoneFirstRead(source);
const extract=s=>s.slice(s.indexOf('export const mapPoliceReasons='),s.indexOf('// Only disclosure and UI focus.')).replaceAll('export const','const').replaceAll('export function','function');
const tick=()=>new Promise(r=>setImmediate(r));
function deferred(){let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve}}
const initial={paused:false,atScene:false,revision:1};
function fixture(s,initialScope=null){
 const requests=[],posted=[],where=[],ids=new Map();
 let scope=initialScope;
 const node=(tag,textContent='')=>Object.assign(new EventTarget(),{tag,textContent,children:[],disabled:false,hidden:false,
  setAttribute(k,v){if(k==='id'){ids.set(v,this);this.id=v}},
  append(...items){this.children.push(...items)},replaceChildren(...items){this.children=items},click(){if(!this.disabled)this.dispatchEvent(new Event('click',{cancelable:true}))}
 });
 const link=node('a'),dialog=Object.assign(node('dialog'),{id:'streetPhoneDialog',open:false,showModal(){this.open=true},close(){this.open=false;this.dispatchEvent(new Event('close'))}});
 const button=(label,fn)=>{const b=node('button',label);b.addEventListener('click',fn);return b};
 const fetchDesk=()=>{const d=deferred();requests.push(d);return d.promise};
 const refreshPosition=async()=>{where.push('refresh');return true};
 const submit=async c=>{posted.push(c);return {me:{}}};
 const ctx={document:{createElement:node},setTimeout,clearTimeout,cityNames:['合成城市'],link,dialog,button,scope:()=>scope,fetchDesk,refreshPosition,submit};
 vm.createContext(ctx);vm.runInContext(extract(s)+'\nconst submitPolice=createMapPoliceSubmission({scope,refreshPosition,submit});\nconst reconcile=installWorld63Phone({link,dialog,scope,submit,refreshPosition,fetchDesk,button,submitPolice});',ctx);
 const el=id=>ids.get(id),change=s=>{scope=s;vm.runInContext('reconcile()',ctx)};
 const choices=()=>el('world63PoliceReasons').children;
 return {dialog,link,el,change,requests,posted,where,choices,check:()=>vm.runInContext('reconcile()',ctx),resolve:(i,v=initial)=>requests[i].resolve(v)};
}
test('actual old R838 null admission opens a permanently disabled phone even after real scope arrives',async()=>{
 const f=fixture(source);f.link.click();
 assert.equal(f.dialog.open,true);assert.equal(f.requests.length,0);
 f.change('synthetic-role-a');f.check();await tick();
 assert.equal(f.requests.length,0);assert.ok(f.choices().every(b=>b.disabled));
 assert.match(f.el('world63PoliceStatus').textContent,/登录并进入/);assert.equal(f.posted.length,0);
});
test('new first-open waits, reads once after accepted role and never auto-posts',async()=>{
 const f=fixture(composed.output);f.link.click();
 assert.equal(f.requests.length,0);assert.match(f.el('world63PoliceStatus').textContent,/等待确认/);
 f.check();f.check();assert.equal(f.requests.length,0);
 f.change('synthetic-role-a');f.check();f.check();assert.equal(f.requests.length,1);
 assert.ok(f.choices().every(b=>b.disabled));f.resolve(0);await tick();
 assert.ok(f.choices().every(b=>!b.disabled));assert.equal(f.posted.length,0);assert.equal(f.where.length,0);
 f.check();assert.equal(f.requests.length,1);
});
test('already admitted phone retains explicit single legitimate synthetic call flow',async()=>{
 const f=fixture(composed.output,'synthetic-role-a');f.link.click();assert.equal(f.requests.length,1);
 f.resolve(0);await tick();f.choices()[2].click();f.choices()[2].click();await tick();
 assert.equal(f.posted.length,1);assert.equal(f.posted[0].op,'call');assert.equal(f.posted[0].kind,'help');
 assert.equal(f.where.length,1);assert.equal(f.requests.length,2);
 f.resolve(1,{...initial,call:{at:1,reason:'请求协助',status:'awaiting-review',locationAttached:true}});await tick();
 assert.match(f.el('world63PoliceReceipt').textContent,/已记录/);assert.equal(f.posted.length,1);
});
test('unbound close stays closed; bound role change/loss closes and ignores stale read; explicit reopen reads own role',async()=>{
 const f=fixture(composed.output);f.link.click();f.dialog.close();f.change('synthetic-role-a');
 assert.equal(f.requests.length,0);assert.equal(f.dialog.open,false);
 f.link.click();assert.equal(f.requests.length,1);f.change('synthetic-role-b');assert.equal(f.dialog.open,false);
 f.resolve(0,{...initial,call:{at:1,reason:'请求协助',status:'awaiting-review',locationAttached:true}});await tick();
 assert.equal(f.el('world63PoliceReceipt').textContent,'');assert.equal(f.posted.length,0);
 f.link.click();assert.equal(f.requests.length,2);f.resolve(1);await tick();f.change(null);
 assert.equal(f.dialog.open,false);f.change('synthetic-role-c');assert.equal(f.requests.length,2);
});
test('verified role but unavailable or paused response gives reason and no submission',async()=>{
 const f=fixture(composed.output,'synthetic-role-a');f.link.click();f.resolve(0,null);await tick();
 assert.match(f.el('world63PoliceStatus').textContent,/暂不可用/);assert.ok(f.choices().every(b=>b.disabled));assert.equal(f.posted.length,0);
 f.dialog.close();f.link.click();f.resolve(1,{...initial,paused:true});await tick();
 assert.match(f.el('world63PoliceStatus').textContent,/已暂停/);assert.ok(f.choices().every(b=>b.disabled));assert.equal(f.posted.length,0);
});
test('exact host pin and unchanged submit/owner logic',()=>{
 assert.equal(composed.before,hostHash);assert.equal(composed.after,'e7aff076c4bffa3b2c54fd30034de4c9da823a0984103e5d13499e9451c80b4f');
 const span=s=>s.slice(s.indexOf('export function createMapPoliceSubmission'),s.indexOf('export function installWorld63Phone'));
 assert.equal(span(source),span(composed.output));assert.throws(()=>composePhoneFirstRead(source+'\n'),/wrong verified/);
});
