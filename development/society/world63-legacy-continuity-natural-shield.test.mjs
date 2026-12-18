import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import societyWorker from './worker.mjs';
import {create,act} from './model.mjs';
import {guest,sandbox} from './preview.mjs';
import {readState,writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {bindSceneCondition} from '../../site/city2d-scene-condition.js';

const uiCode=readFileSync(new URL('../../site/city2d-incident.js',import.meta.url),'utf8');
const starter='export function incidentDialog(post,travel,clear){';
assert.equal(uiCode.split(starter).length,2);
const install=new Function('document','performance','requestAnimationFrame','cancelAnimationFrame','address','rect','text','cream',
 'const $=id=>document.getElementById(id);\n'+uiCode.slice(uiCode.indexOf(starter)).replace(/^export /,'')+'\nreturn incidentDialog;');

function mountIncident(view,post){
 const nodes=new Map(),sent=[];
 class E{
  constructor(kind){this.kind=kind;this.hidden=true;this.textContent='';this.children=[];this.dataset={};}
  setAttribute(k,v){this[k]=v}
  removeAttribute(k){delete this[k]}
  replaceChildren(...child){this.children=child}
  append(...child){this.children.push(...child)}
  getContext(){return {setTransform(){}}}
  querySelectorAll(kind){return this.children.filter(c=>c.kind===kind)}
 }
 const document={
  createElement:kind=>new E(kind),body:{classList:{add(){},remove(){}}},
  getElementById(key){if(!nodes.has(key))nodes.set(key,new E('default'));return nodes.get(key)}
 };
 let request;
 const dialog=install(document,{now:()=>0},()=>0,()=>{},()=>({name:'隔离预览场景'}),()=>{},()=>{},'')(
  cmd=>{sent.push(cmd);request=post(cmd)},()=>{},()=>{});
 dialog.observe(view);
 const options=()=>nodes.get('incidentChoices').children;
 return {options,sent,dialog,body:()=>nodes.get('incidentBody').textContent,
  async click(choice){
   const control=options().find(choice);
   assert.ok(control&&typeof control.onclick==='function');
   control.onclick();
   return request
  }};
}

function mountCondition(){
 const meters=['health','shield','protection'].map(name=>{
  const present={textContent:''};
  return {present,dataset:{vital:name},parentElement:{hidden:true,querySelector:()=>present}}
 });
 const injury={hidden:true,textContent:''};
 const panel={hidden:true,querySelectorAll:()=>meters,querySelector:()=>injury},bind=bindSceneCondition(panel);
 return {display:bind,shown:()=>meters.map(m=>m.present.textContent),injury}
}

const base=1700000000000,origin='https://xile-legacy-continuity.invalid';
const terminal={stage:'dead',number:12,city:0,start:base-100,detail:'隔离历史标记。'};
const fixtureProtection={key:'fictional-existing-protection',max:12,durability:4};

async function fixture(){
 const env=sandbox(),{db,XILE_DB}=env,app=world63OwnerEntry({});
 try{
  const a=await guest(db,2200),b=await guest(db,3300);
  Object.assign(env,{WORLD_CLOCK:{fetch:()=>Response.json({worldMs:base,rate:50,paused:false,revision:3})}});
  const formal={SOCIETY:'enabled',XILE_DB,WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
   WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json({worldMs:base,rate:1.5,paused:false,
    protocol:'world63-dual-phase-v1',revision:3,motionMs:1900})}};
  const state=create(base);
  for(const actor of [a,b])act(state,actor.id,{type:'stride',run:false});
  Object.assign(state.people[a.id],{display:'甲和',generation:2,cid:'fixture-existing-role',incident:{...terminal},health:14,fitness:50,
   bag:{0:3},vitals:{natural:3,protection:{...fixtureProtection}}});
  Object.assign(state.people[b.id],{display:'乙宁',generation:1,cid:'fixture-unrelated-role',bag:{1:7}});
  const seed=XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(
   '','national-initial-world.formal.v1','initial-national-world',0,1,base-60_000);
  await XILE_DB.batch([seed,...writeState(XILE_DB,state,1)]);
  async function send(cmd,mode='preview',actor=a){
   const live=mode==='formal',cookie=live?'__Host-xile_session=':'trial_id=';
   const r=new Request(origin+(live?'/api/world/world63/society':'/api/world/society'),{
    headers:{Origin:origin,'Content-Type':'application/json','X-Xile-Map-Mode':live?'national-63':'legacy',Cookie:cookie+actor.token},
    ...(cmd?{method:'POST',body:JSON.stringify({request:crypto.randomUUID(),...cmd})}:{})
   });
   const got=live?await app.fetch(r,formal):await societyWorker.fetch(r,env);
   return {status:got.status,body:await got.json()}
  }
  const balance=u=>db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(u.id).deposit;
  return {a,b,send,db,balance,head:()=>readState(XILE_DB)};
 }catch(e){db.close();throw e}
}

