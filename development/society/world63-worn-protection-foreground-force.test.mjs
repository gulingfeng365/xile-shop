// Existing backpack foreground handlers + shared state reader + real
// authenticated ordinary-game Worker and HUD, no network or production roles.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {setImmediate as tick} from 'node:timers/promises';
import {create,act} from './model.mjs';
import {guest,sandbox} from './preview.mjs';
import {readState,writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {bindSceneCondition,bindWornProtection} from '../../site/city2d-scene-condition.js';
import {createOwnerEquipmentRead} from '../../site/city2d-owner-equipment-refresh.js';

const site=p=>readFileSync(new URL('../../site/'+p,import.meta.url),'utf8');
const map=site('city2d.js'),society=site('city2d-society.js'),pocket=site('city2d-pocket.js'),html=site('open-world.html');
const api='/api/world/world63/society',origin='https://fixture-plain-wardrobe.invalid',now=1700000000000;
function exact(src,re){const a=[...src.matchAll(re)];assert.equal(a.length,1,re.toString());return a[0][0]}
const adapter=exact(map,/^ refreshOwnerEquipment:.*,$/gm);
const ownerRead=exact(society,/^ function refreshOwnerEquipment\(force=false\)\{\n[^}]+\}/gm);
const bind=exact(map,/^const updateSceneCondition=bindSceneCondition\(\$\('world63Condition'\)\);$/gm);
const draw=exact(map,/^  updateSceneCondition\(society\?\.tradeSnapshot\(\)\?\.me\?\.sceneCondition\);$/gm);
function cut(src,a,b){const i=src.indexOf(a),j=src.indexOf(b,i+1);assert.ok(i>=0&&j>i);return src.slice(i,j)}
const life=cut(pocket," document.addEventListener('visibilitychange',()=>{\n   if(document.hidden){clearNotebook();wornProtection.suspend(state())}",
 "\n }\n open.onclick=()=>");
const openSource=cut(pocket,' open.onclick=()=>{\n  clear();',"\n for(const [item,name,hint]");

async function world(t,durability){
 const env=sandbox(),{db,XILE_DB}=env;t.after(()=>db.close());
 const player=await guest(db),other=await guest(db),s=create(now);
 for(const u of [player,other])act(s,u.id,{type:'stride',run:false});
 Object.assign(s.people[player.id],{cid:'fixture-ordinary-worn-role',generation:2,fitness:50,health:74,
  vitals:{natural:14,protection:{key:'fixture-no-real-armour',max:18,durability}}});
 Object.assign(s.people[other.id],{cid:'fixture-other-ordinary-role',generation:1,fitness:50,health:92,vitals:{natural:9}});
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now,motionMs:2400,rate:1.5,paused:false,
   protocol:'world63-dual-phase-v1',revision:4})}});
 await XILE_DB.batch([XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(
  '','national-initial-world.formal.v1','initial-national-world',0,1,now-60_000),...writeState(XILE_DB,s,1)]);
 const app=world63OwnerEntry({});
 let count=0;
 async function read(u){
  count++;
  const result=await app.fetch(new Request(origin+api,{headers:{Origin:origin,'X-Xile-Map-Mode':'national-63',
   ...u&&{Cookie:'__Host-xile_session='+u.token}}}),env);
  assert.match(result.headers.get('Cache-Control'),/no-store/);
  return {status:result.status,data:await result.json()}
 }
 return {player,other,read,count:()=>count,head:()=>readState(XILE_DB),
  ledger:()=>db.prepare('SELECT user_id,deposit FROM bank_accounts ORDER BY user_id').all()}
}

