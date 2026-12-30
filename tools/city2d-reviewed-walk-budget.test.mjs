import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {integrateElapsedSteps} from '../site/city2d-auto-nav-progress.js';
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const block=source.slice(source.indexOf('function advanceAutoNavByElapsed('),source.indexOf('function pumpAutoNavBackground(){'));
function harness({reviewed=true,directWalk=false,blockAfter=Infinity}={}){
 let elapsed=0,ticks=0,car=false,cycleRide=null,roadTrip=null,silverRide=null,coastService=null,x=1,y=2;
 const canvas={dataset:{}},document={hidden:true},NAMED_FOOT_CATCHUP_SECONDS=2,route=directWalk?{}:null;
 const autoNavKeepsMoving=()=>true,backgroundAutoNavSample=()=>({ready:true}),directNamedFootRoute=()=>route,
 reviewedGroundWalk=()=>reviewed,reviewedGroundAwaiting=()=>elapsed>=blockAfter,
 update=dt=>elapsed+=dt,transitGuide={tick:()=>ticks++},updateAutoTrip=()=>ticks++,updateSilverBus=()=>{},updateMetro2=()=>{},updateCoastRide=()=>{};
 const run=eval(block+';advanceAutoNavByElapsed');
 return {run,elapsed:()=>elapsed,ticks:()=>ticks};
}
test('ordinary reviewed waypoint and bus approach after a 120-second gap integrate at most 2 actual seconds',()=>{
 const h=harness();h.run(120);assert.ok(h.elapsed()>1.99&&h.elapsed()<=2.000001);assert.equal(h.ticks(),2);
});
test('old nonreviewed navigation retains its original behavior, direct door still has same two-second bound',()=>{
 const h=harness({reviewed:false});h.run(10);assert.ok(h.elapsed()>9.99);
 const d=harness({reviewed:false,directWalk:true});d.run(120);assert.ok(d.elapsed()>1.99&&d.elapsed()<=2.000001);
});
test('slow queued receipt pauses movement and automatic connector/action advancement, preserving remaining route',()=>{
 const h=harness({blockAfter:.4});h.run(120);assert.ok(h.elapsed()>=.4&&h.elapsed()<.45);assert.equal(h.ticks(),0);
});
test('actual visible and background entries share the reviewed ordinary budget and existing owner heartbeat',()=>{
 assert.match(source,/maxSeconds:direct\|\|reviewedGroundWalk\(\)\?NAMED_FOOT_CATCHUP_SECONDS:120/);
 const pump=source.slice(source.indexOf('function pumpAutoNavBackground(){'),source.indexOf('function syncAutoNavBackground(){'));
 assert.match(pump,/reviewedGroundWalk\(\).*reviewedMapIdentityReady\(\).*\n\s*rebuilt.session.advance\(performance.now\(\)\)/);
 assert.match(source,/const ready=!!route.*!reviewedGroundAwaiting\(\)/);
 assert.match(source,/if\(!reviewedGroundAwaiting\(\)\)\{updateBridgeApproach\(manual\);transitGuide/);
});
