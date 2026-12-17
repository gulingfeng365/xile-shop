import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
import {installWorld63Phone} from '../site/city2d-pocket.js';
import {coreX,coreY} from '../site/city2d-grid.js';

const origin='https://phone-integration.invalid',user='synthetic-own-game-role',at=1_760_000_000_000;
const worldURL='/api/world/world63/society',ownURL=worldURL+'?feed=own-call-receipt',mapURL=worldURL+'?feed=police';
const initialPosition={room:'street',x:coreX+10,y:coreY+10};
const nextTurn=()=>new Promise(resolve=>setImmediate(resolve));
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r});return {resolve,promise}};
async function until(condition,reason){
 for(let i=0;i<60;i++){if(condition())return;await nextTurn()}
 assert.fail(reason)
}

function officialFixture(){
 const savedCall={at:at-500,kind:'help',number:7,location:initialPosition};
 const state={now:at,people:{[user]:{generation:1,policeCall:savedCall}},
  firms:Array.from({length:63*12},(_,id)=>({city:Math.floor(id/12),sector:id%12}))};
 let version=1,where=initialPosition,hold=null;
 const requests=[],db={prepare(sql){
  assert.doesNotMatch(sql,/^\s*(?:INSERT|UPDATE|DELETE|REPLACE)\b/i);
  const record=fn=>({first:async()=>fn(),bind(...args){return {first:async()=>fn(...args)}}});
  if(sql.includes('FROM sessions s JOIN users'))return record(hash=>{
   assert.match(hash,/^[a-f0-9]{64}$/);return {user_id:user}
  });
  if(sql.includes('u.id AS uid, b.deposit, b.frozen, w.version'))return record(uid=>{
   assert.equal(uid,user);return {uid:user,deposit:null,frozen:null,version,processed_ms:at,law_revision:0}
  });
  if(sql.includes("FROM society_world UNION ALL SELECT revision"))return{all:async()=>({
   results:[{version,body:JSON.stringify(state)}]
  })};
  if(sql.includes('FROM society_receipts')&&sql.includes('request_id'))return record(()=>({
   request_id:'national-initial-world.formal.v2',command:'initial-national-world',world_ms:at-1000
  }));
  if(sql.includes('WITH player(body)'))return record(uid=>{
   assert.equal(uid,user);return {kind:'object',generation_type:'integer',generation:1}
  });
  if(sql.includes('SELECT room,x,y,alias FROM society_presence'))return record(uid=>{
   assert.equal(uid,user);return {...where,alias:'synthetic-avatar'}
  });
  assert.fail('Unexpected SQL: '+sql)
 }};
 const entry=world63OwnerEntry({}),env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
  WORLD63_DUAL_PHASE:'cutover-v1',XILE_DB:db,
  WORLD_CLOCK:{fetch:async()=>Response.json({worldMs:at,motionMs:2000,paused:false,rate:1.5,
   protocol:'world63-dual-phase-v1',revision:21})}};
 const read=async(path,options={})=>{
  assert.equal(options.method??'GET','GET');
  requests.push(path);
  if(path==='/api/world/society?feed=police')return Response.json({paused:false,atScene:false,reports:[],invitations:[],statutes:[],revision:1});
  assert.ok([mapURL,ownURL,ownURL+'&view=scope'].includes(path),'do not contact anything outside the game fixture');
  const response=await entry.fetch(new Request(origin+path,{headers:{...options.headers,'X-Xile-Map-Mode':'national-63',
   Cookie:'__Host-xile_session=synthetic-role-only'}}),env);
  assert.equal(response.status,200);
  if(hold&&path===ownURL+'&view=scope'){
   const gate=hold;hold=null;gate.arrived.resolve();await gate.release.promise
  }
  return response
 };
 return {read,requests,
  pauseScope:()=>{const gate={arrived:deferred(),release:deferred()};hold=gate;return gate},
  completeAndMove(){
   // A new authorized saved snapshot, not a simulated report, dispatch, or phone call.
   version++;where={...initialPosition,room:'fictional-hall:2'};
   savedCall.review={actor:'synthetic-recorded-reviewer',at:at-200,until:at-200+180000,finishedAt:at-50}
  }
 };
}

