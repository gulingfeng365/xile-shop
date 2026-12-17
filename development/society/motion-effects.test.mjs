import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from './preview.mjs';
import {createMotionCommit} from './motion-commit.mjs';
import {readState,writeState} from './storage.mjs';
import {initializeAssetWear} from './asset-wear.mjs';
import {applyMotionEffects} from './motion-effects.mjs';
import {injurySummary} from './structured-injuries.mjs';
import {applyVitalProtection} from './vitals.mjs';

test('certified fictional crash settles private injury, shield gear and car durability together',async()=>{
 const env=sandbox(),g=await guest(env.db),now=1802479753842;
 env.WORLD_CLOCK={fetch:()=>Response.json({worldMs:now,paused:false,rate:50,revision:8})};
 try{
  const me={cid:'c:game1',health:100,fitness:50,caravan:initializeAssetWear({condition:90},'vehicle','fleet:71'),
   durableGear:{'gear:1':initializeAssetWear({durability:5,maxDurability:50},'gear','gear:1')}};
  applyVitalProtection(me,{key:'gear:1',durability:5,max:50});
  const state={now,people:{[g.id]:me},npcs:[],firms:[],cases:[],projects:[]};
  await env.XILE_DB.batch(writeState(env.XILE_DB,state,1));
  const subject={target:{type:'player',id:g.id},actorCid:'c:game1'};
  const resolveFrame=(eventId,s,clock)=>({eventId,baseVersion:clock.version,revision:8,worldMs:now,
   effects:[{type:'injury',...subject,source:'motion',kind:'vehicle-impact'},
    {type:'vehicle-wear',...subject,source:'motion',assetId:eventId==='unbound.one'?'other':'fleet:71',points:12}]});
  const settle=createMotionCommit({resolveFrame,applyFrame:applyMotionEffects});
  const bad=await settle(env,'unbound.one');
  assert.equal(bad.code,'asset-not-bound');
  assert.equal((await readState(env.XILE_DB)).state.people[g.id].health,100);
  assert.equal((await settle(env,'trusted.one')).ok,true);
  assert.equal((await settle(env,'trusted.one')).replayed,true);
  const p=(await readState(env.XILE_DB)).state.people[g.id];
  assert.equal(p.caravan.condition,78);
  assert.equal(p.vitals.protection.durability,0);assert.equal(p.durableGear['gear:1'].durability,0);
  assert.equal(injurySummary(p,now).length,1);
  assert.equal(injurySummary(p,now)[0].kind,'concussion');
  assert.deepEqual(Object.keys(injurySummary(p,now)[0]).sort(),['healthLost','kind','protectionWear','severity','shieldLost','stage','worldMs','zone']);
 }finally{env.db.close()}
});
