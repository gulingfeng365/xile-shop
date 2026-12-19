import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {autoNavElapsedSeconds,walkCatchUpDistance,autoNavBackgroundActive,integrateElapsedSteps} from '../site/city2d-auto-nav-progress.js';
import {walkingOverlaySuspends} from '../site/city2d-journey-guide.js';
import {footGait} from '../site/city2d-journey-guide.js';

const client=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');

test('hiding the tab for 10-30s advances auto-nav by real elapsed walking, not zero and not instant arrival',()=>{
 const pace=footGait({moving:true,stride:{walk:155,speed:315,canRun:true}}).pace;
 const remaining=4000;
 for(const hiddenMs of [10000,20000,30000]){
  const elapsed=autoNavElapsedSeconds(hiddenMs);
  const moved=walkCatchUpDistance(elapsed,pace,remaining);
  assert.equal(elapsed,hiddenMs/1000);
  assert.ok(moved>pace*9,JSON.stringify({hiddenMs,moved}));
  assert.ok(moved<remaining,JSON.stringify({hiddenMs,moved,remaining}));
  assert.ok(Math.abs(moved-pace*elapsed)<1e-9);
 }
 assert.equal(walkCatchUpDistance(20,pace,100),100);
 assert.equal(autoNavElapsedSeconds(0),0);
 assert.deepEqual(integrateElapsedSteps(0.1).length,3);
});

test('background auto-nav stays active while hidden, and ordinary walking still pauses',()=>{
 assert.equal(autoNavBackgroundActive({hidden:true,autoTrip:{state:'approach'}}),true);
 assert.equal(autoNavBackgroundActive({hidden:true,walkingGuide:true}),true);
 assert.equal(autoNavBackgroundActive({hidden:false,autoTrip:{state:'approach'}}),false);
 assert.equal(autoNavBackgroundActive({hidden:true}),false);
 const lookup=()=>({open:false});
 assert.equal(walkingOverlaySuspends(lookup,true),true);
 assert.equal(walkingOverlaySuspends(lookup,true,true),false);
 assert.match(client,/if\(!autoTrip\)return;/);
 assert.doesNotMatch(client,/if\(!autoTrip\|\|document\.hidden\)return;/);
 assert.match(client,/advanceAutoNavByElapsed/);
 assert.match(client,/setInterval\(pumpAutoNavBackground,120\)/);
});
