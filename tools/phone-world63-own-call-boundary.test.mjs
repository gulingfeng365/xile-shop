import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {setTimeout as sleep} from 'node:timers/promises';
import {create} from '../development/society/model.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import {observeCase} from '../development/society/statutes.mjs';
import {hash} from '../development/society/worker.mjs';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
import {world63CutoverRouter} from '../development/society/world63-cutover-router.mjs';
import {dualPhaseV1} from '../development/society/world-clock-contract.mjs';

const at=1762512345000,origin='https://in-game-handset-fixture.invalid',api='/api/world/world63/society';
const ownURL=api+'?feed=own-call-receipt', scopeURL=ownURL+'&view=scope', mapURL=api+'?feed=police';
const first='fixture-ordinary-caller',other='fixture-other-caller',newPlayer='fixture-unenrolled';
const locationAtCall={room:'street',x:1200,y:1700};
const mainCall=Object.freeze({at:at-2000,kind:'property',status:'awaiting-review',location:locationAtCall});

async function official(){
 const tokens={[first]:'fixture-own-sid',[other]:'fixture-other-sid',[newPlayer]:'fixture-unenrolled-sid'};
 const identities=new Map(await Promise.all(Object.entries(tokens).map(async([id,token])=>[await hash(token),id])));
 const s=create(at);
 s.people[first]={...newBlankPlayer(),cid:'fictional-first',generation:1,policeCall:mainCall};
 s.people[other]={...newBlankPlayer(),cid:'fictional-other',generation:2};
 const nearby=observeCase(s,other,{...locationAtCall,alias:'fixture-observed-alias'},'theft','局部虚构叙述');
 const localIndex=[];
 const single=fn=>({bind(...args){return {first:async()=>fn(...args),all:async()=>({results:fn(...args)})}}});
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',XILE_OWNER_UID:'an-unrelated-fixture-admin',
  WORLD_CLOCK:{fetch:async()=>Response.json({worldMs:at,motionMs:9100,paused:false,rate:1.5,protocol:dualPhaseV1,revision:3})},
  XILE_DB:{
   batch(){assert.fail('read-only handset must not write the game world')},
   prepare(sql){
    assert.match(sql,/^\s*(?:SELECT|WITH)\b/,'only authorized read-side state access');
    if(sql.includes('FROM sessions s JOIN users'))return single(digest=>{
     const user_id=identities.get(digest);return user_id?{user_id}:null
    });
    if(sql.includes('u.id AS uid, b.deposit, b.frozen, w.version'))return single(uid=>({
     uid,deposit:null,frozen:null,version:4,processed_ms:at,law_revision:0
    }));
    if(sql.includes('FROM society_world UNION ALL SELECT revision'))return {all:async()=>({
     results:[{version:4,body:JSON.stringify(s)}]
    })};
    if(sql.includes('SELECT room,x,y,alias FROM society_presence'))return single(uid=>{
     localIndex.push(uid);
     return uid===first?{...locationAtCall,alias:'fixture-own-live-alias'}:null
    });
    if(sql.includes('WITH player(body) AS'))return single(uid=>s.people[uid]?{
     kind:'object',generation_type:'integer',generation:s.people[uid].generation
    }:null);
    if(sql.includes('command,world_ms FROM society_receipts'))return {first:async()=>({
     request_id:'national-initial-world.formal.v2',command:'initial-national-world',world_ms:at-1000
    })};
    if(sql.includes('SELECT delta,world_ms FROM society_receipts'))return single(()=>[]);
    assert.fail('unexpected authorized read: '+sql)
   }
  }
 };
 const cutover=world63CutoverRouter(world63OwnerEntry({}));
 return {nearby,localIndex,get:(who,path,method='GET')=>{
  const h={'X-Xile-Map-Mode':'national-63'};
  if(tokens[who])h.Cookie='__Host-xile_session='+tokens[who];
  return cutover.fetch(new Request(origin+path,{headers:h,method}),env)
 }};
}

test('same ordinary account: formal map can read nearby observations; independent phone can only read its saved receipt',async()=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const f=await official(),map=await (await f.get(first,mapURL)).json();
 assert.equal(map.atScene,true);
 assert.ok(map.reports.some(x=>x.number===f.nearby),'the game map has an existing in-scene observation to report');
 const count=f.localIndex.length;
 const receipt=await f.get(first,ownURL);
 assert.equal(receipt.status,200);
 assert.equal(receipt.headers.get('Cache-Control'),'private, no-store');assert.equal(receipt.headers.get('Vary'),'Cookie');
 const a=await receipt.json();
 assert.equal(a.source,'world63-own-call-receipt');assert.equal(a.access,'read-only');
 assert.equal(a.status,'ready');assert.match(a.actorScope,/^[a-f0-9]{64}$/);
 assert.deepEqual(a.call,map.call);assert.deepEqual(a.call,{at:mainCall.at,reason:'财物纠纷',status:'awaiting-review',locationAttached:true});
 assert.deepEqual(Object.keys(a).sort(),['access','actorScope','call','paused','source','status']);
 assert.equal(f.localIndex.length,count,'the standalone caller read does not use recent map coordinates as current presence');
 assert.equal((await (await f.get(first,scopeURL)).json()).actorScope,a.actorScope);
 const b=await (await f.get(other,ownURL)).json();assert.notEqual(b.actorScope,a.actorScope);assert.equal(b.call,null);
 const missing=await (await f.get(newPlayer,ownURL)).json();assert.equal(missing.status,'new-player');assert.equal(missing.actorScope,undefined);
 assert.equal((await (await f.get(newPlayer,scopeURL)).json()).actorScope,null);
 assert.equal((await f.get(null,ownURL)).status,401);
 assert.equal((await f.get(first,ownURL,'POST')).status,405,'a private receipt URL cannot become a submission entry point');
});

