import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {gzipSync} from 'node:zlib';
import {create} from '../development/society/model.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
import {hash} from '../development/society/worker.mjs';
import {dualPhaseV1} from '../development/society/world-clock-contract.mjs';
import {visualReturnMemory} from '../site/city2d-visual-return.js';

const origin='https://two-clients.invalid',api='/api/world/world63/society',at=1_760_000_000_000;
const tokens={desktop:'synthetic-desktop-session',mobile:'synthetic-mobile-session',other:'synthetic-different-session'};
const account='fixture-same-user',other='fixture-distinct-user';
const ownEquipmentKey='private-equipped-fixture-marker',otherEquipmentKey='private-distinct-fixture-marker';
const fromSite=path=>readFileSync(new URL('../site/'+path,import.meta.url),'utf8');

async function authorizedReadOnlyFixture(){
 const sessions=new Map(await Promise.all(Object.entries(tokens).map(async ([kind,token])=>
  [await hash(token),kind==='other'?other:account])));
 const state=create(at);
 state.people[account]={...newBlankPlayer(),cid:'fixture-current-role',generation:2,fitness:100,health:79,energy:64,
  vitals:{natural:32,protection:{key:ownEquipmentKey,max:12,durability:0}},
  sceneHazard:{testOnly:'unpublished-fixture-condition-history'}};
 state.people[other]={...newBlankPlayer(),cid:'fixture-different-role',generation:5,fitness:50,health:35,energy:45,
  vitals:{natural:18,protection:{key:otherEquipmentKey,max:10,durability:9}}};
 const body=JSON.stringify(state),version=4,queries=[];
 const record=fn=>({bind(...args){return {first:async()=>fn(...args),all:async()=>({results:fn(...args)})}}});
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:async()=>Response.json({worldMs:at,motionMs:2000,paused:false,rate:1.5,protocol:dualPhaseV1,revision:21})},
  XILE_DB:{
   batch(){assert.fail('the two-client condition check may not submit a database batch')},
   prepare(sql){
    queries.push(sql);
    assert.match(sql,/^\s*SELECT\b/i,'the official condition feed in this test may only read');
    if(sql.includes('FROM sessions s JOIN users'))return record(digest=>{
     const uid=sessions.get(digest);
     return uid?{user_id:uid}:null
    });
    if(sql.includes('u.id AS uid, b.deposit, b.frozen, w.version'))return record(uid=>{
     assert.ok([account,other].includes(uid));
     return {uid,deposit:null,frozen:null,version,processed_ms:at,law_revision:0}
    });
    if(sql.includes('FROM society_world UNION ALL SELECT revision'))return {all:async()=>({results:[{version,body}]})};
    if(sql.includes('SELECT delta,world_ms FROM society_receipts'))return record((uid,maxVersion)=>{
     assert.ok([account,other].includes(uid));assert.equal(maxVersion,version);return [];
    });
    if(sql.includes('FROM society_receipts')&&sql.includes('request_id'))return {first:async()=>({
     request_id:'national-initial-world.formal.v2',command:'initial-national-world',world_ms:at-1000
    })};
    assert.fail('Unexpected fixture read: '+sql)
   }
  }};
 const scripts=Object.fromEntries(['city2d.js','city2d-scene-condition.js'].map(name=>['/'+name,gzipSync(fromSite(name)).toString('base64')]));
 const app=world63OwnerEntry(scripts);
 function get(path,token,platform){
  const headers={'X-Xile-Map-Mode':'national-63','User-Agent':platform};
  if(token)headers.Cookie='__Host-xile_session='+token;
  return app.fetch(new Request(origin+path,{headers,method:'GET'}),env)
 }
 return {get,queries,sessions,version};
}

