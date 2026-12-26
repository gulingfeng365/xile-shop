// Disposable construction fixture. Both accounts, clock and ledger are
// local. Use the real compiled development command and wait for its model
// deadline before a visitor can use the new entrance.
import assert from 'node:assert/strict';
import {guest} from '../development/society/preview.mjs';
import {create,advance} from '../development/society/model.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import {writeState} from '../development/society/storage.mjs';
import {workplaceFrontage} from '../development/society/world63-workplace-door.mjs';
import {builds,byDoor,sites} from '../site/city2d-development.js';
import {shiftMs} from '../site/city2d-jobs.js';

export async function openTrialSite({app,env,visitor,map,id,kind,nextKind}){
  const {db,XILE_DB}=env,q=byDoor.get(id);
  assert.equal(db.prepare('PRAGMA database_list').get().file,'');
  assert.ok(q && [1,2,3].includes(kind));
  const sponsor=await guest(db,600),s=create(0);
  advance(s,shiftMs);
  const next=nextKind!=null && await guest(db,600);
  const users=[[sponsor,'builder'],[visitor,'visitor']];
  if(next)users.push([next,'neighbour']);
  for(const [a,cid] of users)
    s.people[a.id]={...newBlankPlayer(),cid:'isolated-'+cid,generation:1};
  XILE_DB.batch([XILE_DB.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").bind(0),
    ...writeState(XILE_DB,s,7)]);
  const clock={worldMs:s.now,rate:1.5,paused:false,revision:3,offsetMinutes:480,protocol:'world63-dual-phase-v1',motionMs:0};
  Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
    WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
  const buildSite=(person,lot,plan)=>construct({app,env,map,clock,base:s.now,sponsor:person,q:lot,kind:plan});
  const result=await buildSite(sponsor,q,kind);
  if(!next)return result;
  assert.ok([0,1,2,3].includes(nextKind));
  const other=sites.get(q.key).find(entry=>entry.id!==id);
  return {site:result,openAdjacent:()=>buildSite(next,other,nextKind)};
}

async function construct({app,env,map,clock,base,sponsor,q,kind}){
  const {db}=env,{id}=q;
  const origin='https://workroom.invalid';
  async function request(build){
    const url=origin+'/api/world/world63/society';
    const r=await app.fetch(new Request(url,{headers:{origin,'Content-Type':'application/json',
      'X-Xile-Map-Mode':'national-63',cookie:'__Host-xile_session='+sponsor.token},
      ...(build==null?{}:{method:'POST',body:JSON.stringify({type:'develop',id,kind:build,request:crypto.randomUUID()})})}),env);
    const data=await r.json();
    assert.equal(r.status,200,String(data.error??data.code));
    return data;
  }
  let paid=0,completed;
  for(const build of q.phase==='derelict'?[-1,kind]:[kind]){
    const f=workplaceFrontage(map,id);
    assert.equal(f.phase,build<0?'derelict':'vacant');
    const [x,y]=f.entrance.position;
    // The virtual sponsor has a checked street foot, not the coordinates
    // of a sign on the road. This is setup, not a browser approach.
    db.prepare('INSERT OR REPLACE INTO society_presence VALUES(?,?,?,?,?,?,?)')
      .run(sponsor.id,'isolated-construction','street',Math.round(x),Math.round(y),0,Date.now());
    const order=await request(build),record=order.development[id];
    assert.equal(record.phase,build<0?'clearing':'building');
    paid+=build<0?60:builds[build].cost;
    assert.equal(order.account.deposit,600-paid);
    clock.worldMs=record.until;
    clock.motionMs=Math.floor((clock.worldMs-base)/clock.rate);
    completed=await request();
    assert.equal(completed.development[id].phase,build<0?'vacant':'open');
    map.syncSites(completed.development);
  }
  assert.equal(completed.development[id].kind,kind);
  assert.equal(completed.account.deposit,600-paid);
  assert.equal(completed.enterprises?.[id],undefined);
  return {paid,kind,id,phase:completed.development[id].phase};
}
