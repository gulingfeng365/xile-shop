import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {apricotLines} from '../site/city2d-apricot-lines.js';
import {compilePhysicalBus} from '../site/city2d-physical-bus.js';
import {makeBusSchedule,busGeometryStamp} from '../site/city2d-bus-schedule.js';
import {installation,instruction} from '../site/city2d-junction.js';
import {crossings} from './city2d-apricot-survey.mjs';
const w=region(simulate(0));
w.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(w,0,()=>{});
const seen=new Map();
function measure(s){
 const key=s.stops.map(x=>x.n).join('-');
 if(seen.has(key))return seen.get(key);
 const r=compilePhysicalBus(w,{...s,corridor:!!s.extension});
 if(!r||r.legs.some(l=>l.viaOriginal))throw Error(key);
 const nodes=new Map();
 for(const l of r.legs)for(const p of l.poses){
  const t=w.at(p.x,p.y);
  if(!nodes.has(t.key))nodes.set(t.key,installation(t))
 }
 const rows=crossings(makeBusSchedule(r,r.cycleMs),[...nodes.values()].filter(x=>x?.signal));
 const plan=r.legs.map((l,i)=>{
  const start=i?9000+r.legs[0].travel:0;
  return {key,stamp:busGeometryStamp(r),length:l.length,travel:l.travel,rows:rows.filter(v=>v.hold>=start&&v.hold<start+l.travel+9000).map(v=>[v.hold-start,v.center-start,v.clear-start,v.axis,v.node.key])}
 });
 seen.set(key,plan);return plan
}
const plans=apricotLines.map(g=>{
 const pairs=g.runs.map(measure);
 return [...pairs.map(a=>a[0]),...pairs.reverse().map(a=>a[1])]
});
console.log(JSON.stringify(plans));