function fakeDOM(){
 const html=readFileSync(new URL('../site/phone.html',import.meta.url),'utf8'),ids=new Map(),events={};
 class El{
  constructor(){this.children=[];this.listeners={};this.hidden=false;this.textContent='';this.value=''}
  setAttribute(key,value){this[key]=value}
  append(...args){this.children.push(...args)}
  replaceChildren(...args){this.children=args}
  addEventListener(type,callback){(this.listeners[type]??=[]).push(callback)}
  emit(type){for(const fn of this.listeners[type]??[])fn({preventDefault(){}})}
  querySelector(selector){return selector==='span'?(this.span??=new El()):null}
 }
 for(const item of html.matchAll(/\bid="(phone-[^"]+)"/g))if(!ids.has(item[1]))ids.set(item[1],new El());
 const doc={hidden:false,hasFocus:()=>true,getElementById:id=>ids.get(id),querySelectorAll:()=>[],
  createElement:()=>new El(),addEventListener(){}};
 const win={setInterval:()=>1,clearInterval(){},addEventListener(type,fn){(events[type]??=[]).push(fn);},
  emit(type,data){for(const fn of events[type]??[])fn(data)}};
 return {html,doc,win,by:id=>ids.get('phone-'+id),click:id=>ids.get('phone-'+id).emit('click')};
}
const deferred=()=>{let resolve;return {promise:new Promise(r=>{resolve=r}),get resolve(){return resolve}}};
async function until(check){
 for(let i=0;i<200;i++){if(check())return;await sleep(5)}
 assert.fail('the ordinary handset never showed the expected read-only state')
}
test('the standalone page never reads or posts nearby reports even with a recent game position; account switches hide the old receipt',async t=>{
 const f=await official(),dom=fakeDOM(),requests=[],scopeWait=deferred(),releaseScope=deferred();
 let actor=first,hold=true;
 const fetcher=async(url,opts)=>{
  assert.ok([ownURL,scopeURL].includes(url));assert.equal(opts.method,undefined);
  assert.equal(opts.cache,'no-store');assert.equal(opts.credentials,'same-origin');
  requests.push(url);
  if(url===scopeURL&&hold){hold=false;scopeWait.resolve();await releaseScope.promise;}
  return f.get(actor,url)
 };
 const bindings={document:dom.doc,window:dom.win,location:{origin,search:'?app=police'},
  localStorage:{getItem:()=>null},fetch:fetcher};
 const original=Object.fromEntries(Object.keys(bindings).map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
 t.after(()=>{dom.win.emit('pagehide',{persisted:true});for(const [k,d] of Object.entries(original)){
  if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k]
 }});
 for(const [k,v] of Object.entries(bindings))Object.defineProperty(globalThis,k,{configurable:true,writable:true,value:v});
 await import('../site/phone.js');
 assert.match(dom.html,/type="module" src="\/phone\.js\?/);
 assert.doesNotMatch(dom.html,/\bid="phone-police-(events|refresh)"/);
 assert.match(dom.html,/href="\/open-world" target="_top">回到开放世界/);
 const result=dom.by('own-call-result'),status=dom.by('own-call-status');
 await scopeWait.promise;
 assert.ok(result.hidden);assert.equal(result.textContent,'');
 actor=other;releaseScope.resolve();
 await until(()=>status.textContent.includes('角色或登录状态已变化'));
 assert.ok(result.hidden);assert.equal(result.textContent,'');
 dom.click('own-call-refresh');
 await until(()=>status.textContent.includes('暂无你的正式接警回执'));
 assert.ok(result.hidden);
 actor=first;dom.click('own-call-refresh');
 await until(()=>result.textContent.includes('已附游戏内位置（提交时）'));
 assert.equal(result.hidden,false);assert.doesNotMatch(result.textContent,/当前位置|局部虚构叙述|1200|1700/);
 dom.click('power');assert.ok(result.hidden);assert.equal(result.textContent,'');
 assert.deepEqual(requests,[ownURL,scopeURL,ownURL,scopeURL,ownURL,scopeURL]);
 assert.deepEqual(f.localIndex,[],'even an active map record never supplies a reporting context to the standalone page');
});
