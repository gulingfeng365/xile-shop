// A one-time projection of a verified, ordinary pedestrian checkpoint. No
// coordinate, obstacle or displacement comes from a client. The signed
// station review certifies that all old streets and buildings are intact.
import {streetRow} from '../../../../site/city2d-grid.js';
import {streetGround} from '../../../../site/city2d-rebuild-ground.js';
import {sideLift} from '../../../../site/city2d-rebuild-district.js';
import {clip} from '../../../../site/city2d-rebuild-physics.js';
import {contains,streetX,streetY,walkLine,verge,parkingDepth,lane} from '../../../../site/city2d-rebuild-block.js';
import {bridgeDeckRect,bridgeRails,channelHalf,crossesWater} from '../../../../site/city2d-rebuild-links.js';
import {isPassage} from '../../../../site/city2d-rebuild-passage.js';
import {sameRecord as same} from '../json-equal.mjs';

const radius=8;
function check(ok){if(!ok)throw Error('ground change not proven')}
const key=(district,edge)=>district+'/'+edge.join('/');
function edges(list=[]){
 check(Array.isArray(list));
 const keys=new Set();
 for(const row of list){
  check(Array.isArray(row)&&row.length===4);
  const [district,i,j,axis]=row;
  check(typeof district==='string'&&district&&Number.isSafeInteger(i)&&i>=0&&
    Number.isSafeInteger(j)&&j>=0&&(axis===0||axis===1));
  keys.add(key(district,[i,j,axis]));
 }
 check(keys.size===list.length);
 return keys;
}

// A new shaft is eligible only on a previously unnumbered shoulder. Keep
// the longitudinal coordinate exactly. The matching sidewalk on that side
// is the only target, never a bay, doorway or a street across the road.
function shoulder(area,gate,p){
 const block=area.at(...gate.point),lot=block.lots.find(l=>l.id===gate.plotId);
 check(contains(block.envelope,...p,radius)&&block.stations.some(s=>same(s,gate))&&
   same(sideLift(block,lot,gate.id,gate.name),gate));
 const normal=['E','W'].includes(gate.facing)?0:1;
 const walk=block.walks.find(r=>contains(r,...gate.point,radius)),q=[...p];
 q[normal]=Math.max(walk[normal]+radius,Math.min(walk[normal]+walk[normal+2]-radius,p[normal]));
 check(contains(walk,...q,radius)&&contains(block.envelope,...q,radius));
 const around=rect=>area.around(rect).map(b=>b.i===block.i&&b.j===block.j?
  {...b,stations:b.stations.filter(s=>s.id!==gate.id)}:b);
 return {q,toward:gate.point,obstacle:gate.rect,around};
}

function railing(edge,rail,p){
 const [i,j,axis]=edge,n=1-axis,centre=axis?streetX(i):streetY(j);
 const sign=Math.sign(rail[n]-centre),deck=bridgeDeckRect(edge),q=[...p],toward=[...p];
 // Tangency to a solid is blocked. The extra fraction is exactly representable.
 q[n]=(sign>0?rail[n]:rail[n]+rail[n+2])-sign*(radius+1/1024);
 toward[n]=centre+sign*walkLine;
 const offset=sign*(q[n]-centre);
 check(contains(deck,...p)&&contains(deck,...q,radius)&&
  offset>=lane+parkingDepth+radius&&offset<=verge-radius);
 return {q,toward,obstacle:rail};
}

