import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {sandbox,guest} from '../development/society/preview.mjs';
import {create,view} from '../development/society/model.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import {writeState} from '../development/society/storage.mjs';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
import {sceneCondition} from '../development/society/player-scene-condition.mjs';
const md=readFileSync(process.env.LAKE_PUBLIC_CLIENT??new URL('../site/city2d.js',import.meta.url),'utf8');
const pickup=(from,to)=>{
 const start=md.indexOf(from),end=md.indexOf(to,start+1);
 assert.ok(start>=0&&end>start);
 return md.slice(start,end);
};
const runHUD=Function('society','footing','shoreAssist','available',[
 'const controls={},$=id=>controls[id]??={},canAssistShore=()=>available;',
 pickup('function currentLakeCondition(){','let shoreAssist=null;'),
 pickup('function showLakeStatus(footing){','function steer('),
 'showLakeStatus(footing);return controls;'
].join('\n'));
const worldMs=1700000000000,clock={worldMs,rate:1.5,paused:false,revision:3,offsetMinutes:480,protocol:'world63-dual-phase-v1',motionMs:33000000000};
const local='https://lake-readout.invalid',app=world63OwnerEntry({});
const digest=db=>createHash('sha256').update(JSON.stringify(
 ['society_world','society_entities','bank_accounts','society_receipts','society_presence'].map(
 t=>db.prepare('SELECT * FROM '+t+' ORDER BY rowid').all()))).digest('hex');
function fixture(cid,generation=2){
 const rescue={cid,generation,kind:'water',stage:'assisted-return',at:worldMs-1};
 return {...newBlankPlayer(),cid,generation,health:1,sceneHazard:{cid,generation,processedAt:worldMs,rescue},
  lakeExposure:{cid,generation,at:rescue.at,sequence:5,rescue:rescue.stage}};
}
test('a current owner GET yields only the verified assisted-return enum, and the map respects session and role checks',async t=>{
 const env=sandbox(),{db,XILE_DB}=env;t.after(()=>db.close());
 assert.equal(db.prepare('PRAGMA database_list').get().file,'');
 const own=await guest(db),other=await guest(db),s=create(worldMs);
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 s.people[own.id]=fixture('fixture-owner');s.people[other.id]={...newBlankPlayer(),cid:'fixture-other',generation:2,
  waterRescue:{cid:'former-life',generation:1,sequence:377,kind:'water',stage:'assisted-return'}};
 XILE_DB.batch([XILE_DB.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").bind(worldMs),...writeState(XILE_DB,s,7)]);
 const before=digest(db);
 const read=async who=>{
  const headers={origin:local,'X-Xile-Map-Mode':'national-63',...(who?{cookie:'__Host-xile_session='+who.token}:{})};
  const r=await app.fetch(new Request(local+'/api/world/world63/society?crew=0',{headers}),env);
  const data=await r.json();assert.equal(r.status,who?200:401,data.error);
  return data;
 };
 const data=await read(own),viewer=await read(other),denied=await read(null);
 assert.equal(denied.me,undefined);
 assert.equal(viewer.me.sceneCondition.waterRescue,undefined);
 assert.equal(Object.hasOwn(viewer.me,'waterRescue'),false);
 assert.ok(!JSON.stringify(viewer.me).includes('former-life'));
 assert.equal(data.me.sceneCondition.waterRescue,'assisted-return');
 for(const key of ['waterRescue','sceneHazard','lakeExposure'])assert.equal(Object.hasOwn(data.me,key),false);
 for(const key of ['cid','generation','at','rescue','sequence'])assert.equal(Object.hasOwn(data.me.sceneCondition,key),false);
 const hud=(options={})=>runHUD({
  tradeSnapshot:()=>options.snapshot??data,
  sessionRejected:()=>options.rejected===true,
  visualReturnScope:()=>options.stale?viewer.visualReturnScope:data.visualReturnScope
 },options.dry?null:{kind:'deep'},options.moving,options.available!==false);
 assert.equal(hud().world63LakeStatus.textContent,'体力不支 · 请使用辅助回岸');
 assert.equal(hud({moving:true}).world63LakeStatus.textContent,'体力不支 · 正在辅助回岸');
 assert.equal(hud({moving:true}).world63LakeAssist.textContent,'取消辅助');
 assert.equal(hud({available:false}).world63LakeAssist.disabled,true);
 assert.equal(hud({dry:true}).world63Lake.hidden,true);
 for(const opts of [{snapshot:viewer},{stale:true},{rejected:true},{snapshot:{...data,readOnly:false}}])
  assert.doesNotMatch(hud(opts).world63LakeStatus.textContent,/体力不支/);
 assert.equal(digest(db),before);t.diagnostic('3 GETs, five unchanged tables, no outbound requests or writes');
});
test('legacy top-level rescue records from a previous role cannot escape through the owner view',()=>{
 const s=create(worldMs),p=fixture('new-life');
 const legacy={cid:'old-life',generation:1,kind:'water',stage:'assisted-return',at:worldMs-1,sequence:7};
 p.sceneHazard={...p.sceneHazard,rescue:legacy};p.lakeExposure={...legacy};p.waterRescue=legacy;
 s.people.demo=p;
 const a=view(s,'demo',[0]).me;
 assert.equal(a.sceneCondition.waterRescue,undefined);
 assert.equal(Object.hasOwn(a,'waterRescue'),false);
 assert.equal(Object.hasOwn(a,'lakeExposure'),false);
 assert.equal(Object.hasOwn(a,'sceneHazard'),false);
 assert.equal(s.people.demo.waterRescue,legacy);
});
test('role and committed time checks reject wrong-life, future, deceased or already healed markers',()=>{
 const p=fixture('valid-life'),r=p.sceneHazard.rescue;
 const read=(q,owner=true)=>sceneCondition(q,worldMs,owner).waterRescue;
 assert.equal(read(p),'assisted-return');assert.equal(read(p,false),undefined);
 for(const edit of [{cid:'next'},{generation:3},{health:50},{lifeStatus:'deceased'},{incident:{stage:'dead'}},{deceased:true},
  {sceneHazard:{...p.sceneHazard,rescue:{...r,at:worldMs+1}}},{sceneHazard:{...p.sceneHazard,rescue:{...r,cid:'unrelated'}}},
  {sceneHazard:undefined}])assert.equal(read({...p,...edit}),undefined);
});
