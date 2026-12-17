import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {expand} from '../../../site/city2d-roam.js';
import {region,simulate} from '../../../site/city2d-region.js';
import {identity,locate,second} from '../../../site/city2d-routine.js';
import {sandbox,guest} from '../../society/preview.mjs';
import worker from '../../society/worker.mjs';
import {participantsNear} from '../../society/armory-impact.mjs';
import {readState} from '../../society/storage.mjs';

test('a nearby player can log the same resident at two observed phases; the private log survives a reopen',async t=>{
 const folder=mkdtempSync(join(tmpdir(),'xile-sightings-')),opened=[];
 let worldMs=3600000,paused=false;
 const open=()=>{
  const e=sandbox(join(folder,'sightings.sqlite'));opened.push(e);
  e.WORLD_CLOCK.fetch=()=>Response.json({worldMs,rate:paused?0:50,paused});
  return e;
 };
 let env=open();
 t.after(()=>{for(const e of opened)if(e.db.isOpen)e.db.close();rmSync(folder,{recursive:true,force:true})});
 const witness=await guest(env.db),other=await guest(env.db),resident='ginkgo-0';
 const send=(who,body,path='')=>worker.fetch(new Request('http://127.0.0.1/api/world/society'+path,{
  ...(body?{method:'POST',body:JSON.stringify(body)}:{}),
  headers:{origin:'http://127.0.0.1','content-type':'application/json',cookie:'trial_id='+who.token}
 }),env);
 const ok=async(...args)=>{const res=await send(...args);assert.equal(res.status,200,await res.clone().text());return res.json()};
 const observe=(request)=>({type:'outing',op:'observe',resident,request,activity:'客户端任填',job:'伪造职位',room:'虚构地点'});
 assert.equal((await send(witness,observe('npc-no-presence'))).status,409);
 await ok(witness,{room:'street',x:160,y:200},'/presence');
 const result=await ok(witness,observe('npc-first-sighting'));
 const first=result.me.routineSightings[0];
 assert.equal(first.resident,resident);
 assert.equal(first.job,identity(resident).job);
 assert.notEqual(first.activity,'客户端任填');
 assert.equal(first.at,worldMs);
 for(const privateField of ['room','x','y','destination'])assert(!Object.hasOwn(first,privateField));
 assert.equal((await ok(witness,observe('npc-first-sighting'))).replay,true);
 assert.equal((await ok(witness,observe('npc-same-phase'))).me.routineSightings.length,1);
 paused=true;
 assert.equal((await send(witness,observe('npc-paused'))).status,409);
 paused=false;
 const map=expand(region(simulate(0)),0,()=>{});
 let secondSpot;
 for(let n=1;n<=30;n++){
  worldMs+=4*second;
  await ok(witness);
  const state=(await readState(env.XILE_DB)).state;
  const q=locate(map,identity(resident),worldMs,[],state.routines);
  const spot={room:q.room,x:Math.round(q.x),y:Math.round(q.y)};
  if(participantsNear(state,spot).some(p=>p.id===resident&&p.activity!==first.activity)){
   secondSpot=spot;break
  }
 }
 assert(secondSpot,'same resident must actually change phase');
 await ok(witness,secondSpot,'/presence');
 const later=(await ok(witness,observe('npc-later-sighting'))).me.routineSightings;
 assert.equal(later.length,2);
 assert.equal(later[0].name,first.name);
 assert.equal(later[0].resident,resident);
 assert.notEqual(later[0].activity,first.activity);
 assert(later[0].at>first.at);
 env.db.close();env=open();
 assert.deepEqual((await ok(witness)).me.routineSightings,later);
 assert.equal((await ok(other)).me.routineSightings,undefined);
});
