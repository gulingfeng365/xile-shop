// Orthographic street camera. The horizontal plane is foreshortened;
// vertical brushwork is measured in the same pixels as the Ginkgo facades.
export const groundPitch=.62;
export function upright(c){
 if(!c.orbit)return;
 c.rotate(-c.orbit);
 c.scale(1,1/groundPitch)
}
export function screenLift(a,h){
 const z=a?h/groundPitch:h;
 return [z*Math.sin(a),z*Math.cos(a)]
}

// A long vehicle cannot use its midpoint to decide whether a passenger
// by its last door is in front. Compare disjoint footprint intervals
// along the camera ray, retaining centre depth when no separation exists.
export function relativeDepth(a,b,angle){
 const dx=a.u-b.u,dy=a.v-b.v;
 const sx=Math.sin(angle),sy=Math.cos(angle);
 const gapX=Math.abs(dx)>a.rx+b.rx,gapY=Math.abs(dy)>a.ry+b.ry;
 if(gapY&&!gapX&&Math.abs(sy)>1e-6)return dy*sy;
 if(gapX&&!gapY&&Math.abs(sx)>1e-6)return dx*sx;
 return a.depth-b.depth
}
export function orderScene(items,angle){
 items.sort((a,b)=>a.depth-b.depth);
 const wide=items.filter(q=>q.long);
 if(!wide.length)return items;
 // Preserve ordinary painter order within each strip. Adjacent strips
 // are delimited by trains, sorted along their common track normal.
 wide.sort((a,b)=>relativeDepth(a,b,angle));
 const strips=Array.from({length:wide.length+1},()=>[]);
 for(const item of items){
  if(item.long)continue;
  let slot=0;
  for(const rail of wide){
   if(relativeDepth(item,rail,angle)<0)break;
   slot++
  }
  strips[slot].push(item)
 }
 return strips.flatMap((group,i)=>i<wide.length?[...group,wide[i]]:group)
}

// Trace the screen ray passing through the player's chest against the
// footprint of an occluder. A bus in the next lane can cover someone
// visually even though their feet are well outside its physical footprint.
export function coversPerson(dx,dy,a,rx,ry,height){
 const pitch=a?groundPitch:1;
 let near=0,far=(height-17)/pitch;
 for(const [p,d,r] of [[dx,Math.sin(a),rx],[dy,Math.cos(a),ry]]){
  if(Math.abs(d)<1e-6){
   if(Math.abs(p)>r)return false;
   continue
  }
  const u=(p-r)/d,v=(p+r)/d;
  near=Math.max(near,Math.min(u,v));far=Math.min(far,Math.max(u,v));
  if(far<near)return false
 }
 return true
}
