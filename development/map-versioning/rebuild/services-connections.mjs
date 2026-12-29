import assert from 'node:assert/strict';
import {createRebuildMetro} from '../../../site/city2d-rebuild-metro.js';
import {railMotionProtocol} from '../../../site/city2d-rail-resume.js';
import {planItinerary} from '../../../site/city2d-rebuild-itinerary.js';
import {accessMetres,replay} from './itinerary-audit.mjs';

// A separated extension may need a feeder to its village centre and a
// second service to the store. Test actual timetables and the mandatory
// manual boarding sequence for both directions before counting that option.
export function extensionTransfers({pin,shard,ground,place,homes,lots}){
  const found=new Map();
  const demand=shard.metro?.regional?.find(r=>r.kind==='rural'&&r.settlement===place);
  const access=shard.metro?.access?.find(r=>r.settlement===place&&r.mode==='metro');
  if(!demand?.line||!access?.line||demand.line===access.line)return found;
  const store=lots.get(demand.targetDoor);
  assert.ok(store?.retail&&!store.home);
  const lines=shard.metro.lines.filter(l=>l.id===demand.line||l.id===access.line);
  assert.equal(lines.length,2);
  const clock=()=>({protocol:railMotionProtocol,motionMs:17982110634,paused:false});
  const metro=createRebuildMetro({pin,lines,clock});
  for(const home of homes){
    if(!home.extension)continue;
    const plans=[[home,store],[store,home]].map(([from,to])=>planItinerary({pin,metro,from,to,lines,ground,requireMetro:true}));
    if(plans.some(p=>!p||p.transfers!==1))continue;
    for(const p of plans)replay(p,lines,ground);
    const legs=plans[0].legs;
    const ids=legs.filter(l=>l.kind==='ride').map(l=>l.lineId);
    assert.deepEqual(ids,[access.line,demand.line]);
    assert.deepEqual(plans[1].legs.filter(l=>l.kind==='ride').map(l=>l.lineId),ids.toReversed());
    const [a,b,c]=accessMetres(plans[0]),[x,y,z]=accessMetres(plans[1]);
    const m=Math.max(a,z),exitM=Math.max(c,x),changeM=Math.max(b,y);
    assert.ok(m<=800&&exitM<=800&&changeM<=800);
    found.set(home.id,{goal:store.id,ids,m,exitM,changeM});
  }
  return found;
}
