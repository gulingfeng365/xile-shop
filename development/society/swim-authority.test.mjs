import test from 'node:test';
import assert from 'node:assert/strict';
process.env.CITY_NATIONAL='1';
const [{progressLakeExposure},{simulate,region},{expand},{coreI,coreJ,streetTop}]=await Promise.all([
 import('./swim-authority.mjs'),import('../../site/city2d-region.js'),import('../../site/city2d-roam.js'),import('../../site/city2d-grid.js')
]);
const world=expand(region(simulate(12)),12,()=>{});
const x=(coreI+1)*840+420,y=streetTop(coreJ+1);
const clock={paused:false,revision:3,worldMs:1802479999842};
const pose={cid:'c-001',x,y:y+343,room:'street',worldMs:clock.worldMs-190000,revision:3,mode:'foot',swimmingTrained:false};
test('untrained deep-water game actor produces a deterministic typed effect, not a browser damage value',()=>{
 let w=progressLakeExposure(null,pose,clock,world);
 assert.equal(w.ok,true);assert.equal(w.effects.length,0);
 w=progressLakeExposure(w.state,{...pose,worldMs:pose.worldMs+60000},clock,world);
 assert.equal(w.effects.length,0);
 w=progressLakeExposure(w.state,{...pose,worldMs:pose.worldMs+120000},clock,world);
 assert.equal(w.effects.length,1);
 assert.equal(w.effects[0].kind,'water-exposure');
 assert.equal(progressLakeExposure(w.state,{...pose,worldMs:pose.worldMs+120000},clock,world).code,'stale-or-other-life');
});
test('paused, trained, shore, stale and vehicle records do not produce harm',()=>{
 const a=progressLakeExposure(null,pose,clock,world);
 for(const edit of [{swimmingTrained:true},{y:y+458},{mode:'boat'},{mode:'vehicle'},{mode:'bridge'},{}]){
  const b=progressLakeExposure(a.state,{...pose,...edit,worldMs:pose.worldMs+170000},clock,world);
  assert.equal(b.effects.length,0);
 }
 assert.equal(progressLakeExposure(a.state,pose,{...clock,paused:true},world).code,'running-clock-required');
 assert.equal(progressLakeExposure(a.state,{...pose,cid:'c-002',worldMs:pose.worldMs+1},clock,world).ok,false);
});
