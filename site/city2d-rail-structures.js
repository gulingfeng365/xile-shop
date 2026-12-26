// Candidate for the national map only. Keep bridge spans, terminal order
// and exclusion cuts fixed. Requires civil review before deployment.
import {covered} from './city2d-national-cover.js';
import {pixelsPerKm as km} from './city2d-grid.js';
const approach=.48*km;
export function nationalStructures(name,structures,length){
 const cuts=covered[name];
 if(!cuts||!['G113','G167'].includes(name))return structures;
 const spans=cuts.slice(1).map(([end],i)=>[cuts[i][1]+approach+1,end-approach-1]);
 return structures.map(([a,b,label])=>{
  const size=(b-a)*km;
  // The former G167 final bridge was beyond the national terminus.
  // Preserve its distance from that terminus in the shorter alignment.
  const preferred=name==='G167'&&b*km>length?length-(95.60492362540346-a)*km:a*km;
  let best;
  for(const [start,end] of spans){
   if(end-start<size)continue;
   const x=Math.min(end-size,Math.max(start,preferred));
   if(best==null||Math.abs(x-preferred)<Math.abs(best-preferred))best=x;
  }
  if(best==null)throw Error('No surveyed bridge clearance for '+name+' '+label);
  return [best/km,(best+size)/km,label];
 });
}