function fakeDOM(){
 const ids=new Map(),events={};
 class Element{
  constructor(){this.children=[];this.handlers={};this.attrs={};this.hidden=false;this.textContent='';this.value='';this.open=false}
  setAttribute(key,value){this.attrs[key]=String(value);if(key==='id')ids.set(value,this)}
  append(...children){this.children.push(...children)}
  replaceChildren(...children){this.children=children}
  addEventListener(key,fn){(this.handlers[key]??=[]).push(fn)}
  emit(key,more={}){for(const fn of this.handlers[key]??[])fn({preventDefault(){},...more})}
  showModal(){this.open=true}
  close(){if(this.open){this.open=false;this.emit('close')}}
  querySelector(selector){return selector==='span'?(this.stubSpan??=new Element()):null}
 }
 const html=readFileSync(new URL('../site/phone.html',import.meta.url),'utf8');
 for(const match of html.matchAll(/\bid="(phone-[^"]+)"/g)){
  if(!ids.has(match[1]))ids.set(match[1],new Element())
 }
 const document={hidden:false,hasFocus:()=>true,createElement:()=>new Element(),
  getElementById:id=>ids.get(id),querySelectorAll:()=>[],addEventListener(){}};
 const window={setInterval:()=>1,clearInterval(){},
  addEventListener(type,fn){(events[type]??=[]).push(fn)},
  emit(type,data){for(const f of events[type]??[])f(data)}};
 return {document,window,Element,by:id=>ids.get(id),click:id=>ids.get(id).emit('click')};
}

test('map → standalone → lock/unlock → map: the same role sees the same new receipt and never the delayed old text',async t=>{
 const server=officialFixture(),dom=fakeDOM();
 const snapshot={document:globalThis.document,window:globalThis.window,location:globalThis.location,
  localStorage:globalThis.localStorage,fetch:globalThis.fetch};
 Object.assign(globalThis,{document:dom.document,window:dom.window,location:{origin,search:'?app=police'},
  localStorage:{getItem:()=>null},fetch:server.read});
 t.after(()=>{
  dom.window.emit('pagehide',{persisted:true});
  for(const [key,value] of Object.entries(snapshot))if(value===undefined)delete globalThis[key];else globalThis[key]=value;
 });
 const scope=(await (await server.read(ownURL+'&view=scope')).json()).actorScope;
 assert.match(scope,/^[a-f0-9]{64}$/);
 const link=new dom.Element(),dialog=new dom.Element(),button=(text,onclick)=>Object.assign(new dom.Element(),{textContent:text,onclick});
 installWorld63Phone({link,dialog,button,scope:()=>scope,fetchDesk:async()=> (await server.read(mapURL)).json(),
  submit:()=>assert.fail('map receipt must not submit a command'),
  refreshPosition:()=>assert.fail('map receipt must not write presence')});
 link.emit('click');
 const map=dom.by('world63PoliceReceipt');
 await until(()=>map.textContent.includes('待核实'),'map did not show the original own receipt');
 const original=map.textContent;
 assert.match(original,/仍在提交点附近/);
 dialog.close();assert.equal(map.textContent,'');
 await import('../site/phone.js');
 const standalone=dom.by('phone-own-call-result');
 assert.ok(standalone,'the actual standalone page must contain its private receipt panel');
 await until(()=>standalone.textContent===original,'the independent handset did not match the map');
 assert.equal(standalone.hidden,false);

 const delayed=server.pauseScope();
 dom.click('phone-own-call-refresh');
 await delayed.arrived.promise;
 dom.click('phone-power');
 assert.equal(dom.by('phone-lock-view').hidden,false);
 assert.equal(standalone.hidden,true);assert.equal(standalone.textContent,'');
 server.completeAndMove();
 dom.click('phone-unlock');
 assert.equal(dom.by('phone-police-view').hidden,false);
 await until(()=>standalone.textContent.includes('已完成来电初核，未派警'),'unlock did not read the new authoritative receipt');
 const after=standalone.textContent;
 assert.match(after,/不在提交点附近/);
 delayed.release.resolve();await nextTurn();
 assert.equal(standalone.textContent,after,'the old locked receipt must not replace the fresh confirmation');

 link.emit('click');await until(()=>map.textContent===after,'returning to the map did not show the same current receipt');
 assert.equal(map.hidden,false);
 assert.equal((await (await server.read(ownURL+'&view=scope')).json()).actorScope,scope);
 assert.equal(server.requests.filter(x=>x===mapURL).length,2);
 assert.ok(!server.requests.some(x=>/^https?:/.test(x)));
});
