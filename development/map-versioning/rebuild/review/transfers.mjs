// Reconstruct every two-train shopping journey, including the real gate on
// each side of the interchange. Verify the round trip against the original
// measured distances, then retain only the public addresses and gate IDs.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {readArtifact,sha} from '../artifact.mjs';
import {districtIndex,hydrography,retainedWorld,surveyTiles} from '../settlement-audit.mjs';
import {replay,accessMetres} from '../itinerary-audit.mjs';
import {streetGround} from '../../../../site/city2d-rebuild-ground.js';
import {national} from '../../../../site/city2d-grid.js';
import {createRebuildMetro,transferAction} from '../../../../site/city2d-rebuild-metro.js';
import {railMotionProtocol} from '../../../../site/city2d-rail-resume.js';
import {planItinerary} from '../../../../site/city2d-rebuild-itinerary.js';

const round=m=>Math.round(m*1000)/1000;
export function verifyInterchanges(root,pin,proofDir,receipt=new URL('evidence/services-national.json',import.meta.url)){
  const artifact=readArtifact(root,pin),retained=retainedWorld(artifact),water=hydrography();
  const survey=JSON.parse(readFileSync(receipt));
  assert.deepEqual(survey.pin,pin);
  assert.ok(survey.ok&&national);
  const start=17982110634,clock=()=>({protocol:railMotionProtocol,motionMs:start,paused:false});
  const sorted=[],seen=new Set(),plots=new Set();
  let secondary=0,alternatePlots=0,maxChangeM=0,internalDirections=0;
  for(const d of survey.districts){
    if(!d.total.transfer)continue;
    const bytes=readFileSync(join(proofDir,d.id+'.json'));
    assert.equal(sha(bytes),d.proofDigest);
    const shard=artifact.district(d.id),{places,view}=districtIndex(shard,water);
    view.passages=shard.passages??[];
    const ground=streetGround(view,surveyTiles(retained));
    const sites=new Map(places.flatMap(p=>p.doors.map(b=>[b.id,b])));
    let count=0;
    for(const {transfers} of JSON.parse(bytes))for(const [id,target,ids,entryM,changeM,exitM] of transfers){
      const from=sites.get(id),to=sites.get(target);
      assert.ok(from?.home&&from.extension&&to?.retail&&!seen.has(id));
      seen.add(id);count++;
      const lines=shard.metro.lines.filter(l=>ids.includes(l.id));
      const gates=new Map(lines.flatMap(l=>l.stations.flatMap(s=>[s,...s.exits??[]]
        .map(g=>[g.id,{line:l.id,station:s.id,plot:g.plotId}]))));
      assert.equal(lines.length,2);
      function verify(from,to,order){
        const metro=createRebuildMetro({pin,lines,clock});
        const p=planItinerary({pin,metro,from,to,ground,lines,requireMetro:true});
        assert.equal(p?.transfers,1);
        replay(p,lines,ground);
        const crossings=p.legs.filter(l=>l.kind==='enter'||l.kind==='exit');
        const rides=p.legs.filter(l=>l.kind==='ride');
        assert.deepEqual(rides.map(l=>l.lineId),order);
        const inner=p.legs.filter(l=>l.kind==='transfer'&&l.segments);
        if(inner.length){
          assert.equal(inner.length,1);
          const [change]=inner;
          assert.deepEqual(crossings.map(q=>q.kind),['enter','exit']);
          assert.equal(change.actionId,transferAction(change.to.lineId,change.to.stationId));
          assert.equal(change.outdoorM,0);assert.equal(change.viaM,12);
          assert.ok(change.segments.length>0&&change.distanceM<=800);
          // These are the two station-side endpoints of the gallery.
          // Neither endpoint counts as a new boarding or exterior gate.
          crossings.splice(1,0,change.from,change.to);
          internalDirections++;
        }else assert.deepEqual(crossings.map(q=>q.kind),['enter','exit','enter','exit']);
        const legs=rides.map((r,i)=>{
          const [a,b]=crossings.slice(2*i,2*i+2);
          assert.equal(a.lineId,r.lineId);assert.equal(a.stationId,r.from);
          assert.equal(b.lineId,r.lineId);assert.equal(b.stationId,r.to);
          for(const c of [a,b]){
            const g=gates.get(c.exitId);
            assert.equal(g?.station,c.stationId);assert.equal(g.line,c.lineId);
            assert.ok(sites.has(g.plot));plots.add(g.plot);
          }
          return [r.lineId,a.exitId,b.exitId];
        });
        return {legs,metres:accessMetres(p).map(round),internal:!!inner.length,rideMs:rides.map(l=>l.durationMs)};
      }
      const out=verify(from,to,ids),back=verify(to,from,ids.toReversed());
      assert.deepEqual(out.metres.map((m,i)=>Math.max(m,back.metres[2-i])),[entryM,changeM,exitM]);
      if([out,back].some(q=>q.legs.some(([,a,b])=>gates.get(a).station!==a||gates.get(b).station!==b)))secondary++;
      if(gates.get(out.legs[0][2]).plot!==gates.get(out.legs[1][1]).plot)alternatePlots++;
      maxChangeM=Math.max(maxChangeM,changeM);
      sorted.push({id,target,district:d.id,out,back});
    }
    assert.equal(count,d.total.transfer);
  }
  assert.equal(seen.size,survey.stats.transfer);
  return {pin,scope:'shopping-interchanges',motionMs:start,homes:seen.size,directions:2*seen.size,
    secondary,alternatePlots,internalDirections,plots:plots.size,maxChangeM,journeys:sorted,writes:0};
}
if(import.meta.main){
  const [root,pinFile,proofDir,receipt]=process.argv.slice(2);
  assert.ok(root&&pinFile&&proofDir,'CITY_NATIONAL=1 node review/transfers.mjs MAP PIN PROOF_DIR');
  console.log(JSON.stringify(verifyInterchanges(root,JSON.parse(readFileSync(pinFile)),proofDir,receipt),null,2));
}
