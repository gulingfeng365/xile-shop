// Orthographic street camera. The horizontal plane is foreshortened;
// vertical brushwork is measured in the same pixels as the Ginkgo facades.
export const groundPitch=.62;
export const drivingLookTarget=(heading,speed)=>[Math.cos(heading)*speed*.15,Math.sin(heading)*speed*.1];

// Only the cosmetic street camera look-ahead eases. The caller still draws
// the real stopped vehicle at its real position and speed on the same frame.
export function createDrivingLook(){
 let x=0,y=0,last=null,lastContact=false,contactHold=0,settlingContact=false;
 function reset(){x=y=0;last=null;lastContact=false;contactHold=0;settlingContact=false;return [0,0]}
 return {reset,sample(t,{active,heading,speed,scale,contact=false}){
  if(!active||!Number.isFinite(t)||!Number.isFinite(heading)||!Number.isFinite(speed)||!(scale>0)||!Number.isFinite(scale))return reset();
  if(last===null){last=t;lastContact=contact;return [x,y]}
  if(t<=last)return [x,y];
  // A late render/background return cannot consume the whole camera offset.
  // Bound both elapsed smoothing time and CSS-pixel motion of each paint.
  const elapsed=Math.min(34,t-last);last=t;
  // A stopped civilian car stays visually pinned on the impact frame.
  // Avoid repeated bounce/recentre when input is still held against a hull.
  // Only the independent cosmetic lead settles; actual pose is untouched.
  if(contact&&!lastContact){contactHold=t+120;settlingContact=true}
  lastContact=contact;
  if(settlingContact&&t<contactHold)return [x,y];
  const [u,v]=drivingLookTarget(heading,speed),dx=u-x,dy=v-y;
  const distance=Math.hypot(dx,dy)*scale;
  const budget=settlingContact?Math.min(3,.18*elapsed):Math.min(12,.52*elapsed);
  if(distance&&distance<=Math.min(.2,budget)){x=u;y=v}
  else if(distance){
   const blend=Math.min(-Math.expm1(-elapsed/(settlingContact?260:140)),budget/distance);
   x+=dx*blend;y+=dy*blend;
  }
  if(settlingContact&&!contact&&Math.hypot(u-x,v-y)*scale<=.2)settlingContact=false;
  return [x,y];
 }};
}
// For world dimensions only. Upright sprites have their pitch baked in.
export const heightFactor=pitch=>Math.sqrt(1-pitch*pitch);
export function upright(c){
 if(!c.orbit)return;
 c.rotate(-c.orbit);
 if(!c.flatOrbit)c.scale(1,1/groundPitch)
}
// Upright street-model sprites face along the projected (not world-X)
// tangent of their already verified route. This is a cosmetic attribute
// only: player, registered actors and other styles retain their old facing.
export function modelStreetFacing(style,angle,original){
 const anonymous=style?.source==='anonymous-sealed-model-visual-only'&&
   style.formalPresence===false&&style.interactable===false&&style.solid===false;
 const local=style?.activitySource==='rebuild-ambient-model-v1'&&
   style.formalPresence===false&&style.modelOnly===true;
 if((!anonymous&&!local)||!Array.isArray(style.visualTravel)||style.visualTravel.length!==2||
    !style.visualTravel.every(Number.isFinite))return original;
 const [dx,dy]=style.visualTravel,n=Math.hypot(dx,dy);
 if(!(n>0))return original;
 const a=Number.isFinite(angle)?angle:0,u=dx*Math.cos(a)-dy*Math.sin(a);
 // The existing sprite has a frontal neutral look. When the path is
 // effectively vertical on screen, avoid arbitrary left/right flicker.
 return Math.abs(u)<=n*.075?0:Math.sign(u);
}
export function screenLift(a,h){
 const z=a?h/groundPitch:h;
 return [z*Math.sin(a),z*Math.cos(a)]
}

// A long vehicle cannot use its midpoint to decide whether a passenger
// by its last door is in front. Compare disjoint footprint intervals
// along the camera ray, retaining centre depth when no separation exists.
function relativeDepthRay(a,b,dx,dy,sx,sy){
 const gapX=Math.abs(dx)>a.rx+b.rx,gapY=Math.abs(dy)>a.ry+b.ry;
 if(gapY&&!gapX&&Math.abs(sy)>1e-6)return dy*sy;
 if(gapX&&!gapY&&Math.abs(sx)>1e-6)return dx*sx;
 return a.depth-b.depth
}
export function relativeDepth(a,b,angle){
 const dx=a.u-b.u,dy=a.v-b.v,sx=Math.sin(angle),sy=Math.cos(angle);
 return relativeDepthRay(a,b,dx,dy,sx,sy)
}
// A person near a corner can be closer than the facade even when
// farther than its centre. Only constrain objects sharing screen columns.
// Keep the existing painter order for unrelated pairs and break cycles
// (overlapping decorative footprints) in stable input order.
function orderBlock(group,angle,sx,sy){
 const walls=group.filter(o=>o.facade);
 if(!walls.length)return group;
 const sin=sx??Math.sin(angle),cos=sy??Math.cos(angle),absSin=Math.abs(sin),absCos=Math.abs(cos);
 const before=new Map();
 for(const wall of walls){
  for(const other of group){
   if(other===wall)continue;
   const dx=wall.u-other.u,dy=wall.v-other.v;
   const span=(wall.rx+other.rx)*absCos+(wall.ry+other.ry)*absSin;
   if(Math.abs(dx*cos-dy*sin)>span)continue;
   const delta=relativeDepthRay(wall,other,dx,dy,sin,cos);
   if(!delta)continue;
   const near=delta>0?wall:other,far=delta>0?other:wall;
   if(!before.has(near))before.set(near,new Set());
   before.get(near).add(far)
  }
 }
 const seen=new Set(),out=[];
 function paint(item){
  if(seen.has(item))return;
  seen.add(item);
  before.get(item)?.forEach(paint);
  out.push(item)
 }
 group.forEach(paint);
 return out
}
export function orderScene(items,angle){
 items.sort((a,b)=>a.depth-b.depth);
 const wide=items.filter(q=>q.long);
 if(!wide.length)return orderBlock(items,angle);
 // Preserve ordinary painter order within each strip. Adjacent strips
 // are delimited by trains, sorted along their common track normal.
 const sin=Math.sin(angle),cos=Math.cos(angle);
 const depth=(a,b)=>relativeDepthRay(a,b,a.u-b.u,a.v-b.v,sin,cos);
 wide.sort(depth);
 const strips=Array.from({length:wide.length+1},()=>[]);
 for(const item of items){
  if(item.long)continue;
  let slot=0;
  for(const rail of wide){
   if(depth(item,rail)<0)break;
   slot++
  }
  strips[slot].push(item)
 }
 return strips.flatMap((group,i)=>orderBlock(group,angle,sin,cos).concat(wide[i]||[]))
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