export function streetRevision(view,review,original){
 const roads=edges(review.addedRoads),bridges=edges(review.addedBridges);
 for(const edge of bridges)check(roads.has(edge));
 const ids=review.addedPassages??[];
 check(Array.isArray(ids)&&ids.every(isPassage));
 const passages=new Set(ids),urban=new Map();
 check(passages.size===ids.length&&Array.isArray(review.crossTown??[]));
 for(const {id,district,plots} of review.crossTown??[]){
  check(typeof id==='string'&&!urban.has(id)&&Array.isArray(plots)&&plots.length>=2);
  urban.set(id,{district,plots});
 }

 return async function project({district,point:p}){
  check(Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&view.districtAt(...p)===district);
  const area=await view.district(district,view.pin),now=streetGround(area,original);
  // The normal pose host still verifies this cell and the entire checkpoint.
  if(now.clear(p,p,radius))return p;
  const fw=area.footways,hits=[];
  for(const passage of area.passages)if(passages.has(passage.id)){
   for(const gate of passage.ends)if(clip(gate.rect,p,p,radius))hits.push(shoulder(area,gate,p));
  }
  // A through service reuses old shafts. Only separately certified
  // cross-town construction may introduce new primary street structures.
  for(const id of area.metro?.crossTown??[]){
   const row=urban.get(id);
   if(row?.district!==district)continue;
   const line=area.metro.lines.find(l=>l.id===id);
   check(line?.district===district&&line.stations.length===row.plots.length);
   for(const [i,station] of line.stations.entries()){
    const doors=[station,...(station.exits??[])],plots=row.plots[i];
    check((doors.length===1||doors.length===2)&&doors.length===plots.length-1);
    for(const [k,s] of doors.entries())if(clip(s.rect,p,p,radius)){
     const gate=area.at(...s.point)?.stations?.find(g=>g.id===s.id);
     check(gate&&s.id.startsWith('xlr-urban-')&&gate.plotId===plots[k?2:0]&&
       Object.keys(gate).every(field=>same(gate[field],s[field])));
     hits.push(shoulder(area,gate,p));
    }
   }
  }
  for(const bridge of fw?.bridges??[])if(bridges.has(key(district,bridge.edge))){
   for(const rail of bridgeRails(bridge.edge))if(clip(rail,p,p,radius))hits.push(railing(bridge.edge,rail,p));
  }
  check(hits.length===1);
  const {q,toward,obstacle,around=area.around}=hits[0];
  const length=Math.hypot(p[0]-q[0],p[1]-q[1]);
  check(length>0&&length<=parkingDepth+2*radius&&now.clear(q,q,radius)&&now.clear(q,toward,radius));
  // Resolving pre-existing overlap may only separate. A point merely near
  // a new wall on its far side cannot move through the wall to escape.
  const contact=clip(obstacle,p,q);
  check((!contact||contact[0]===0)&&!crossesWater(p,q));
  const swept=[Math.min(p[0],q[0]),Math.min(p[1],q[1]),Math.abs(p[0]-q[0]),Math.abs(p[1]-q[1])];
  for(const bridge of fw?.bridges??[])check(!clip(swept,...bridge.channel,channelHalf+radius));

  // Recover the prior ground classification by removing exactly the listed
  // new road edges, including bridges. A new junction must not mask an old
  // wall or turn an unknown tile into evidence. Leave all other lifts solid.
  const before=streetGround({...area,around,footways:fw&&{...fw,
   roads:(fw.roads??[]).filter(e=>!roads.has(key(district,e))),
   bridges:(fw.bridges??[]).filter(b=>!bridges.has(key(district,b.edge)))}},original);
  check(before.clear(p,q,radius));
  // Buildings and all other lifts were already swept by "before". Check
  // every current wet strip and rail as well, except for the one matched
  // rail. Neither a new patch of water nor missing terrain is traversable.
  const steps=Math.ceil(length/radius);
  for(let k=0;k<=steps;k++){
   const x=p[0]+(q[0]-p[0])*k/steps,y=p[1]+(q[1]-p[1])*k/steps;
   const i=Math.floor(x/840),j=streetRow(y);
   const old=before.lookup(i,j),cell=now.lookup(i,j);
   check(view.districtAt(x,y)===district&&(old.changed||old.tile)&&cell.changed);
   for(const solid of cell.bridgeSolids??[])check(same(solid,obstacle)||!clip(solid,p,q,radius));
  }
  return q;
 };
}