test('legacy newcomer button uses the original scope and the actual map HUD starts with a fresh natural shield',async()=>{
 const f=await fixture();
 try{
  const result=await f.send(),original=await f.head(),hud=mountCondition();
  assert.equal(result.status,200);
  hud.display(result.body.me.sceneCondition);
  assert.deepEqual(hud.shown(),['14/100','7/42','4/12']);
  const panel=mountIncident(result.body,cmd=>f.send(cmd));
  assert.match(panel.body(),/个人职位不会继承/);
  panel.options().find(x=>x.kind==='input').value='新角色甲';
  const changed=await panel.click(x=>x.textContent==='创建角色并继承');
  assert.equal(changed.status,200);
  assert.equal(changed.body.life.name,'新角色甲');
  assert.equal(changed.body.life.generation,3);
  assert.deepEqual(Object.keys(panel.sent[0]).sort(),['choice','heir','name','number','stage','type']);
  panel.dialog.observe(changed.body);
  hud.display(changed.body.me.sceneCondition);
  assert.deepEqual(hud.shown(),['100/100','34/42','4/12']);
  assert.equal(hud.injury.hidden,true);
  const current=await f.head();
  assert.deepEqual(current.state.people[f.a.id].bag,original.state.people[f.a.id].bag);
  assert.deepEqual(current.state.people[f.a.id].vitals.protection,fixtureProtection);
  assert.deepEqual(current.state.people[f.b.id],original.state.people[f.b.id]);
  assert.deepEqual(current.state.firms,original.state.firms);
  assert.deepEqual([f.balance(f.a),f.balance(f.b)],[2200,3300]);
 }finally{f.db.close()}
});

test('legacy named family option acts only within the same existing account and cannot select another owned character',async()=>{
 const f=await fixture();
 try{
  const initial=await f.send(),prior=await f.head();
  const foreign=await f.send({type:'continueLife',stage:terminal.stage,number:terminal.number,heir:f.b.id});
  assert.equal(foreign.status,409);
  assert.deepEqual(await f.head(),prior);
  const dialog=mountIncident(initial.body,cmd=>f.send(cmd));
  const first=initial.body.life.family[0],resolved=await dialog.click(x=>x.textContent==='由'+first.kin+' '+first.name+' 继承');
  assert.equal(resolved.status,200);
  assert.equal(dialog.sent[0].heir,0);
  assert.ok(!Object.hasOwn(dialog.sent[0],'actor'));
  assert.equal(resolved.body.life.name,first.name);
  assert.deepEqual(resolved.body.me.sceneCondition.shield,{value:34,max:42});
  const current=await f.head();
  assert.deepEqual(Object.keys(current.state.people).sort(),Object.keys(prior.state.people).sort());
  assert.deepEqual(current.state.people[f.b.id],prior.state.people[f.b.id]);
  assert.deepEqual(current.state.people[f.a.id].vitals.protection,fixtureProtection);
  assert.deepEqual([f.balance(f.a),f.balance(f.b)],[2200,3300]);
 }finally{f.db.close()}
});

test('the production-shaped nonlethal gate still shows only history and rejects any lifecycle transition',async()=>{
 const f=await fixture();
 try{
  const prior=await f.head(),r=await f.send(undefined,'formal');
  assert.equal(r.status,200);
  assert.equal(r.body.worldLifePolicy.mortality,'disabled');
  const panel=mountIncident(r.body,()=>{assert.fail('no formal lifecycle action was authorized')});
  assert.match(panel.body(),/开发期暂停角色接续/);
  assert.deepEqual(panel.options(),[]);
  const blocked=await f.send({type:'continueLife',stage:terminal.stage,number:terminal.number,heir:'new',name:'新角色甲'},'formal');
  assert.equal(blocked.status,409);
  assert.match(blocked.body.error,/暂停角色死亡与接续/);
  assert.deepEqual(await f.head(),prior);
 }finally{f.db.close()}
});

test('another ordinary fixture session cannot claim a different player lifecycle event',async()=>{
 const f=await fixture();
 try{
  const prior=await f.head(),unrelated=await f.send(undefined,'preview',f.b);
  assert.equal(unrelated.status,200);
  assert.equal(unrelated.body.life.name,'乙宁');
  assert.equal(unrelated.body.life.report,undefined);
  const rejected=await f.send({type:'continueLife',stage:terminal.stage,number:terminal.number,
   heir:'new',name:'新角色乙'},'preview',f.b);
  assert.equal(rejected.status,409);
  assert.match(rejected.body.error,/事件已更新/);
  assert.deepEqual(await f.head(),prior);
  assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM society_receipts WHERE actor=?').get(f.b.id).n,0);
 }finally{f.db.close()}
});