async function mounted(f){
 const row={hidden:true,textContent:''},worn=bindWornProtection(row),panel={hidden:true},meters=[];
 assert.match(html,/<canvas id="game"\s/);
 for(const [,key,max] of exact(html,/<section hidden id="world63Condition"[\s\S]+?<\/section>/gm).matchAll(/data-vital="(health|shield|protection)" min="0" max="(\d+)"/g)){
  const count={textContent:''},p={hidden:true,querySelector:()=>count};meters.push({count,element:{dataset:{vital:key},max:Number(max),value:0,parentElement:p}})
 }
 assert.equal(meters.length,3);panel.querySelectorAll=()=>meters.map(x=>x.element);
 let actor=f.player,data,scope,pending=Promise.resolve(),busy=false;
 const accepted=await f.read(actor);assert.equal(accepted.status,200);data=accepted.data;scope=data.visualReturnScope;
 assert.ok(!data.me.lease&&!data.ownerEquipment?.length);
 const doc={hidden:false,handlers:new Map(),addEventListener(k,cb){this.handlers.set(k,cb)}};
 const win={handlers:new Map(),addEventListener(k,cb){this.handlers.set(k,cb)}};
 const dialog={open:false,showModal(){this.open=true}},button={};
 const stamp=2000,perf={now:()=>stamp+100};
 const ownerEquipmentRead=createOwnerEquipmentRead({ready:()=>!busy,read:async()=>{
  const result=await(pending=f.read(actor));
  if(result.status===200){data=result.data;scope=data.visualReturnScope}
  else{data=null;scope=null}
  return result.data
 }});
 const owner=new Function('world63OwnerPlay','performance','ownerEquipmentRead','stamp',
  'let ownerEquipmentLastRead=stamp;\n'+ownerRead+'\nreturn {refreshOwnerEquipment};')(true,perf,ownerEquipmentRead,stamp);
 const refresh=new Function('society','return ({'+adapter+'}).refreshOwnerEquipment;')(owner);
 const render=()=>{
  if(dialog.open)worn.update(data,doc.hidden?null:scope);
  redraw();
 };
 const redraw=new Function('bindSceneCondition','$','society',bind+'\nreturn ()=>{'+draw+'};')(
  bindSceneCondition,id=>id==='world63Condition'?panel:null,{tradeSnapshot:()=>data});
 const clear=()=>worn.clear(),noop=()=>{};
 new Function('document','window','clearNotebook','wornProtection','state','dialog','clearOfficial','renderMapBag','refreshShelf','refreshOwnerEquipment','load','ownerCollection',life)(
  doc,win,noop,worn,()=>data,dialog,clear,render,noop,refresh,true,{clear:noop});
 new Function('open','official','clear','dialog','renderMapBag','refreshShelf','refreshOwnerEquipment',openSource)(
  button,true,noop,dialog,render,noop,refresh);
 return {row,dialog,render,scope:()=>scope,open:()=>button.onclick(),data:()=>data,
  value:()=>{const {element,count}=meters.find(x=>x.element.dataset.vital==='protection');return element.parentElement.hidden?null:count.textContent},
  as:u=>{actor=u},event:(kind,args)=>win.handlers.get(kind)(args),
  visible:()=>doc.handlers.get('visibilitychange')(),busy:value=>{busy=value},
  pump:()=>ownerEquipmentRead.pump(),wait:async()=>{await pending;await tick();render()}};
}

test('original persisted backpack resume forwards force through the real map adapter, coalesces one same-role GET, and shows the HUD durability',async t=>{
 const f=await world(t,7),p=await mounted(f),head=await f.head(),funds=f.ledger();
 const scope=p.scope();p.open();await p.wait();assert.equal(f.count(),1,'ordinary open remains throttled at 100ms');
 assert.equal(p.value(),'7/18');assert.equal(p.row.textContent,'已穿戴防具 · 耐久 7/18');
 p.event('pagehide');assert.equal(p.row.hidden,true);
 p.busy(true);p.event('pageshow',{persisted:true});p.visible();
 assert.equal(f.count(),1,'cannot bypass another read');assert.equal(p.row.hidden,true);
 p.busy(false);assert.equal(p.pump(),true,'first broken boundary: existing force must queue original shared GET');
 await p.wait();assert.equal(f.count(),2);assert.equal(p.scope(),scope);
 assert.equal(p.value(),'7/18');assert.equal(p.row.textContent,'已穿戴防具 · 耐久 7/18');
 const after=await f.head();assert.equal(after.version,head.version);
 assert.deepEqual(after.state.people[f.player.id],head.state.people[f.player.id]);assert.deepEqual(f.ledger(),funds);
});

test('real zero stays zero while known; an observed different ordinary identity without gear only clears the original display',async t=>{
 const f=await world(t,0),p=await mounted(f);p.open();await p.wait();
 assert.equal(p.value(),'0/18');assert.match(p.row.textContent,/耐久 0\/18 · 已耗尽/);
 const role=p.scope();p.event('pagehide');assert.equal(p.row.hidden,true);
 p.as(f.other);p.event('pageshow',{persisted:true});await p.wait();
 assert.equal(f.count(),2);assert.notEqual(p.scope(),role);assert.equal(p.data().me.sceneCondition.protection,undefined);
 assert.equal(p.value(),null);assert.equal(p.row.hidden,true);assert.equal(p.row.textContent,'');
});
