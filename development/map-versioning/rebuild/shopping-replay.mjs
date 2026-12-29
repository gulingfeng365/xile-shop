// CITY_NATIONAL=1 node development/map-versioning/rebuild/shopping-replay.mjs BUNDLE [all]
// Exercise the UI's fixed entrance selection against the authenticated
// scene host. The normal build already verifies every assigned first and
// last mile. Replay every reused route and a long approach for each new
// service by default. Pass "all" to replay every local member as well.
import assert from 'node:assert/strict';
import {readArtifact} from './artifact.mjs';
import {accessMetres,itineraryWorld,replay} from './itinerary-audit.mjs';
import {surveyTiles} from './settlement-audit.mjs';
import {railMotionProtocol} from '../../../site/city2d-rail-resume.js';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {createRebuildMetro,compileMetroLine} from '../../../site/city2d-rebuild-metro.js';
import {planItinerary} from '../../../site/city2d-rebuild-itinerary.js';

export function replayShopping(root,mode='routes'){
  assert.ok(mode==='routes'||mode==='all');
  const artifact=readArtifact(root),{pin}=artifact,world=itineraryWorld(artifact);
  const totals=artifact.manifest.summary.streets;
  const stats={assignments:0,routes:0,replayedHomes:0,existing:0,directions:0,maxAccessM:0,maxWaitMs:0};
  const clock=()=>({protocol:railMotionProtocol,motionMs:17982110634,paused:false});
  for(const ref of artifact.manifest.districts){
    const shard=artifact.district(ref.id),{doors,routes}=shard.shopping;
    const members=Map.groupBy(doors,([,slot])=>slot);
    assert.equal(doors.length,ref.summary.streets.shoppingDoors);
    assert.equal(routes.length,ref.summary.streets.shoppingRoutes);
    assert.equal(members.size,routes.length);
    if(!routes.length)continue;
    const view=openDistrict(shard,{cacheLimit:384}),ground=streetGround(view,surveyTiles(world));
    const lines=new Map(shard.metro.lines.map(l=>[l.id,l]));
    for(const [i,[lineId,entry,exit,goal]] of routes.entries()){
      const line=compileMetroLine(lines.get(lineId)),store=view.locate(goal);
      const gate=line.stations.flatMap(s=>[s,...s.exits]).find(e=>e.id===entry);
      assert.ok(gate&&store?.spec.use==='retail');
      const metro=createRebuildMetro({pin,lines:[line],clock});
      const homes=members.get(i).map(([id])=>view.locate(id));
      const reused=!line.id.startsWith('xlr-');
      const bound=h=>Math.hypot(h.point[0]-gate.point[0],h.point[1]-gate.point[1]);
      const selected=mode==='all'||reused?homes:[homes.reduce((a,b)=>bound(a)>=bound(b)?a:b)];
      stats.assignments+=homes.length;stats.routes++;
      for(const home of selected){
        assert.equal(home.spec.kind,'housing');
        for(const [from,to,entryId,exitId] of [[home,store,entry,exit],[store,home,exit,entry]]){
          const plan=planItinerary({pin,ground,from,to,metro,lines:[line],lineId,entryId,exitId,requireMetro:true});
          assert.ok(plan,'unavailable shopping route '+from.id+' → '+to.id+' via '+lineId);
          assert.equal(plan.transfers,0);assert.equal(plan.entry.lineId,lineId);
          assert.equal(plan.entry.exitId,entryId);assert.equal(plan.legs.findLast(l=>l.kind==='exit').exitId,exitId);
          replay(plan,[line],ground);
          stats.directions++;
          const l=plan.legs;
          stats.maxAccessM=Math.max(stats.maxAccessM,...accessMetres(plan));
          stats.maxWaitMs=Math.max(stats.maxWaitMs,l.find(q=>q.kind==='wait').durationMs);
        }
        if(reused)stats.existing++;
        stats.replayedHomes++;
      }
    }
  }
  assert.equal(stats.assignments,totals.shoppingDoors);
  assert.equal(stats.routes,totals.shoppingRoutes);
  assert.equal(stats.directions,2*stats.replayedHomes);
  if(mode==='all')assert.equal(stats.replayedHomes,stats.assignments);
  assert.ok(stats.maxAccessM<=800);
  readArtifact(root,pin);
  return {pin,mode,stats};
}

if(import.meta.main)console.log(JSON.stringify(replayShopping(...process.argv.slice(2)),null,2));
