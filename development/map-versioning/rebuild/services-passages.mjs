// Reverse search from measured shop or station goals. A lift on its own
// does not join two streets. Charge both vertical trips, the full corridor
// and each verified street connection before accepting another origin.
import assert from 'node:assert/strict';
import {metre} from '../../../site/city2d-grid.js';
import {compilePassage} from '../../../site/city2d-rebuild-passage.js';
import {verifyWalkLimit} from './settlement-audit.mjs';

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
