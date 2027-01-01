// R1250 signed resident ordinary foot-route apron fallback. No routing
// expansion, approximate destination, street graph substitution or movement.
import {createHash} from 'node:crypto';
export const r1250WalkApronPin=Object.freeze({"owner":"144c57484e56777ef10cf8e84183737d481e4fce17e082f8caa6200b9eb0cdd3","parent":"fd8329a33c140240ff37d2a11821a21fdce86fa6e3cc0f4796a078711374331c","gzipParent":"68a8564f84a6af88bf254d7f985844df8da3e37ba2604e7ddeb8711cc37a30c5","candidate":"2d0f7dc12371bf7334ccc758bc85afdfc45c387d3d7b850c2c87818c5eca3e87","bytes":150551,"inverse":true,"spans":[[729,809],[77952,78111]]});
const edits=[{"a":"import {planFootway} from './city2d-rebuild-itinerary.js?v=w63owner3-nation296';","b":"import {planFootway} from './city2d-rebuild-itinerary.js?v=w63owner3-nation296';\nimport {linkApproachGround} from './city2d-rebuild-link-ground.js?v=w63owner3-nation296';"},{"a":"        const walk=ground.walk(start,to.point,{limit:to.station?24000:6000});\n        if(walk)route={mode:'walk',distanceM:walk.distanceM,walkM:walk.distanceM,","b":"        const limit=to.station?24000:6000;\n        let walk=ground.walk(start,to.point,{limit});\n        // An actual foot on a narrow retained curb or station apron can\n        // be physically clear but have no regular frontage anchor. Reuse\n        // the existing, same-resident apron connector only for that\n        // exact starting point; never widen the graph or the signed door.\n        if(!walk&&!transit&&!to.station&&point(start)&&point(to.point)&&\n           ground.clear(start)&&ground.clear(to.point)&&\n           ground.anchors(start).length===0&&ground.anchors(to.point).length>0){\n          const candidate=linkApproachGround(ground,[start]).walk(start,to.point,{limit});\n          if(candidate?.points?.length&&same(candidate.points[0],start)&&\n             same(candidate.points.at(-1),to.point)&&\n             candidate.points.every((p,i)=>point(p)&&(!i||ground.clear(candidate.points[i-1],p))))\n            walk=candidate;\n        }\n        if(walk)route={mode:'walk',distanceM:walk.distanceM,walkM:walk.distanceM,"}];
const sha=s=>createHash('sha256').update(s).digest('hex');
export function composeR1250WalkApron(source){
 if(typeof source!=='string'||sha(source)!==r1250WalkApronPin.parent)throw Error('R1250 exact session parent required');
 let candidate=source;
 for(const [i,{a,b}] of edits.entries()){
  const at=source.indexOf(a),span=r1250WalkApronPin.spans[i];
  if(source.split(a).length!==2||candidate.split(a).length!==2||at!==span[0]||at+a.length!==span[1])throw Error('exact original interval required');
  candidate=candidate.replace(a,b);
 }
 if(sha(candidate)!==r1250WalkApronPin.candidate)throw Error('candidate source hash');
 let back=candidate;
 for(const {a,b}of edits.slice().reverse()){
  if(back.split(b).length!==2)throw Error('inverse source interval');
  back=back.replace(b,a);
 }
 if(back!==source)throw Error('exact original inverse');
 return candidate;
}
