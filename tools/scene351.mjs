// In-memory only. Browser receives just the normal authenticated map view.
import {createInterface} from 'node:readline';
import {sandbox,guest} from '../development/society/preview.mjs';
import {create,act} from '../development/society/model.mjs';
import {readSceneFrame} from '../development/society/world63-scene-authority.mjs';
import {world63AuthEntry} from '../development/society/world63-auth-entry.mjs';
import assert from 'node:assert/strict';
const {db,XILE_DB}=sandbox(),t=Date.now(),state=create(t);
const users=[await guest(db),await guest(db)];
for(const [i,u] of users.entries()){
 act(state,u.id,{type:'shop',firm:6,price:18});
 Object.assign(state.people[u.id],{cid:'trial-'+i,generation:i+1});
}
const write=v=>db.prepare('INSERT OR REPLACE INTO society_world VALUES(1,?,?)').run(v,JSON.stringify(state));
write(1);
db.prepare("INSERT INTO society_receipts(request_id,command,actor,version,world_ms,delta) VALUES('national-initial-world.formal.v2','initial-national-world','',2,?,0)").run(t);
write(4);
const clock={protocol:'world63-dual-phase-v1',rate:1.5,paused:false,revision:3,worldMs:t,motionMs:10000};
const env={XILE_DB,WORLD_CLOCK:{fetch:()=>Response.json(clock)},SOCIETY:'enabled',WORLD63_DUAL_PHASE:'cutover-v1'};
const worker=world63AuthEntry({},{ownerVisualReturn:true}),frames=[];
for await(const line of createInterface({input:process.stdin})){
 const [i,op]=JSON.parse(line);
 if(op==='advance'&&i===0){clock.motionMs+=1000;clock.worldMs+=1500}
 if(op==='life'){state.people[users[i].id].cid='changed-'+i;write(5+i)}
 const request=new Request('https://trial.invalid/api/world/society?cid=other&generation=99&x=400',{headers:{cookie:'__Host-xile_session='+users[i].token}});
 const frame=await readSceneFrame(request,env,frames[i]);
 if(op==='life'||op==='stale'){
  assert.equal(frame.code,op==='life'?'scene-changed':'scene-discontinuity');
  console.log(JSON.stringify([409,{error:frame.code}]));continue
 }
 assert.equal(frame.actor.cid,'trial-'+i);
 assert.equal(frame.actor.uid,users[i].id);
 frames[i]=frame;
 const view=await (await worker.fetch(request,env)).json();
 assert.equal(view.worldVersion,frame.expectedVersion);
 assert.equal(view.trafficClock.motionMs,frame.clock.motionMs);
 assert.equal(view.me.cid,frame.actor.cid);
 assert.equal(view.npcAgeOriginMs,frame.epoch.at);
 assert.equal(frame.actor.generation,i+1);
 assert.equal(db.prepare('SELECT count(*) AS n FROM society_receipts').get().n,1);
 console.log(JSON.stringify([200,view]))
}
