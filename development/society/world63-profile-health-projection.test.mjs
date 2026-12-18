import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {create,act} from './model.mjs';
import {guest,sandbox} from './preview.mjs';
import {readState,writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {bindSceneCondition} from '../../site/city2d-scene-condition.js';

const root=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
const code=root('site/city2d-society.js');
const pre=JSON.parse(root('development/release/r136-profile-health-projection-preflight.json'));
const {old,next}=pre.hunks[0];
assert.equal(code.split(next).length,2);
const baseline=code.replace(next,old);
function card(source,data,{owner=true,readOnly=false}={}){
 const begin=source.indexOf('   if(data.life){\n    const life=data.life');
 const end=source.indexOf('    const family=el(box,',begin);
 assert.ok(begin>=0&&end>begin);
 return new Function('data','world63OwnerPlay','world63ReadOnly',
  "let title;const me=data.me,card=(name,body)=>(title={name,body}),showProfile=()=>{};"+
  source.slice(begin,end)+"\n}return title;")(data,owner,readOnly);
}
function worldMeter(){
 const count={textContent:''},label={hidden:true,querySelector:()=>count};
 const meter={dataset:{vital:'health'},parentElement:label,max:100,value:0};
 const pane={hidden:true,querySelectorAll:()=>[meter]};
 const draw=bindSceneCondition(pane);
 return p=>{draw(p.me.sceneCondition);return {visible:!label.hidden,value:count.textContent}}
}
const time=1700000000000;
async function fixture(t){
 const env=sandbox(),app=world63OwnerEntry({}),{db,XILE_DB}=env;t.after(()=>db.close());
 const player=await guest(db),world=create(time);
 act(world,player.id,{type:'stride',run:false});
 Object.assign(world.people[player.id],{cid:'fixture-old-health-save-role',generation:2,health:null});
 const init=XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(
  '','national-initial-world.formal.v1','initial-national-world',0,1,time-60_000);
 await XILE_DB.batch([init,...writeState(XILE_DB,world,1)]);
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:time,motionMs:1900,rate:1.5,paused:false,
   protocol:'world63-dual-phase-v1',revision:3})}});
 const get=async()=>{
  const r=await app.fetch(new Request('https://fixture-ordinary-empty-health.invalid/api/world/world63/society',{
   headers:{Cookie:'__Host-xile_session='+player.token,'X-Xile-Map-Mode':'national-63'}
  }),env);
  assert.equal(r.status,200);assert.match(r.headers.get('Cache-Control'),/no-store/);return r.json()
 };
 const head=()=>readState(XILE_DB);
 return {get,head,player,count:()=>db.prepare('SELECT count(*) AS n FROM society_receipts WHERE actor=?').get(player.id).n,
  async seedHealth(value){
   // A simulated imported old save at the same account, character and world.
   // Not a clinic, combat, game write request or production state.
   const {state,version,previous}=await head();
   state.people[player.id].health=value;
   await XILE_DB.batch(writeState(XILE_DB,state,version+1,previous));
   return version+1
  }};
}
test('same ordinary authenticated profile does not report healthy 100 for explicit unknown health; valid zero still reads zero',async t=>{
 const f=await fixture(t),hud=worldMeter(),first=await f.get();
 assert.equal(first.readOnly,true);assert.equal(first.life.health,100);
 assert.equal(first.me.sceneCondition.health,null);
 assert.deepEqual(hud(first),{visible:false,value:''});
 assert.match(card(baseline,first).body,/健康 100/,'old card contradicts the explicit current projection');
 assert.match(card(code,first).body,/健康 未确认/);
 assert.match(card(code,first,{owner:false,readOnly:true}).body,/健康 未确认/);
 assert.match(card(code,first,{owner:false}).body,/健康 100/,'same behavior for the existing preview-only branch');
 assert.equal((await f.head()).state.people[f.player.id].health,null,'reading did not heal the stored character');
 for(const [seed,expected,known] of [[0,'0',true],['fixture-malformed','未确认',false],[87,'87',true]]){
  const version=await f.seedHealth(seed),snapshot=await f.get();
  assert.equal(snapshot.me.cid,first.me.cid);assert.equal(snapshot.me.generation,first.me.generation);
  assert.equal(snapshot.visualReturnScope,first.visualReturnScope);
  assert.match(card(code,snapshot).body,new RegExp('健康 '+expected+' · 体力'));
  assert.deepEqual(hud(snapshot),{visible:known,value:known?expected+'/100':''});
  assert.equal((await f.head()).version,version);assert.equal((await f.head()).state.people[f.player.id].health,seed)
 }
 assert.equal(f.count(),0);
});
