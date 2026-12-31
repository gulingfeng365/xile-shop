import assert from 'node:assert/strict';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../development/society/world63-academic-vocational-panel.mjs',import.meta.url),'utf8').replace('export function','function');
const flush=()=>new Promise(r=>setImmediate(r));
const pilot=(next='teacher-start')=>({ok:true,formal:false,scope:'isolated-nonplayer-v1',title:'职业实训',minutes:30,phase:'open',teacherMetres:0,doors:0,learnerMetres:0,learnerFrames:0,learnerArrived:false,intervals:0,paid:0,school:100,graded:null,next});
const complete={...pilot(null),phase:'complete',status:'paid',intervals:24,paid:18,wallet:18,school:82,settlements:1};
function fixture(){
 const window=new EventTarget(),document=new EventTarget(),dialog=new EventTarget(),calls=[];let active=true;
 class El{constructor(tag){this.tag=tag;this.children=[];this.style={};this.textContent='';this.isConnected=true}
 setAttribute(){}append(...xs){this.children.push(...xs)}replaceChildren(...xs){this.children=xs}closest(){return dialog}remove(){this.isConnected=false}}
 const container=new El('div');document.createElement=tag=>new El(tag);document.hidden=false;document.querySelector=()=>true;
 const fetch=(url,init)=>new Promise(resolve=>calls.push({url,init,method:init.method??'GET',reply:(v,status=200)=>resolve(Response.json({pilot:v},{status}))}));
 const mount=runInNewContext(source+'\nmountVocationalCampusPanel',{document,window,fetch,AbortController,crypto});const p=mount(container,{isActive:()=>active}),root=p.root;
 return {p,root,calls,dialog,hide(v){document.hidden=v;document.dispatchEvent(new Event('visibilitychange'))},deactivate(){active=false},texts:()=>root.children.map(x=>x.textContent).join(' '),pick:tag=>root.children.find(x=>x.tag===tag),async reply(i,v,status){calls[i].reply(v,status);await flush()}};
}
test('fixed single campus route, no selectable index and wrong campus rejected',async()=>{const x=fixture();assert.equal(x.calls[0].url,'/api/world/world63/pop-campus-vocational');assert(!x.pick('select'));await x.reply(0,{...pilot(),title:'小学'});assert.doesNotMatch(x.texts(),/小学|已付/);assert.equal(x.pick('button').textContent,'重新核对');x.pick('button').onclick();await x.reply(1,pilot());assert.match(x.texts(),/职业实训/);const old=x.pick('button');old.onclick();old.onclick();assert.deepEqual(x.calls.map(r=>r.method),['GET','GET','POST']);assert(x.calls.every(r=>r.url==='/api/world/world63/pop-campus-vocational'));assert.deepEqual(Object.keys(JSON.parse(x.calls[2].init.body)).sort(),['action','requestId'])});
test('action backgrounded, stale reply discarded and visible resumes only GET',async()=>{const x=fixture();await x.reply(0,pilot());x.pick('button').onclick();x.hide(true);assert(x.calls[1].init.signal.aborted);x.hide(false);assert.deepEqual(x.calls.map(r=>r.method),['GET','POST','GET']);await x.reply(2,complete);await x.reply(1,pilot());assert.match(x.texts(),/本独立班次完成/);assert.equal(x.calls.length,3)});
test('unconfirmed selection never automatically replays; explicit retry only reads',async()=>{const x=fixture();await x.reply(0,{...pilot('answer'),question:{title:'题目',choices:['甲','乙']}});const act=x.pick('button');act.onclick();act.onclick();assert.equal(JSON.parse(x.calls[1].init.body).selection,'answer-0');await x.reply(1,{},401);x.pick('button').onclick();assert.deepEqual(x.calls.map(r=>r.method),['GET','POST','GET']);await x.reply(2,pilot())});
test('wrong scope, unpaid or partial response cannot present completion',async()=>{for(const bad of [{...complete,formal:true},{...complete,status:'held'},{...complete,settlements:0},{...complete,intervals:23},{...complete,wallet:0},{...complete,title:'高中'}]){const x=fixture();await x.reply(0,bad);assert.doesNotMatch(x.texts(),/本独立班次完成|已付/);x.pick('button').onclick();await x.reply(1,complete);assert.match(x.texts(),/本独立班次完成/)}});
test('host revocation or close cancels request and cannot revive disposed mount',async()=>{for(const close of [x=>x.dialog.dispatchEvent(new Event('close')),x=>{x.deactivate();x.p.remove()}]){const x=fixture();const old=x.calls[0];close(x);assert(old.init.signal.aborted);await x.reply(0,pilot());x.hide(true);x.hide(false);assert.equal(x.calls.length,1);assert.doesNotMatch(x.texts(),/职业实训|已付/)}});

import {gateSource} from './compose-world63-g10-vocational-campus.mjs';
test('default-off, wrong flag, alias, wrong owner and malformed path stay hidden before archived runtime import',async()=>{
 const gate=runInNewContext(gateSource+'\n({page:campusVocationalPageEnabled,run:runCampusVocational})',{URL,Response,Request});
 const db={prepare(){},batch(){}},base={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_POP_CAMPUS_TEAM_ACTIVE:'isolated-nonplayer-v1',WORLD63_POP_CAMPUS_TEAM_UID:'owner',POP_CAMPUS_TEAM_4_DB:db,XILE_DB:{prepare(){}},WORLD_CLOCK:{fetch(){}}};
 const page=new URL('https://example.invalid/open-world?pop-campus-vocational=1'),api=new Request('https://example.invalid/api/world/world63/pop-campus-vocational');
 let imports=0;const load=()=>{imports++;throw Error('must stay hidden')};
 for(const bad of [{...base,POP_CAMPUS_TEAM_4_DB:null},{...base,WORLD63_POP_CAMPUS_TEAM_ACTIVE:'off'},{...base,other:db},{...base,XILE_DB:db}]){
  assert.equal(gate.page(page,bad,'owner'),false);assert.equal((await gate.run(api,bad,()=> 'owner',load)).status,404);
 }
 assert.equal(gate.page(page,base,'guest'),false);assert.equal(gate.page(new URL(page+'&pop-pilot=1'),base,'owner'),false);
 assert.equal((await gate.run(api,base,()=> 'guest',load)).status,404);assert.equal((await gate.run(new Request(api.url+'?campus=4'),base,()=> 'owner',load)).status,404);assert.equal(imports,0);
});
