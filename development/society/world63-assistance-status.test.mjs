// Game only: the current person's own volunteer/professional support
// receipt is not a completed rescue. No hands-on event or external call.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {create,act} from './model.mjs';
import {guest,sandbox} from './preview.mjs';
import {readState,writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {incidentDialog} from '../../site/city2d-incident.js';

const now=1700000000000,origin='https://local-assistance-status.invalid';
const api='/api/world/world63/society';
const html=readFileSync(new URL('../../site/open-world.html',import.meta.url),'utf8');
const map=readFileSync(new URL('../../site/city2d-society.js',import.meta.url),'utf8');
for(const id of ['incident','incidentTitle','incidentBody','incidentClock','incidentArt','incidentChoices']){
 assert.ok(html.includes('id="'+id+'"'),'Uses the current original dialog: '+id);
}
assert.match(map,/incident\.observe\(data\)/);

async function readCurrentStates(t){
 const env=sandbox(),{db,XILE_DB}=env;t.after(()=>db.close());
 const members=await Promise.all([guest(db),guest(db),guest(db),guest(db)]);
 const state=create(now);
 for(const [i,user] of members.entries()){
  act(state,user.id,{type:'stride',run:false});
  const stage=i===3?'hospital':'driving';
  const report={city:0,station:0,dir:1,stage,number:i+1,start:now-3_000,arrival:now+6_000,due:now+30_000,detail:'原游戏留观记录'};
  if(i<2)report.aid=i+1;
  Object.assign(state.people[user.id],{cid:'local-assist-'+i,generation:1,incident:report});
 }
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now,motionMs:500,rate:0,paused:true,protocol:'world63-dual-phase-v1',revision:4})}});
 await XILE_DB.batch([XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(
  '','national-initial-world.formal.v1','initial-national-world',0,1,now-60_000),...writeState(XILE_DB,state,1)]);
 const before=await readState(XILE_DB);
 const endpoint=world63OwnerEntry({});
 const views=[];
 for(const user of members){
  const req=new Request(origin+api,{headers:{Origin:origin,Cookie:'__Host-xile_session='+user.token,'X-Xile-Map-Mode':'national-63'}});
  const res=await endpoint.fetch(req,env);assert.equal(res.status,200,res.status===200?undefined:await res.text());
  const view=await res.json();
  assert.equal(view.readOnly,true);assert.equal(view.paused,true);
  views.push(view);
 }
 assert.equal(new Set(views.map(v=>v.visualReturnScope)).size,members.length);
 assert.deepEqual(views.map(v=>v.life.report.aid),[1,2,undefined,undefined]);
 return {views,assertNoWrite:async()=>assert.deepEqual(await readState(XILE_DB),before)};
}
function renderView(view){
 const ctx=new Proxy({}, {get:(obj,k)=>k in obj?obj[k]:(k==='measureText'?()=>({width:9}):()=>{})});
 const node=()=>({hidden:true,textContent:'',dataset:{},children:[],
   setAttribute(){},removeAttribute(){},append(d){this.children.push(d)},replaceChildren(){this.children=[]},querySelectorAll(){return this.children}});
 const nodes=Object.fromEntries(['incident','incidentNote','incidentTitle','incidentBody','incidentClock','incidentArt','incidentChoices'].map(k=>[k,node()]));
 nodes.incidentArt.getContext=()=>ctx;
 const prev={document:globalThis.document,requestAnimationFrame:globalThis.requestAnimationFrame,cancelAnimationFrame:globalThis.cancelAnimationFrame};
 let actions=0;
 globalThis.document={getElementById:id=>nodes[id],createElement:()=>node(),body:{classList:{add(){},remove(){}}}};
 globalThis.requestAnimationFrame=()=>1;
 globalThis.cancelAnimationFrame=()=>{};
 try{
  incidentDialog(()=>{actions++},()=>{},()=>{}).observe(view);
  assert.equal(actions,0,'observing an existing case must not submit any action');
  return {title:nodes.incidentTitle.textContent,body:nodes.incidentBody.textContent,clock:nodes.incidentClock.textContent,
   actions:nodes.incidentChoices.children};
 }finally{for(const [k,v] of Object.entries(prev)){if(v===undefined)delete globalThis[k];else globalThis[k]=v}}
}

test('a paused volunteer receipt does not become confirmation of professional help or recovery',async t=>{
 const {views,assertNoWrite}=await readCurrentStates(t);
 const actual=renderView(views[0]);
 assert.equal(actual.clock,'世界时钟已暂停');
 assert.match(actual.body,/已有人协助工作人员，救助结果待确认/);
 assert.doesNotMatch(actual.body,/急救支援已到|专业支援已到场|已获救/);
 assert.ok(actual.actions.length&&actual.actions.every(b=>b.disabled));
 await assertNoWrite();
});

test('the original paused player view distinguishes professional arrival, no support, and hospital treatment',async t=>{
 const {views,assertNoWrite}=await readCurrentStates(t);
 const supported=renderView(views[1]),pending=renderView(views[2]),ward=renderView(views[3]);
 assert.match(supported.body,/专业支援已到场，救助结果待确认/);
 assert.doesNotMatch(supported.body,/已获救/);
 assert.doesNotMatch(pending.body,/支援已到场|已有人协助|已获救/);
 assert.match(ward.title,/治疗中/);assert.doesNotMatch(ward.body,/已获救|救助结果待确认/);
 assert.equal(ward.clock,'世界时钟已暂停');
 assert.equal(ward.actions.some(b=>b.textContent==='办理出院'),false);
 await assertNoWrite();
});
