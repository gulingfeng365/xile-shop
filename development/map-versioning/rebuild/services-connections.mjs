// Reverse search from measured shop or station goals. A lift on its own
// does not join two streets. Charge both vertical trips, the full corridor
// and each verified street connection before accepting another origin.
import assert from 'node:assert/strict';
import {metre} from '../../../site/city2d-grid.js';
import {compilePassage} from '../../../site/city2d-rebuild-passage.js';
import {createRebuildMetro} from '../../../site/city2d-rebuild-metro.js';
import {railMotionProtocol} from '../../../site/city2d-rail-resume.js';
import {planItinerary} from '../../../site/city2d-rebuild-itinerary.js';
import {verifyWalkLimit} from './settlement-audit.mjs';
import {replay} from './itinerary-audit.mjs';

const near=(a,b,limit)=>Math.hypot(a.point[0]-b.point[0],a.point[1]-b.point[1])/metre+
  (b.accessM??0)<=limit;

export function passageWalks(ground,water,origins,goals,passages,radius=800){
  const reached=new Map();
  if(!origins.length||!goals.length||!passages?.length)return reached;
  const ends=[],tube=new Map();
  for(const record of passages){
    const {id,ends:pair,distanceM}=compilePassage(record);
    if(distanceM>radius)continue;
    for(const [k,e] of pair.entries()){
      assert.ok(!tube.has(e.id),'duplicate passage end '+e.id);
      ends.push(e);tube.set(e.id,{other:pair[1-k],distanceM,id});
    }
  }
  const eligible=origins.filter(h=>ends.some(e=>near(h,e,radius)));
  if(!eligible.length)return reached;
  const walk=(from,to)=>verifyWalkLimit(ground,from,to,{water,radius,exact:true}).recovered;
  const best=new Map();
  let frontier=goals.filter(g=>!g.old);
  // Positive distances exclude any shortest path that uses the same tube
  // twice. Keep the cheapest proven suffix at each real entrance.
  for(let turn=0;turn<passages.length&&frontier.length;turn++){
    const choices=new Map(frontier.map(g=>[g.id,g])),updated=[];
    for(const [id,,,,next,d] of walk(ends,frontier)){
      const {other,distanceM,id:link}=tube.get(id),accessM=distanceM+d;
      if(accessM>radius||accessM>=(best.get(other.id)?.accessM??Infinity))continue;
      const goal=choices.get(next);
      if(goal.links?.includes(link))continue;
      const option={id:other.id,point:other.point,accessM,target:goal.target??goal.id,
        via:[other.id,...goal.via??[]],links:[link,...goal.links??[]]};
      best.set(other.id,option);updated.push(option);
    }
    frontier=updated;
  }
  if(!best.size)return reached;
  for(const [home,,,,entry,m] of walk(eligible,[...best.values()])){
    const {target,via}=best.get(entry);
    reached.set(home,{target,via,m});
  }
  return reached;
}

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
    const outer=l=>l[0].distanceM+l[1].distanceM;
    const m=Math.max(outer(legs),outer(plans[1].legs.toReversed()));
    const exitM=Math.max(outer(legs.toReversed()),outer(plans[1].legs));
    let changeM=0;
    for(const p of plans){
      const a=p.legs.findIndex(l=>l.kind==='exit'),b=p.legs.findLastIndex(l=>l.kind==='enter');
      assert.ok(a>=0&&a<b);
      changeM=Math.max(changeM,p.legs.slice(a,b+1).reduce((n,l)=>n+l.distanceM,0));
    }
    assert.ok(m<=800&&exitM<=800&&changeM<=800);
    found.set(home.id,{goal:store.id,ids,m,exitM,changeM});
  }
  return found;
}
