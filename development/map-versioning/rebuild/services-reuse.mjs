// CITY_NATIONAL=1 node development/map-versioning/rebuild/services-reuse.mjs BUNDLE COVERAGE.jsonl
// Replay explicit interchange-free choices from the spatial survey. A train
// option must accept both directions and the actual doors at the chosen tick.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {isRetailStore} from '../../../site/city2d-rebuild-services.js';
import {readArtifact} from './artifact.mjs';
import {replay} from './itinerary-audit.mjs';
import {retainedWorld,surveyTiles} from './settlement-audit.mjs';
import {railMotionProtocol} from '../../../site/city2d-rail-resume.js';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {compileMetroLine,createRebuildMetro} from '../../../site/city2d-rebuild-metro.js';
import {planItinerary} from '../../../site/city2d-rebuild-itinerary.js';

export function auditReusedServices(root,coverage){
  const artifact=readArtifact(root),{pin}=artifact;
  const rows=readFileSync(coverage,'utf8').trim().split('\n').map(line=>JSON.parse(line));
  const header=rows.shift(),totals=rows.pop().stats;
  assert.deepEqual(header.pin,pin);
  const original=retainedWorld(artifact);
  const stats={rail:0,walk:0,directions:0,maxAccessM:0};
  const motionMs=17982110634;
  const clock=()=>({protocol:railMotionProtocol,paused:false,motionMs,worldMs:motionMs*50,revision:1,rate:50});
  for(const [district,items] of Map.groupBy(rows.filter(r=>r.rail.length||r.direct.length),r=>r.district)){
    const view=openDistrict(artifact.district(district)),ground=streetGround(view,surveyTiles(original));
    const lines=view.metro?.lines.map(compileMetroLine)??[];
    const metro=createRebuildMetro({pin,lines,clock});
    for(const row of items)for(const option of [...row.direct,...row.rail]){
      const home=view.locate(option.id),store=view.locate(option.goal);
      assert.ok(home.spec.kind==='housing'&&home.spec.units===option.units&&isRetailStore(store.spec));
      assert.equal(home.settlementId,row.place);
      for(const [from,to] of [[home,store],[store,home]]){
        const plan=planItinerary({pin,from,to,ground,metro,lines:option.line?[option.line]:[],requireMetro:!!option.line});
        assert.ok(plan,'unmatched route '+from.id+' to '+to.id);
        assert.equal(plan.entry?.lineId,option.line);
        replay(plan,lines,ground);
        for(const [i,leg] of plan.legs.entries())if(leg.kind==='walk'){
          const passage=option.line?plan.legs[i?i-1:i+1].distanceM:0;
          stats.maxAccessM=Math.max(stats.maxAccessM,leg.distanceM+passage);
        }
        stats.directions++;
      }
      stats[option.line?'rail':'walk']++;
    }
  }
  assert.equal(stats.walk,totals.crossSettlementWalks);assert.equal(stats.rail,totals.directTrainOptions);
  assert.equal(stats.directions,2*(stats.walk+stats.rail));assert.ok(stats.maxAccessM<=800);
  readArtifact(root,pin);
  return {pin,stats};
}

if(import.meta.main)console.log(JSON.stringify(auditReusedServices(...process.argv.slice(2)),null,2));
