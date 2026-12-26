import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {guest,sandbox} from '../development/society/preview.mjs';
import {create,act} from '../development/society/model.mjs';
import {writeState} from '../development/society/storage.mjs';
import {generatedAdmissionAuthority as A,describeGeneratedAdmissionApproval,activateGeneratedAdmission} from '../development/society/world63-pop-formal-generated-admission.mjs';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';import {wards} from '../site/city2d-atlas.js';
import {blocker} from '../site/city2d-geometry.js';import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {playerProfile} from '../site/city2d-avatar.js';
const DAY=86400000,epochAt=1700000000000,epochId='national-initial-world.formal.v2',now=Math.ceil((epochAt+28800000)/DAY)*DAY-28800000+8*3600000,version=7;
test('compiled source owner worker signed HTTP real registered scene read, methods, authorization, assets',async t=>{
 const env=sandbox();t.after(()=>env.db.close());const {db}=env,{id,token}=await guest(db);const path='https://fixture.invalid/api/world/world63/society?feed=formal-local-scene';
 db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify({now,format:2}));
 db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epochId,'initial-national-world',0,2,epochAt);
 const state=create(now);state.labour={};state.seeking={};act(state,id,{type:'shop',firm:6,price:18});const cid='fixture-actual-player-cid';Object.assign(state.people[id],{cid,generation:1});
 env.XILE_DB.batch(writeState(env.XILE_DB,state,version));
 for(const f of ['world63-pop-formal-durable-candidate.sql','world63-pop-formal-generated-admission-candidate.sql'])db.exec(readFileSync(new URL('../development/society/'+f,import.meta.url),'utf8'));
 db.prepare('INSERT INTO society_pop_registry_meta(epoch_id,epoch_at,baseline_sha,baseline_population) VALUES(?,?,?,25000000)').run(epochId,epochAt,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6');
 const q={epochId,epochAt,worldVersion:version,operatorUid:id,approvalId:'fixture-world-600k'},p=await describeGeneratedAdmissionApproval(env.XILE_DB,q,A);assert.equal(p.generated,600000);
 db.prepare('INSERT INTO society_pop_generated_approvals(epoch_id,epoch_at,approval_id,operator_uid,world_version,plan_json,plan_hash,collision_sweep_sha) VALUES(?,?,?,?,?,?,?,?)').run(epochId,epochAt,q.approvalId,id,version,p.planJson,p.planHash,'a'.repeat(64));
 assert.equal((await activateGeneratedAdmission(env.XILE_DB,{...q,planHash:p.planHash},A)).ok,true);
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now+1000,rate:50,revision:2})}});
 const app=globalThis.exactSceneWorker;assert.ok(app?.fetch,'exact packed Worker loaded');
 const signed=(url=path,method='GET',auth=true,map=true,body)=>app.fetch(new Request(url,{method,headers:{...(auth?{Cookie:'__Host-xile_session='+token}:{}),...(map?{'X-Xile-Map-Mode':'national-63'}:{}),...(body?{'Origin':'https://fixture.invalid','Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})}),env,{waitUntil(){}});
 assert.equal((await signed(path,'POST')).status,405);assert.equal((await signed(path,'GET',false)).status,401);assert.equal((await signed(path,'GET',true,false)).status,403);assert.equal((await signed(path+'&x=0')).status,400);
 const w=expand(region(simulate(0)),0,()=>{});let result=null,visPosition;
 const write=db.prepare("INSERT INTO society_presence VALUES(?,?,?,?,?,?,?) ON CONFLICT(actor) DO UPDATE SET x=excluded.x,y=excluded.y,seen=excluded.seen");
 const outfit=db.prepare('INSERT INTO society_outfits VALUES(?,?)');outfit.run(id,JSON.stringify({avatar:playerProfile(id,state.people[id].avatar,1,now),onlineSince:now}));
 for(const ward of wards.filter(x=>x.city===0).slice(0,16)){
  const base=[ward.i*width+420,originY(ward.j)+220];let pt;for(const dx of [0,40,-40,80,-80,120,-120])for(const dy of [0,30,-30,60,-60,100,-100]){
   const c=[base[0]+dx,base[1]+dy];if(!pt&&!blocker('street',c[0],c[1],w,true)&&pedestrianRoadPlace(w.at(...c),...c)!=='road')pt=c}
  if(!pt)continue;
  const post=await signed('https://fixture.invalid/api/world/world63/society/presence','POST',true,true,{room:'street',x:pt[0],y:pt[1],vehicle:false});const pj=await post.json();assert.equal(post.status,200,JSON.stringify(pj));assert.equal(typeof pj.alias,'string');assert.equal(db.prepare('SELECT room FROM society_presence WHERE actor=?').get(id).room,'street');
  const before=db.prepare('SELECT total_changes() n').get().n,res=await signed(),j=await res.json();
  assert.equal(res.status,200,JSON.stringify(j));assert.equal(db.prepare('SELECT total_changes() n').get().n,before);
  if(j.available&&j.modelPlans.length>12){result=j;visPosition=pt;break}
 }
 assert.ok(result,'actual signed source worker returns a real mapped cohort');assert.ok(result.checkedIdentities<=48);assert.ok(result.modelPlans.length>12);assert.equal(result.identityBudget,48);assert.equal(result.formalPresence,false);assert.equal(result.viewerCid,cid);assert.equal(result.writes,0);assert.equal(result.actualAttendanceAdded,0);assert.ok(result.modelPlans.every(p=>p.publicWaitMs>=120000&&p.publicWaitMs<=180000));
 assert.equal((await signed('https://fixture.invalid/world63-assets/city2d-formal-local-scene-overlay.js')).status,200);
 assert.equal((await signed('https://fixture.invalid/world63-assets/city2d-formal-local-scene-render.js')).status,200);
 const script=await(await signed('https://fixture.invalid/world63-assets/city2d.js')).text();assert.match(script,/formalLocalScene\.update/);
 await signed('https://fixture.invalid/api/world/world63/society/presence','POST',true,true,{room:'street',x:visPosition[0],y:visPosition[1],vehicle:false});const again=await(await signed()).json();assert.deepEqual(again.modelPlans.map(x=>x.registeredCid),result.modelPlans.map(x=>x.registeredCid));
 console.log(JSON.stringify({exactPackedOwner:true,signedHttp:true,actualViewport:visPosition,plans:result.modelPlans.length,checked:result.checkedIdentities,wrongMethod405:true,guest401:true,noMap403:true,forgedPoint400:true,refreshSame:true,actualAssets3:true,formalAttendance:0,writes:0}));
});