function isolatedClient({bindSceneCondition,bindWornProtection,privateRecoveryReadout,sceneReadoutAllowed}){
 const scope=visualReturnMemory({storage:()=>({getItem:()=>null}),walkable:()=>true});
 const rows=Object.fromEntries(['health','shield','protection'].map(vital=>{
  const count={textContent:''},parentElement={hidden:true,querySelector:()=>count};
  return [vital,{meter:{dataset:{vital},value:0,max:100,parentElement},count}]
 }));
 const injury={hidden:true,textContent:''},panel={hidden:true,querySelectorAll:()=>Object.values(rows).map(r=>r.meter),querySelector:()=>injury};
 const outfit={hidden:true,textContent:''};
 const hud=bindSceneCondition(panel),worn=bindWornProtection(outfit);
 function draw(view,{hidden=false,rejected=false}={}){
  if(!hidden&&!rejected)scope.observe(view?.visualReturnScope);
  const visible=scope.matches(view?.visualReturnScope)&&sceneReadoutAllowed({hidden,formal:true,scope:view?.visualReturnScope,rejected});
  hud(visible?view?.me?.sceneCondition:null);
  if(visible)worn.update(view,view.visualReturnScope);else worn.clear();
  return {health:rows.health.count.textContent,shield:rows.shield.count.textContent,protection:rows.protection.count.textContent,
   injury:injury.textContent,hudHidden:panel.hidden,outfit:outfit.textContent,summary:visible?privateRecoveryReadout(view.me):''}
 }
 return {draw};
}

test('independent desktop and mobile authentications agree at the same read-only condition snapshot, and never share another account’s state',async()=>{
 const f=await authorizedReadOnlyFixture();
 const desktop='synthetic-desktop',mobile='synthetic-android';
 const read=async(token,agent)=>{
  const response=await f.get(api,token,agent);
  assert.equal(response.status,200);
  assert.equal(response.headers.get('Cache-Control'),'private, no-store');
  assert.equal(response.headers.get('Vary'),'Cookie');
  return response.json()
 };
 const [mapScript,desktopView,mobileView,otherView]=await Promise.all([
  f.get('/world63-assets/city2d.js?v=fixture',tokens.desktop,desktop),read(tokens.desktop,desktop),
  read(tokens.mobile,mobile),read(tokens.other,mobile)
 ]);
 assert.equal(mapScript.status,200);
 const path=(await mapScript.text()).match(/import \{[^}]*\bbindSceneCondition\b[^}]*\} from ['"]([^'"]+)['"]/)?.[1];
 assert.ok(path);
 const url=new URL(path,origin+'/world63-assets/city2d.js');
 assert.equal(url.pathname,'/world63-assets/city2d-scene-condition.js');
 const moduleScript=await f.get(url.pathname+url.search,tokens.mobile,mobile);
 assert.equal(moduleScript.status,200);
 const display=await import('data:text/javascript;base64,'+Buffer.from(await moduleScript.text()).toString('base64'));
 assert.equal(desktopView.worldVersion,f.version);assert.equal(mobileView.worldVersion,f.version);
 assert.equal(desktopView.visualReturnScope,mobileView.visualReturnScope);
 assert.notEqual(desktopView.visualReturnScope,otherView.visualReturnScope);
 assert.deepEqual(desktopView.me.sceneCondition,mobileView.me.sceneCondition);
 for(const v of [desktopView,mobileView,otherView]){
  assert.equal(v.me.vitals,undefined);assert.equal(v.me.sceneHazard,undefined);
  assert.ok(!JSON.stringify(v).includes(ownEquipmentKey)&&!JSON.stringify(v).includes(otherEquipmentKey));
 }
 const a=isolatedClient(display),b=isolatedClient(display),c=isolatedClient(display);
 const expected={health:'79/100',shield:'32/52',protection:'0/12',injury:'轻伤',hudHidden:false,
  outfit:'已穿戴防具 · 耐久 0/12 · 已耗尽，不再提供额外护盾',summary:'生命 79/100（轻伤） · 护盾 32/52 · 体力 64/100'};
 const withheld={health:'',shield:'',protection:'',injury:'',hudHidden:true,outfit:'',summary:''};
 assert.deepEqual(a.draw(desktopView),expected);assert.deepEqual(b.draw(mobileView),expected);
 assert.deepEqual(b.draw(mobileView,{hidden:true}),withheld);assert.deepEqual(a.draw(desktopView),expected);
 assert.deepEqual(b.draw(mobileView),expected);
 assert.equal(c.draw(otherView).health,'35/100','an independent, correctly authenticated third client can only see its own view');
 assert.deepEqual(b.draw(otherView),withheld,'a different authenticated scope requires its own map admission');
 assert.deepEqual(b.draw(mobileView),withheld,'the earlier personal response cannot unlock that client');
 assert.deepEqual(a.draw(desktopView),expected);
 assert.equal((await f.get(api,null,mobile)).status,401);
 assert.ok(f.queries.length>0&&f.queries.every(q=>/^\s*SELECT\b/i.test(q)));
});
