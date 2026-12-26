import {localLane,national,streetTrafficPace} from './city2d-grid.js';
import {upright as stand,screenLift} from './city2d-projection.js';
import {spineHalf,onRamp} from './city2d-network.js';
import {section,rail,express,laneOffset} from './city2d-corridors.js';
// Coordinates are shared with the traffic, pedestrian and navigation layers.
// Horizontal streets use right-hand traffic, 3 m lanes. Stop bars always
// precede the zebra crossing on the approaching lane.
const asphalt='#747f77',ivory='#f9efd0',sand='#e8d4a9',yellow='#f8d584';
function line(c,x,y,u,v,k,d=1){
 c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=d;c.strokeStyle=k;c.stroke()
}
function rect(c,x,y,w,h,k,r=0){
 c.fillStyle=k;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
}
export function layout(block={}){
 const {dy=0,place}=block;
 const city=place?.area?.city??place?.city??0;
 const rural=!!block.rural&&!place;
 const walk=!!place?.promenade;
 const cx=420+(place?.bend||0),cy=280+dy;
 return {cx,cy,city,rural,walk,signal:!rural&&!walk&&!block.lake,stop:Math.min(240,cx-185),end:560+dy}
}
function turning(c,x,y,s,t){
 c.save();c.translate(x,y);c.scale(s,t);c.translate(23,26);
 // A continuous curb return instead of a plus sign with square corners.
 c.beginPath();c.moveTo(49,46);c.lineTo(75,46);c.quadraticCurveTo(49,46,49,72);c.closePath();c.fillStyle=asphalt;c.fill();
 c.beginPath();c.moveTo(49,72);c.quadraticCurveTo(49,46,75,46);
 c.lineWidth=4;c.strokeStyle='#bba37c';c.stroke();c.lineWidth=2;c.strokeStyle=ivory;c.stroke();
 c.restore()
}
function studs(c,x,y,vertical){
 c.save();c.translate(x,y);if(vertical)c.rotate(Math.PI/2);
 rect(c,-12,0,24,7,'#f2bf59',1);
 for(let j=0;j<2;j++)for(let i=-10;i<12;i+=4)rect(c,i,1+j*3,1.6,1.6,'#b68137',.5);
 c.restore()
}
function arrow(c,x,y,a){
 c.save();c.translate(x,y);c.rotate(a);
 c.fillStyle='#f9f1d7cc';c.beginPath();
 for(const [u,v] of [[-12,-2],[3,-2],[1,-6],[14,0],[1,6],[3,2],[-12,2]])c.lineTo(u,v);
 c.closePath();c.fill();c.restore()
}
function drain(c,x,y){
 rect(c,x,y,15,5,'#4b5951',1);
 for(let i=2;i<15;i+=3)line(c,x+i,y+1,x+i,y+4,'#9b9a7c',1.3)
}
function platform(c,x,y){
 // Flag and shelter are on the north footway, curbside of westbound traffic.
 c.save();c.translate(x,y-27);
 rect(c,-58,-61,116,14,'#c6ac7e',3);rect(c,-58,-62,116,12,'#fae1a9',3);
 for(let i=-50;i<53;i+=10)rect(c,i,-58,6,3,'#c39a58',1);
 c.setLineDash([11,6]);
 line(c,-67,-43,67,-43,'#ffe2a2',2);
 c.setLineDash([]);
 for(const s of [-1,1])line(c,67*s,-43,76*s,-31,'#ffe2a2',2);
 c.restore()
}
// Country access retains the full driving envelope. Select the road class
// from the row or column alone so a change of tile never breaks a through road.
export function countryClass(index){
 const phase=((index%23)+23)%23;
 return phase===0?'collector':phase===6||phase===15?'gravel':'access'
}
function farmJunction(c,block,cy,end){
 const i=Math.round(block.x/840),j=Math.round(block.y/720);
 const roads=[{type:countryClass(i),vertical:true},{type:countryClass(j),vertical:false}];
 const order={access:0,gravel:1,collector:2};
 for(const {type,vertical} of roads.sort((a,b)=>order[a.type]-order[b.type])){
  c.save();
  if(vertical){c.translate(420,0);c.rotate(Math.PI/2)}
  else c.translate(0,cy);
  const length=vertical?end:840,centre=vertical?cy:420;
  const strip=(mid,w,color)=>{c.fillStyle=color;c.fillRect(0,mid-w/2,length,w)};
  if(type==='collector'){
   strip(0,164,'#b8aa75');strip(0,154,'#f4dfac');strip(0,144,asphalt);
   for(const d of [-1,1]){
    strip(d*65,2,'#eee2bc');
    // Paved country collectors retain a flush walking shoulder, not a curb.
    if(national)for(const [a,b] of [[0,centre-86],[centre+86,length]])
     if(b>a)rect(c,a,d*77-4,b-a,8,'#ceb98b')
   }
   for(let n=9;n<length-20;n+=42)if(Math.abs(n-centre)>92)rect(c,n,-1.5,22,3,yellow)
  }else{
   const gravel=type==='gravel',snow=block.climate==='snow';
   const base=snow?'#d4d5bd':gravel?'#d2b483':block.zone==='field'?'#b5c079':'#9cc271';
   strip(0,163,snow?'#dce2cd':gravel?'#aeaa65':'#abc674');
   strip(0,148,base);
   for(const d of [-1,1]){
    strip(d*36,57,snow?'#c1c9b6':gravel?'#dec396':'#c3c383');
    for(const track of [18,54]){
     strip(d*track,11,gravel?'#b9996c':'#bda875');
     strip(d*track,6,gravel?'#c8a773':'#d7c389')
    }
   }
   const seed=Math.abs(Math.imul(i+23,j+47));
   for(let n=0;n<68;n++){
    const u=(n*137+seed)%length,v=(n*n*31+seed)%142-71;
    c.fillStyle=n%3?'#ffedbb6e':'#94734970';c.fillRect(u,v,n%5+2,1.6)
   }
  }
  c.restore()
 }
}
// The walking apron is flush with real road geometry. Do not reuse it
// for park lake, coastal bridge, tram/rail avenue, or ordinary farm roads;
// those have their own dedicated approaches and waterways.
const roadHalf=(tile,axis,pos)=>tile.streetSection?.(axis,pos).half??144;
export function localFootwaySpan(tile,axis,a,side,bays=null){
 const {cx,cy,end,rural,walk}=layout(tile);
 if(tile.fourLane&&[-1,1].includes(side)){
  const m=axis==='horizontal'?cy:420;
  if(Math.abs(a-(axis==='horizontal'?420:cy))<=144)return null;
  const offset=roadHalf(tile,Number(axis==='vertical'),a)+17;
  return [m+side*offset-15,m+side*offset+15]
 }
 if(!tile.key||![-1,1].includes(side)||tile?.lake||tile?.harbor||tile?.avenue||rural)return null;
 if(axis==='vertical'){
  // A canal's crossing and railway flange retain their own surfaces;
  // a widened collector's existing roadDetails draws its vertical curb.
  if(walk||tile.network?.spine||tile.network?.closed*(a-cy)>0||
     a<0||a>end||Math.abs(a-cy)<localLane||tile.place?.canal&&a<101||
     tile.place?.city===1&&a>=692)return null;
  const mid=roadCenter(tile,a);
  const u=mid+side*(localLane+3),v=mid+side*(localLane+39);
  return [Math.min(u,v),Math.max(u,v)];
 }
 if(axis==='horizontal'){
  // Keep a clear strip behind the curbside stalls/bays. At zebra ends
  // the normal kerb/apron connects the crossing to this bypass.
  const w=tile.network?.spine?spineHalf(tile,cy)+2:walk?35:localLane+2;
  if(a<0||a>840||Math.abs(a-cx)<w)return null;
  const bypass=(bays??parkingBays(tile)).reduce((f,q)=>q.dir!==side?f:
   Math.max(f,Math.min(1,Math.max(0,(q.length/2+33-Math.abs(a-q.x))/18))),0);
  const u=cy+side*(localLane+4+bypass*35),v=cy+side*(localLane+40+bypass*35);
  return [Math.min(u,v),Math.max(u,v)];
 }
 return null;
}
// If a bounded route sampled only buildings, get off the actual street
// first. Each candidate is an orthogonal, swept step to a painted footway
// on this same road. This is not an alternate walk across a field.
export function surveyedCurbExit(tile,[x,y],target,clearEdge){
 if(!national||!tile?.key||tile.avenue||tile.harbor||tile.lake||tile.water||tile.place?.canal||
    tile.place?.promenade||tile.network?.spine||tile.network?.tunnel||
    ![x,y,target?.x,target?.y].every(Number.isFinite)||pedestrianRoadPlace(tile,x,y)!=='road')return null;
 const u=x-tile.x,v=y-tile.y,{cy,end,rural}=layout(tile);
 const gaps=tile.footwayRail;
 if(rural)return null;
 const bays=parkingBays(tile),candidates=[];
 const distance=(a,b)=>Math.hypot(target.x-a,target.y-b),prior=distance(x,y);
 for(const {axis,along,across,mid} of [
  {axis:'horizontal',along:u,across:v,mid:cy},
  {axis:'vertical',along:v,across:u,mid:roadCenter(tile,v)}
 ]){
  if(Math.abs(across-mid)>(tile.fourLane?roadHalf(tile,Number(axis==='vertical'),along):localLane))continue; // use the road we're already in
  for(const side of [-1,1]){
   const span=localFootwaySpan(tile,axis,along,side,bays);
   if(!span)continue;
   const cross=(span[0]+span[1])/2;
   const steps=Math.ceil(Math.abs(cross-across)/3);
   if(steps<7||steps>55)continue;
   const point=axis==='horizontal'?[u,cross]:[cross,v],a=tile.x+point[0],b=tile.y+point[1];
   if(point[0]<14||point[0]>826||point[1]<14||point[1]>end-14||prior-distance(a,b)<18)continue;
   let dry=true;
   for(let i=0;i<=steps&&dry;i++){
    const f=i/steps,px=u+(point[0]-u)*f,py=v+(point[1]-v)*f;
    dry=!gaps?.some(clear=>!clear(px,py,8));
   }
   if(!dry||!clearEdge(x,y,a,b))continue;
   candidates.push({point:[a,b],score:Math.hypot(x-a,y-b)+.8*distance(a,b)});
  }
 }
 return candidates.sort((a,b)=>a.score-b.score)[0]?.point??null;
}
// Only after the normal long-walk searches fail. A blocked frontage can
// face a wall even though the side zebra already under the same pavement
// leads towards the door. Check that exact stripe, with no diagonal snap.
export function surveyedStreetExit(tile,from,target,{groundPassable,edgePassable}){
 const [x,y]=from;
 if(!national||!tile?.key||tile.avenue||tile.harbor||tile.lake||tile.water||tile.busCourt||
    tile.place?.canal||tile.place?.promenade||tile.network?.spine||tile.network?.tunnel||
    ![x,y,target?.x,target?.y].every(Number.isFinite))return null;
 if(target.exactBusPoint||target.exactFootPoint||target.station?.point?.exactBusPoint||target.station?.point?.exactFootPoint)return null;
 const current=pedestrianRoadPlace(tile,x,y);
 if(current==='road'){
  const exit=surveyedCurbExit(tile,from,target,groundPassable);
  if(!exit)return null;
  const point=edgePassable(x,y,...exit)?exit:surveyedCurbExit(tile,from,target,(...leg)=>groundPassable(...leg)&&edgePassable(...leg));
  return {point,waiting:!point};
 }
 const {cx,cy,rural}=layout(tile);
 if(current||rural||tile.fourLane||tile.network?.closed)return null;
 const u=x-tile.x,v=y-tile.y,prior=Math.hypot(x-target.x,y-target.y);
 let waiting=false;
 for(const vertical of [true,false]){
  const axis=vertical?'vertical':'horizontal',across=vertical?u:v,along=vertical?v:u;
  const mid=vertical?roadCenter(tile,v):cy;
  if(Math.abs(Math.abs(along-(vertical?cy:cx))-streetZebraOffset)>12)continue;
  const side=Math.sign(mid-across),goal=vertical?target.x-tile.x:target.y-tile.y;
  if(side*(goal-mid)<=localLane)continue;
  const span=localFootwaySpan(tile,axis,along,side),near=localFootwaySpan(tile,axis,along,-side);
  if(!span||!near||across<near[0]||across>near[1]||
     !dryFootway(tile,axis,along,...span)||!dryFootway(tile,axis,along,...near))continue;
  const cross=(span[0]+span[1])/2;
  const point=vertical?[tile.x+cross,y]:[x,tile.y+cross];
  const distance=Math.abs(cross-across);
  if(distance>224||prior-Math.hypot(target.x-point[0],target.y-point[1])<16||
     pedestrianRoadPlace(tile,...point)!=null)continue;
  let road=0,marked=0;
  const n=Math.ceil(distance);
  for(let i=1;i<=n;i++){
   const a=x+(point[0]-x)*i/n,b=y+(point[1]-y)*i/n;
   if(tile.footwayRail?.some(clear=>!clear(a-tile.x,b-tile.y,8))){road=Infinity;break}
   const place=pedestrianRoadPlace(tile,a,b);
   if(place==='road')road+=distance/n;
   if(place==='zebra')marked+=distance/n;
  }
  if(road>8||marked<2*localLane-10||!groundPassable(x,y,...point))continue;
  if(edgePassable(x,y,...point))return {point,waiting:false};
  waiting=true;
 }
 return waiting?{point:null,waiting:true}:null;
}

// An interrupted long walk can end on a real painted zebra, where a
// coarse target in any direction hits a building. Prefer the nearest
// connected pavement unless the caller supplies a clear travel direction.
// The geometry proof remains independent from temporary vehicle occupancy.
export function surveyedZebraExit(tile,[x,y],{groundPassable,edgePassable,nearbyRoad=false,ordinaryLimit=8,target}){
 if(!national||!tile?.key||tile.avenue||tile.harbor||tile.lake||tile.water||tile.place?.canal||
    tile.place?.promenade||tile.network?.spine||tile.network?.tunnel||
    !['zebra','road'].includes(pedestrianRoadPlace(tile,x,y)))return null;
 // A resumed or interrupted leg may leave the walker just outside a
 // painted crossing. Only a short cardinal approach within eight units
 // of that same surveyed zebra qualifies. Preserve both collision sweeps
 // and use the existing <=192u zebra proof for the connected pavement.
 if(pedestrianRoadPlace(tile,x,y)==='road'){
  if(!nearbyRoad)return null;
  let waiting=false;const candidates=[];
  for(const [dx,dy] of [[0,-1],[0,1],[-1,0],[1,0]]){
   for(let d=1;d<=8;d++){
    const point=[x+dx*d,y+dy*d],place=pedestrianRoadPlace(tile,...point);
    if(place==null||point[0]<tile.x+14||point[0]>tile.x+826||point[1]<tile.y+14||
       point[1]>tile.y+layout(tile).end-14)break;
    if(place!=='zebra')continue;
    if(!groundPassable(x,y,...point))break;
    const exit=zebraPavement(tile,point,groundPassable,edgePassable,Math.max(0,ordinaryLimit-d),false);
    if(!exit)break;
    if(exit.waiting||!edgePassable(x,y,...point))waiting=true;
    else candidates.push({point:exit.point,approach:point,d:d+Math.hypot(exit.point[0]-point[0],exit.point[1]-point[1])});
    break;
   }
  }
  candidates.sort((a,b)=>a.d-b.d);
  const best=candidates[0];
  return best?{point:best.point,approach:best.approach,waiting:false}:waiting?{point:null,waiting:true}:null;
 }
 return zebraPavement(tile,[x,y],groundPassable,edgePassable,ordinaryLimit,true,target);
}
function zebraPavement(tile,[x,y],groundPassable,edgePassable,ordinaryLimit,onStripe,target){
 const u=x-tile.x,v=y-tile.y,{cy,end,rural}=layout(tile);
 if(rural)return null;
 const bays=parkingBays(tile),candidates=[];
 for(const {axis,along,across,mid} of [
  {axis:'horizontal',along:u,across:v,mid:cy},
  {axis:'vertical',along:v,across:u,mid:roadCenter(tile,v)}
 ]){
  const half=tile.fourLane?roadHalf(tile,Number(axis==='vertical'),along):localLane;
  if(Math.abs(across-mid)>half)continue;
  // Feet already on either inner lane of a wide zebra can be over
  // 192 units from the opposite curb. Only here can a centre waypoint
  // split the same painted line. A roadside approach already used its
  // extra waypoint and the outer lanes retain the short escape rule.
  const inner=onStripe&&tile.fourLane&&Math.abs(across-mid)<=half/2;
  let forward=0;
  if(inner&&Number.isFinite(target?.x)&&Number.isFinite(target?.y)&&
     !target.walkingProof&&!target.station?.point?.walkingProof){
   const [dx,dy]=axis==='horizontal'?[target.x-x,target.y-y]:[target.y-y,target.x-x];
   if(Math.abs(dy)>Math.abs(dx)&&Math.abs(across+dy-mid)>half+17)forward=Math.sign(dy);
  }
  for(const side of [-1,1]){
   const span=localFootwaySpan(tile,axis,along,side,bays);
   if(!span||!dryFootway(tile,axis,along,span[0],span[1]))continue;
   const cross=(span[0]+span[1])/2;
   const local=axis==='horizontal'?[u,cross]:[cross,v],point=[tile.x+local[0],tile.y+local[1]];
   const d=Math.hypot(point[0]-x,point[1]-y);
   if(d<.01||local[0]<14||local[0]>826||local[1]<14||local[1]>end-14)continue;
   let approach;
   if(d>192){
    if(!inner||Math.abs(cross-mid)>192||Math.abs(across-mid)>192)continue;
    approach=axis==='horizontal'?[x,tile.y+mid]:[tile.x+mid,y];
    if(pedestrianRoadPlace(tile,...approach)!=='zebra')continue;
   }
   let ordinary=0,left=false,valid=true;
   const n=Math.max(1,Math.ceil(d/2));
   for(let j=1;j<=n;j++){
    const f=j/n,a=x+(point[0]-x)*f,b=y+(point[1]-y)*f,place=pedestrianRoadPlace(tile,a,b);
    if(place==='road')ordinary+=d/n;
    if(left&&place!=null||ordinary>ordinaryLimit||tile.footwayRail?.some(clear=>!clear(a-tile.x,b-tile.y,8))){
     valid=false;break;
    }
    if(place==null)left=true;
   }
   if(!valid||!left||approach&&ordinary>0)continue;
   const clear=pass=>approach?pass(x,y,...approach)&&pass(...approach,...point):pass(x,y,...point);
   if(clear(groundPassable))candidates.push({point,d,approach,clear,preferred:side===forward});
  }
 }
 candidates.sort((a,b)=>Number(b.preferred)-Number(a.preferred)||a.d-b.d);
 if(!candidates.length)return null;
 // Recheck vehicle and walker occupancy for every leg before moving.
 const open=candidates.find(q=>q.clear(edgePassable));
 if(!open)return {point:null,waiting:true};
 return open.approach?{point:open.point,approach:open.approach,waiting:false}:{point:open.point,waiting:false};
}

function dryFootway(tile,axis,i,a,b){
 if(tile.water){
  const [cx,cy,rx,ry]=tile.water;
  const [u,v,r,t]=axis==='horizontal'?[cx,cy,rx,ry]:[cy,cx,ry,rx];
  const j=Math.max(a,Math.min(b,v));
  if(r>0&&t>0&&((i-u)/r)**2+((j-v)/t)**2<1)return false
 }
 return !tile.footwayRail?.some(clear=>[a,(a+b)/2,b].some(j=>
   !clear(axis==='horizontal'?i:j,axis==='horizontal'?j:i,3)));
}
function paintLocalFootways(c,tile){
 const bays=parkingBays(tile);
 for(const [axis,max] of [['horizontal',840],['vertical',560+(tile.dy||0)]])
 for(const side of [-1,1])for(let i=0;i<max;i+=4){
  const span=localFootwaySpan(tile,axis,i,side,bays);
  if(!span)continue;
  const [a,b]=span,w=Math.min(4,max-i);
  if(!dryFootway(tile,axis,i+2,a,b))continue;
  const fill=i%24===0?'#c4ad83':'#ebd9b1';
  if(axis==='horizontal')rect(c,i,a,w,b-a,fill);
  else rect(c,a,i,b-a,w,fill)
 }
}
// Bounds include the gaps between painted stripes, not the stop lines.
export const streetZebraOffset=106;
export function boulevardSideZebraY(road,side){
 return rail.mid+side*((road.tram?rail.half:express.half)+32)
}
// The boulevard painter shifts the entire crossing one lane out on a
// tram spine. The outer edge of its 20-unit strip is also the curb ramp.
export function boulevardZebraOffset(tile){
 return 86+(tile.avenue?.tram&&tile.network?.spine?localLane:0)
}
// Both the artist and the collision pass stop the raised section at
// the edge of the crossing. The rails themselves continue at grade.
export function boulevardDivider(tile){
 const throat=tile.network?.spine?2*localLane:localLane;
 return {gap:Math.max(throat,boulevardZebraOffset(tile)+10),half:tile.avenue.tram?74:8};
}
export function pedestrianRoadPlace(tile,x,y){
 if(!tile||tile.lake||tile.network?.tunnel||![x,y].every(Number.isFinite))return null;
 const u=x-tile.x,v=y-tile.y,{cx,cy,rural,walk}=layout(tile);
 if(tile.avenue){
  const road=tile.avenue,half=road.tram?rail.half:express.half;
  if([-1,1].some(d=>u>=352&&u<=488&&Math.abs(v-boulevardSideZebraY(road,d))<=24))return 'zebra';
  if(!road.bridge&&[-1,1].some(d=>Math.abs(u-(420+d*boulevardZebraOffset(tile)))<=10&&
       v>=rail.mid-half+3&&v<=rail.mid-half+3+5*(Math.ceil(half/5)-1)+5.5))return 'zebra';
  return onRoad(tile,x,y)?'road':null;
 }
 if(tile.fourLane){
  const a=Math.abs(u-420),b=Math.abs(v-cy);
  const h=roadHalf(tile,0,u),k=roadHalf(tile,1,v);
  if(!rural&&(Math.abs(a-166)<=12&&b<=h||Math.abs(b-166)<=12&&a<=k))return 'zebra';
  return a<=k||b<=h?'road':null
 }
 if(tile.busCourt&&u<365&&v>=cy-144&&v<=cy-70)return 'road';
 if(walk&&Math.abs(u-cx)<=27&&v>=cy-70&&v<=cy+70)return 'zebra';
 if(!rural&&!walk&&[-1,1].some(d=>
  Math.abs(u-(cx+d*streetZebraOffset))<=12&&v>=cy-68&&v<=cy+67.8||
  Math.abs(v-(cy+d*streetZebraOffset))<=12&&u>=cx-68&&u<=cx+68.3
 ))return 'zebra';
 const along=Math.abs(v-cy)<localLane;
 const across=!walk&&!(tile.network?.closed*(v-cy)>0)&&
  (tile.network?.spine?Math.abs(u-420)<spineHalf(tile,v):Math.abs(u-roadCenter(tile,v))<=localLane);
 return along||across?'road':null;
}
// Route cost is separate from collision/traffic classification. Prefer the
// same painted walkways that streetSurface/districtStreet use; a missing
// urban pavement or country shoulder never becomes an invented obstacle.
export function onLocalFootway(tile,x,y){
 // districtStreet paints the same 34-unit apron on widened rural
 // approaches. Ordinary farm roads still have their own flush verge.
 if(!tile||tile.rural&&!tile.fourLane||tile.lake||tile.harbor||tile.avenue)return false;
 const u=x-tile.x,v=y-tile.y;
 for(const [axis,a,b] of [['horizontal',u,v],['vertical',v,u]])for(const side of [-1,1]){
  const span=localFootwaySpan(tile,axis,a,side);
  if(span&&b>=span[0]&&b<=span[1]&&dryFootway(tile,axis,a,span[0],span[1]))return true;
 }
 return false;
}

// The old 80-unit shoulder is now in the outer lane of a widened road.
// Leave the carriageway at right angles, then follow the painted apron
// only as far as the next cross street or taper. No unmarked crossing is
// implied by this leg, and the original long-walk destination is retained.
export function surveyedWideShoulder(tile,from,target,{groundPassable,edgePassable}){
 if(!national||!tile?.fourLane||!tile.rural||tile.place||tile.water||tile.lake||tile.harbor||
    tile.network||tile.avenue||tile.busCourt||!Array.isArray(from)||from.length!==2||
    ![...from,target?.x,target?.y].every(Number.isFinite)||
    target.exactBusPoint||target.exactFootPoint||target.station?.point?.exactBusPoint||
    target.station?.point?.exactFootPoint||pedestrianRoadPlace(tile,...from)!=='road')return null;
 const [x,y]=from,dx=target.x-x,dy=target.y-y,vertical=Math.abs(dy)>Math.abs(dx);
 const along=vertical?dy:dx,across=vertical?dx:dy;
 if(Math.abs(along)<320||Math.abs(across)>Math.abs(along)*.22)return null;
 const axis=vertical?'vertical':'horizontal',start=vertical?y-tile.y:x-tile.x;
 const {cy,end}=layout(tile),cross=vertical?cy:420,bound=vertical?end:840;
 const direction=Math.sign(along);
 if(Math.abs(start-cross)<=144+17||start<14||start>bound-14)return null;
 const run=Math.min(280,direction>0?bound-14-start:start-14,
  direction*(cross-start)>0?Math.abs(cross-start)-144-17:Infinity);
 if(run<24)return null;
 const at=(a,b)=>vertical?[tile.x+b,tile.y+a]:[tile.x+a,tile.y+b];
 const prior=Math.hypot(dx,dy),choices=[];
 for(const side of [1,-1]){
  const span=localFootwaySpan(tile,axis,start,side);
  if(!span)continue;
  const centre=(span[0]+span[1])/2,entry=at(start,centre);
  const lateral=Math.hypot(entry[0]-x,entry[1]-y);
  if(lateral>192||!groundPassable(x,y,...entry))continue;
  const finish=at(start+direction*run,centre);
  const gain=prior-Math.hypot(target.x-finish[0],target.y-finish[1]);
  if(gain<16||!groundPassable(...entry,...finish))continue;
  // On a narrowing arm the centre of one cross section need not be
  // on the pavement a few metres later. Check the entire second leg.
  let clear=true;
  for(let i=0,n=Math.ceil(run/2);i<=n;i++){
   const a=start+direction*run*i/n;
   const strip=localFootwaySpan(tile,axis,a,side);
   if(!strip||centre<strip[0]+7||centre>strip[1]-7||!dryFootway(tile,axis,a,...strip)){
    clear=false;break;
   }
  }
  if(clear)choices.push({path:[entry,finish],score:lateral-gain});
 }
 for(const {path} of choices.sort((a,b)=>a.score-b.score)){
  if(edgePassable(x,y,...path[0])&&edgePassable(...path[0],...path[1]))return {path,waiting:false};
 }
 return choices.length?{path:null,waiting:true}:null;
}
export function pedestrianWalkingPenalty(tile,x,y){
 const place=pedestrianRoadPlace(tile,x,y);
 if(place==='zebra')return .035;
 if(place==='road'||onRoad(tile,x,y))return 1;
 if(!tile||tile.rural||tile.lake||tile.harbor||tile.avenue||onLocalFootway(tile,x,y))return 0;
 const u=x-tile.x,v=y-tile.y;
 // The original home street (key 0) uses the base painter's curb strips.
 const {cx,cy}=layout(tile);
 if(Math.abs(u-cx)>=74&&Math.abs(v-cy)>=localLane+2&&Math.abs(v-cy)<=localLane+20)return 0;
 return .12;
}
function districtStreet(c,block){
 const cy=440,mid=420;
 c.save();
 // Paint both pedestrian aprons first, then both road surfaces. Crossings
 // stay clear and the far kerb is continuous right through the tile seam.
 const arms=[];
 for(const axis of [0,1])for(const d of [-1,1]){
  const center=axis?cy:mid,end=axis?(d>0?280:440):420;
  const width=z=>roadHalf(block,axis,center+d*z);
  const taper=width(end)<144;
  const points=[0,140];
  if(taper)for(let z=148;z<end;z+=8)points.push(z);
  points.push(end);
  arms.push({axis,d,end,width,points,taper})
 }
 for(const apron of [34,0])for(const {axis,d,end,width,points} of arms){
  c.save();c.translate(mid,cy);if(axis)c.rotate(Math.PI/2);
  c.beginPath();
  for(const z of points)c.lineTo(z*d,-width(z)-apron);
  for(let i=points.length-1;i>=0;i--){
   const z=points[i];c.lineTo(z*d,width(z)+apron)
  }
  c.closePath();c.fillStyle=apron?'#d8c7a3':asphalt;c.fill();
  if(apron)for(let z=168;z<end;z+=24)for(const side of [-1,1]){
   const h=width(z);line(c,z*d,h*side,z*d,(h+34)*side,'#c4af89')
  }
  c.restore()
 }
 for(const {axis,d,end,width,taper} of arms){
  c.save();c.translate(mid,cy);if(axis)c.rotate(Math.PI/2);
  for(const side of [-1,1]){
   const step=taper?8:end;
   for(let z=145;z<end;z+=step){
    const next=Math.min(z+step,end);
    line(c,z*d,(width(z)-4)*side,next*d,(width(next)-4)*side,ivory,2)
   }
   line(c,196*d,3*side,d*end,3*side,yellow,2);
   for(let z=207;z<end;z+=39){
    const next=Math.min(z+19,end);
    if(width(next)>105)line(c,z*d,72*side,d*next,72*side,ivory,2)
   }
  }
  if(!block.rural){
   const h=Math.floor((width(178)-4)/12)*12;
   for(let j=-h;j<h;j+=12)rect(c,d*166-12,j,24,6,ivory);
   line(c,d*190,-d*6,d*190,-d*(width(190)-6),ivory,4)
  }
  // Only the outbound side loses its outer lane.
  if(taper&&end>=360){
   const z=end-161;
   arrow(c,z*d,d*(width(z)-34),d>0?-.42:Math.PI-.42)
  }
  c.restore()
 }
 if(block.place?.canal){
  for(const x of [240,592])for(let y=0;y<95;y+=16){
   rect(c,x,y,8,15,'#774d36');rect(c,x,y,8,5,'#f3cf79')
  }
 }
 c.restore()
}
export function streetSurface(c,block={key:0}){
 if(block.fourLane)return districtStreet(c,block);
 const {city,cx,cy,rural,walk,stop,end}=layout(block);
 if(rural&&block.roadTier==null&&!block.network&&!block.avenue&&!block.center&&!block.harbor&&!block.lake){
  farmJunction(c,block,cy,end);return
 }
 const bend=cx-420;
 c.save();c.lineCap='butt';c.lineJoin='round';
 if(national&&block.key)paintLocalFootways(c,block);
 function avenue(color,width){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(420,0);
  if(bend){for(let v=8;v<=end;v+=8)c.lineTo(roadCenter(block,v),v)}else c.lineTo(420,end);
  c.stroke()
 }
 if(!walk){
  if(block.place?.walkSide)for(const [k,w] of [['#7aa05d',172],['#efd296',151],['#ffedc0',123]])avenue(k,w);
  for(const [k,w] of [['#b49e79',157],[ivory,152],['#586b62',147],[asphalt,localLane*2]])avenue(k,w);
  c.save();c.setLineDash([19,17]);avenue(yellow,3);c.restore()
 }
 // Walkable paving behind both curbs. Each section terminates before the
 // junction, keeping pedestrian ramps clear even on curved streets.
 for(const [a,b] of [[0,cx-74],[cx+74,840]]){
  for(const side of [-1,1]){
   const y=cy+side*(localLane+2),foot=side===-1?y-17:y;
   rect(c,a,foot,b-a,18,rural?'#e1ce9f':sand);
   for(let n=a+12;n<b;n+=24)line(c,n,foot,n,foot+17,'#ae91615c');
   line(c,a,y,b,y,'#a89171',6);line(c,a,y-side*2,b,y-side*2,ivory,3)
  }
 }
 rect(c,0,cy-localLane,840,localLane*2,asphalt);
 // Subtle twin worn strips, local patches and aggregate instead of flat fills.
 for(const d of [-1,1])for(const k of [-1,1])rect(c,0,cy+d*36+k*18-3,840,6,'#3b52480e');
 for(let n=0;n<390;n++){
  const x=(n*1997+cx*13)%840,y=(n*n*13+n*41)%143;
  rect(c,x,cy+y-71,1+n%3,.8,n%2?'#bfc4a52b':'#3c47392e')
 }
 for(let n=0;n<840;n+=42){
  if(!walk&&Math.abs(n+11-cx)<120)continue;
  if(walk&&Math.abs(n+11-cx)<48)continue;
  rect(c,n+8,cy-1.5,21,3,yellow,1)
 }
 if(!rural)platform(c,stop,cy);
 if(block.roadTier!=null||block.area==='喜乐城 · 联邦大道'){
  // Flush markers, dashed edge treatment and textured service shoulders.
  for(const dir of [-1,1]){
   const edge=cy+dir*66;
   for(const [a,b] of [[0,cx-148],[cx+148,840]]){
    line(c,a,edge,b,edge,'#f7f1dfbb',2);
    for(let k=a+12;k<b-8;k+=28){
     rect(c,k,edge-dir*4,4,2,'#ffe4a8',1);
     rect(c,k,cy+dir*82,14,3,block.roadTier!=null?'#fff3cf':'#c27751',1)
    }
    if(block.roadTier>=2){
     line(c,a,cy+dir*3,b,cy+dir*3,yellow,2);
     for(let k=a+36;k<b-25;k+=88)arrow(c,k,cy+dir*36,dir===1?0:Math.PI)
    }
   }
  }
 }
 if(walk){
  // A continuous pedestrian mall meets the carriageway at a raised crossing.
  rect(c,cx-35,cy-72,70,144,'#b37951');
  for(let i=0;i<16;i++)rect(c,cx-27,cy-70+i*9,54,5,ivory,1);
  for(const s of [-1,1]){
   rect(c,cx+s*48-2,cy+(s<0?3:-70),4,67,ivory);
   studs(c,cx,cy+(s>0?75:-82),false)
  }
 }else{
  for(const s of [-1,1])for(const t of [-1,1])turning(c,cx,cy,s,t);
  for(const s of [-1,1]){
   // Approach-only stop lines. Southbound vehicles use the west half.
   const a=cx+s*streetZebraOffset,b=cy+s*streetZebraOffset;
   if(!rural){
    for(let k=0;k<14;k++){
     rect(c,a-12,cy-68+k*10,24,5.8,ivory,1);
     rect(c,cx-68+k*10,b-12,6.3,24,ivory,1)
    }
    studs(c,a,cy-81,false);studs(c,a,cy+73,false);
    studs(c,cx-75,b,true);studs(c,cx+82,b,true);
    arrow(c,cx+s*161,cy-s*36,s===1?Math.PI:0);
    if(!bend)arrow(c,cx+s*36,cy+s*154,-s*Math.PI/2);
    rect(c,cx-1.95,b-15,3.9,30,asphalt);
    line(c,cx+s*128,cy-s*2,cx+s*128,cy-s*69,ivory,3.5);
    line(c,cx+s*3,cy+s*128,cx+s*69,cy+s*128,ivory,3.5);
    drain(c,cx+s*119,cy-71);drain(c,cx+s*119,cy+66)
   }else{
    for(let n=0;n<5;n++){
     const x=cx+s*(8+n*8),y=cy+s*96;
     c.fillStyle=ivory;c.beginPath();c.moveTo(x-3,y);c.lineTo(x+3,y);c.lineTo(x,y+s*6);c.fill()
    }
   }
   const outside=cx+s*(rural?88:121);
   const roadEnd=cx+s*(rural?118:140);
   line(c,outside,cy,roadEnd,cy,yellow,2.8);
   for(const a of [-1,1]){
    const left=s===-1?0:cx+106,right=s===-1?cx-106:840;
    line(c,left,cy+a*70,right,cy+a*70,rural?'#e6dcb5':'#ced0ad',1.35)
   }
  }
 }
 if(!rural){
  for(const bay of parkingBays(block)){
   const a=bay.x-bay.length/2,half=national?curbBayHalf:14;
   rect(c,a,bay.y-half,bay.length,half*2,'#ada386',4);
   rect(c,a+1,bay.y-half+1,bay.length-2,half*2-2,'#858c7d',3);
   const u=bay.y+bay.dir*(half-4);
   for(const z of [a+4,a+bay.length-4]){
    line(c,z,bay.y-bay.dir*(half-3),z,u,ivory,2);
    line(c,z,u,z+(z<a+10?9:-9),u,ivory,2)
   }
   c.font='bold 14px system-ui';c.fillStyle='#f4efd3';c.textAlign='center';
   c.fillText('P',bay.x,bay.y+5)
  }
 }
 if(city===1&&block.place&&!walk){
  // Keep the railway flange and crossing boards above the street material.
  for(const y of [695,710]){rect(c,350,y,140,5,'#514e42');rect(c,350,y,140,2,'#958c78')}
 }
 if(block.roadWorks){
  for(const x of [330,510]){
   rect(c,x-4,cy+82,8,34,'#563e2d');
   rect(c,x-26,cy+66,52,24,'#f5b44b');
   c.font='bold 13px system-ui';c.fillStyle='#5f3928';c.textAlign='center';
   c.fillText('施工',x,cy+83)
  }
 }
 c.restore()
}
// Shared road reference used by the painted stop bar, the patrol, and traffic.
export function roadSignalGround(tile,geometry=layout(tile)){
 if(tile.fourLane)return {x:tile.x+420,y:tile.y+440,bars:[190,190]};
 const spine=!!tile.network?.spine,avenue=tile.avenue;
 const half=avenue?(avenue.tram?rail:express).half:72;
 // On tram boulevards the outer arterial lane is one lane farther
 // from the centre. Hold cross traffic outside its full width.
 const avenueBar=109+(avenue?.tram&&spine?localLane:0);
 return {x:tile.x+(avenue||spine?420:geometry.cx),y:tile.y+(avenue?rail.mid:geometry.cy),
  bars:[avenue?avenueBar:spine?188:128,half+(spine?54:avenue?38:56)]}
}

export function signalPhase(t){
 const paced=Number.isFinite(t)?t*streetTrafficPace:t;
 const ms=((paced+2500)%10000+10000)%10000;
 const phase=n=>n<4010?2:n<4750?1:0;
 return [phase(ms),phase((ms+5000)%10000)]
}
export function junctionLights(c,tile,t,override){
 const {cx,cy,signal}=layout(tile);
 if(!signal||tile.network?.closed)return;
 const phases=override||signalPhase(t);
 c.save();c.translate(tile.x+cx,tile.y+cy);
 for(const [x,y,axis] of [[-85,-86,0],[85,86,0],[-85,86,1],[85,-86,1]]){
  const u=x;
  c.save();if(tile.fourLane)c.translate(Math.sign(x)*74,Math.sign(y)*74);else if(tile.network?.spine)c.translate(Math.sign(u)*76,0);
  if(c.orbit){c.translate(x,y);stand(c);c.translate(-x,-y)}
  rect(c,x-2,y-25,4,26,'#39473e',1);rect(c,x-5,y-3,10,5,'#495146',2);
  rect(c,x-6,y-49,12,28,'#273b34',4);
  rect(c,x-7,y-50,14,4,'#4e6254',2);
  for(let j=0;j<3;j++){
   const on=phases[axis]===j;
   c.fillStyle=on?['#ff684d','#ffdc68','#7df3ad'][j]:'#556157';
   c.beginPath();c.arc(x,y-42+j*8,3.35,0,Math.PI*2);c.fill()
  }
  c.restore()
 }
 c.restore()
}

export function roadCenter(tile,v){
 const bend=tile.place?.bend||0;
 if(!bend)return 420;
 const q=Math.max(0,Math.min(1,v/(tile.dy+145),(560+tile.dy-v)/195));
 return 420+bend*q*q*(3-2*q)
}

// A tram boulevard replaces the district painter. Its cross street,
// stripes, signals and camera feet stay at x=420 even on a plot with a
// bend. Use only when the existing surveyed bus path fails clearance.
export function busApproachX(tile,v){
 return national&&tile.avenue?.tram?420:roadCenter(tile,v);
}

// At the centre of a tram crossing the full-size bus needs the outer
// traffic lane for its swept front corner to stay outside the platform.
// Keep the existing row reference for local roads and non-tram turns.
export function busTurnLaneY(tile,streetY,direction){
 return national&&tile?.avenue?.tram?tile.y+rail.mid+direction*rail.outer:
  streetY+direction*localLane/2;
}
// Bay coordinates drive striping, parking assistance and the driving envelope.
// Registered street pickups reserve a 44-unit-wide marked bay.
const curbBayHalf=22;
export function parkingBays(block){
 const {cx,cy,rural}=layout(block);
 // The core painter has no lot boxes. At these offsets the actual bank
 // and supermarket occupy the shoulders, including their entrances.
 if(rural||block.lake||block.avenue||block.fourLane||block.busCourt||national&&block.key===0)return [];
 const slots=[];
 const right=Math.min(700,cx+178),half=national?curbBayHalf:10;
 for(const [u,v,length,dir] of [[right,cy+86,126,1],[right+132,cy+86,105,1],[cx+164,cy-86,122,-1]]){
  if(u+length>836)continue;
  // Keep front doors and kiosks usable. A dedicated bay must not overlap trees.
  if((block.boxes||[]).some(([a,b,w,h])=>u<a+w&&u+length>a&&v-half<b+h&&v+half>b))continue;
  if(national&&block.key&&(block.boxes||[]).some(([a,b,w,h])=>w>100&&u-10<a+w&&u+length+10>a
     &&b<Math.max(v+16*dir,v+49*dir)&&b+h>Math.min(v+16*dir,v+49*dir)))continue;
  slots.push({x:u+length/2,y:v,length,dir})
 }
 return slots
}
export function onRoad(tile,x,y){
 if(!tile)return false;
 const u=x-tile.x,v=y-tile.y,dy=v-tile.dy-280;
 if(tile.fourLane)return Math.abs(dy)<=roadHalf(tile,0,u)||Math.abs(u-420)<=roadHalf(tile,1,v);
 if(tile.busCourt&&u<365&&dy>=-144&&dy<=-70)return true;
 if(tile.lake)return Math.abs(dy)<=localLane||Math.abs(u-420)<=localLane;
 if(onRamp(tile,u,v))return true;
 if(tile.network?.spine&&Math.abs(u-420)<spineHalf(tile,v))return true;
 if(tile.avenue){
  if(Math.abs(u-420)<=localLane)return true;
  const {mid,half,mix}=section(tile.avenue,u),side=Math.abs(v-mid);
  return side<half&&(side>(tile.avenue.tram?rail.clear:8)*mix)
 }
 if(Math.abs(dy)<localLane)return true;
 if(tile.network?.closed*dy>0)return false;
 if(!tile.place?.promenade&&Math.abs(u-roadCenter(tile,v))<=localLane)return true;
 if(Math.abs(dy)>109)return false;
 return parkingBays(tile).some(b=>Math.abs(u-b.x)<b.length/2+24&&Math.abs(v-b.y)<curbBayHalf)
}

// Nearly straight steering keeps following the road surface through bends.
// The driver's sideways movement still applies in full; this only adds the
// change in the road beneath the car, not a pull towards the lane centre.
export function throughLane(tile,u,d){
 if(!tile.avenue)return tile.dy+280+d*localLane/2;
 const {mid,mix}=section(tile.avenue,u);
 return mid+d*(laneOffset(tile.avenue.tram,mix))
}
export function followLane(tile,u,v,dx,dy){
 if(tile.fourLane&&tile.streetSection){
  // Retain steering input. Straight travel in an outer lane follows the
  // loss of one lane on approach; entering from a narrow street stays inside.
  const axis=Math.abs(dy)>Math.abs(dx)?1:0;
  const along=axis?dy:dx,across=axis?dx:dy,a=axis?v:u,b=axis?u-420:v-440;
  if(along&&Math.abs(across/along)<.065&&Math.abs(b)>36){
   const half=roadHalf(tile,axis,a),next=roadHalf(tile,axis,a+along);
   if(next<half&&Math.abs(b)<=half){
    const assist=Math.min(1,(.065-Math.abs(across/along))/.025);
    const correction=-Math.sign(b)*Math.min(Math.abs(b)-36,half-next)*assist;
    if(axis)dx+=correction;else dy+=correction
   }
  }
  return [dx,dy]
 }
 if(dy&&tile.place?.bend&&!tile.avenue&&Math.abs(u-roadCenter(tile,v))<52){
  // A phone thumb or rotated camera rarely lands on the exact world axis.
  // Up to ~2.3° retain the curve correction, blending to zero by ~3.7°.
  // Deliberate steering, no input, and the unassisted drive envelope retain
  // their existing behavior. The input's own lateral offset is never eaten.
  const alignment=Math.abs(dx/dy);
  const assist=Math.max(0,Math.min(1,(.065-alignment)/.025));
  dx+=assist*(roadCenter(tile,v+dy)-roadCenter(tile,v))
 }else if(Math.abs(dy)<.001&&tile.avenue?.edge){
  const road=tile.avenue,prev=section(road,u),next=section(road,u+dx);
  const side=Math.sign(v-prev.mid)||Math.sign(dx);
  // A driver can enter the taper off-centre, e.g. after turning around.
  // Carry the same fraction of the clear lane into the next cross-section.
  const error=v-throughLane(tile,u,side);
  const room=q=>{
   const centre=laneOffset(road.tram,q.mix);
   return side*error<0?centre-(road.tram?rail.clear:8)*q.mix:q.half-centre
  };
  dy+=throughLane(tile,u+dx,side)+error*room(next)/room(prev)-v
 }
 return [dx,dy]
}

// Tree ground clearance uses the final road plan, not the unbent block grid.
// Allow crowns to shade the road from a real verge; keep roots and their
// collision footprints out of lanes, curb ramps and marked paths.
export function roadTreeClear(tile,u,v){
 const {cy,walk}=layout(tile);
 if(tile.lake){
  const loop=[[174,493],[174,213],[532,178],[660,437]];
  const segments=loop.map(([x,y],i)=>[x,y,...loop[(i+1)%loop.length],27]).concat([
   [0,440,174,440,25],[840,440,660,437,25],[420,0,420,190,25],
   [420,720,420,462,25],[420,600,300,637,18]
  ]);
  return segments.every(([x,y,a,b,w])=>{
   const dx=a-x,dy=b-y,f=Math.max(0,Math.min(1,((u-x)*dx+(v-y)*dy)/(dx*dx+dy*dy)));
   return Math.hypot(u-x-f*dx,v-y-f*dy)>w+18
  })
 }
 // Sample the actual trunk box, including a short safety verge for walkers.
 const bays=national&&tile.key?parkingBays(tile):[];
 for(const a of [u-12,u,u+12])for(const b of [v-13,v,v+5]){
  if(onRamp(tile,a,b)||tile.fourLane&&(Math.abs(b-cy)<=roadHalf(tile,0,a)+34||Math.abs(a-420)<=roadHalf(tile,1,b)+34))return false;
  if(national)for(const side of [-1,1]){
   const h=localFootwaySpan(tile,'horizontal',a,side,bays),k=localFootwaySpan(tile,'vertical',b,side);
   if(h&&b>=h[0]&&b<=h[1]||k&&a>=k[0]&&a<=k[1])return false
  }
  if(tile.avenue){
   const {mid,half}=section(tile.avenue,a),spine=tile.network?.spine;
   if(Math.abs(b-mid)<=half+20||Math.abs(a-420)<=(spine?spineHalf(tile,b)+15:79))return false;
  }else{
   const band=tile.place?93:tile.rural?83:91;
   if(Math.abs(b-cy)<=band)return false;
   const closed=tile.network?.closed&&tile.network.closed*(b-cy)>0;
   const edge=tile.network?.spine?spineHalf(tile,b)+15:walk?39:closed?65:tile.place?99:79;
   const middle=tile.network?.spine||closed?420:roadCenter(tile,b);
   if(Math.abs(a-middle)<=edge)return false;
   // Curb-return arcs and striped approach crossings extend past the lanes.
   if(!walk&&!closed&&!tile.rural&&Math.abs(a-roadCenter(tile,cy))<=98&&Math.abs(b-cy)<=131)return false;
  }
 }
 return true
}

export function prepareRoadPlantings(tile){
 const removed=new Set();
 tile.trees=tile.trees.filter(([u,v])=>{
  if(roadTreeClear(tile,u,v))return true;
  removed.add((u-11)+'/'+(v-12));
  return false
 });
 if(removed.size)tile.boxes=tile.boxes.filter(([u,v,w,h])=>
  !(w===22&&h===16&&removed.has(u+'/'+v)));
 if(national&&tile.key){
  const bayDoors=parkingBays(tile);
  tile.trees=tile.trees.filter(([u,v])=>bayDoors.every(bay=>Math.hypot(u-bay.x,v-bay.y)>=72));
  tile.boxes=tile.boxes.filter(([a,b,w,h])=>!(w===22&&h===16)||tile.trees.some(([u,v])=>u-11===a&&v-12===b));
 }
 // The scenic grove was previously drawn separately without regard to the
 // road or any matching root collider. Admit only valid, distinct roots.
 if(tile.center&&tile.zone==='forest'){
  tile.roadPlantedScenery=true;
  const roots=new Set(tile.trees.map(([u,v])=>u+'/'+v));
  for(const l of tile.lots)for(let k=0;k<6;k++){
   const u=l.u-134+k*51,v=l.v-158-k%2*56,key=u+'/'+v;
   if(roots.has(key)||!roadTreeClear(tile,u,v))continue;
   roots.add(key);
   tile.trees.push([u,v,tile.area==='红枫谷'?2:k%2]);
   tile.boxes.push([u-11,v-12,22,16])
  }
 }
 return tile
}

// The same instance positions drive the post sprite, ground illumination
// and exact post base. Power and visual state come from the official day.
export function installStreetLights(tile,coreBoxes=[]){
 if(tile.streetLights)return tile.streetLights;
 const fixtures=tile.streetLights=[];
 if(tile.lake||tile.harbor)return fixtures;
 const {cx,cy,end,rural}=layout(tile),boxes=tile.boxes??[];
 const oldX=tile.network?.spine?583:522;
 if(tile.key)tile.boxes=boxes.filter(([x,y,w,h])=>!(x===oldX&&y===tile.dy+169&&w===9&&h===20));
 const opaque=[...(tile.boxes??[]),...coreBoxes];
 const overlaps=(x,y,r)=>opaque.some(([a,b,w,h])=>x+r>=a&&x-r<=a+w&&y+r>=b&&y-r<=b+h);
 function admit(x,y,reach,height=54){
  if(x<14||x>826||y<14||y>end-12||overlaps(x,y,9)||
     onRoad(tile,tile.x+x,tile.y+y)||tile.footwayRail?.some(clear=>!clear(x,y,13)))return;
  if(tile.water){
   const [a,b,rx,ry]=tile.water;
   if(((x-a)/(rx+11))**2+((y-b)/(ry+11))**2<=1)return
  }
  if(tile.place?.canal&&y<108||tile.place?.city===1&&y>679&& !tile.avenue)return;
  if(fixtures.some(p=>Math.hypot(p.x-x,p.y-y)<85))return;
  fixtures.push({x,y,height,reach,base:[x-3,y-4,6,8]});
 }
 if(tile.avenue){
  for(const side of [-1,1])for(const x of side<0?[63,253,592,788]:[97,293,639,804]){
   const {mid,half}=section(tile.avenue,x);
   // Outside asphalt and on the street verge, away from station doors and rail.
   admit(x,mid+side*(half+43),125,64)
  }
 }else if(tile.fourLane){
  if(!rural||tile.roadTier>=2)for(const s of [-1,1])for(const x of [54,780])admit(x,cy+s*152,138,62)
 }else if(tile.busCourt){
  admit(560,cy-88,128,58);admit(80,cy+88,128,58)
 }else if(rural){
  // Quiet country tracks leave the sky dark. Sparse civic or paved sites only.
  if(tile.center||tile.roadTier>=2){
   admit(cx-132,cy-84,83,42);admit(cx+132,cy+84,83,42)
  }
 }else if(!tile.key){
  // The north-east corner is the only footway from the Silver curb
  // around the shop to the metro. A post at x=493 seals that turn.
  for(const x of [55,221,350,607])admit(x,cy-(localLane+9),113,56);
  // Keep the shop corner open between its east wall and the metal cabinet.
  admit(824,164,113,56);
  admit(520,16,113,56);
  for(const x of [20,346,493,803])admit(x,cy+(localLane+(x===20?28:9)),113,56)
 }else{
  const bays=parkingBays(tile);
  for(const side of [-1,1]){
   for(const x of side<0?[56,216,cx-109,cx+124,654,803]:[78,250,cx-125,cx+110,677,807]){
    const h=localFootwaySpan(tile,'horizontal',x,side,bays);
    // Outside edge leaves the clear band usable with full walking collision.
    if(h)admit(x,(side<0?h[0]:h[1])+side*7,110)
   }
   for(const y of [97,cy-140,cy+143,end-31]){
    if(tile.network?.spine){
     const w=spineHalf(tile,y);
     if(Math.abs(y-cy)>localLane+35)admit(420+side*(w+20),y,116)
    }else{
     const v=localFootwaySpan(tile,'vertical',y,side);
     if(v)admit((side<0?v[0]:v[1])+side*7,y,102)
    }
   }
  }
 }
 return fixtures
}
export function streetLightPoints(p,x,y,angle=0){
 const [dx,dy]=screenLift(angle,p.height-4.5);
 return {ground:[x,y],bulb:[x-dx+12*Math.cos(angle),y-dy-12*Math.sin(angle)]};
}
export function drawStreetLight(c,p,x,y,night){
 c.save();c.translate(x,y);stand(c);
 c.fillStyle='#283a37';c.fillRect(-3,-8,6,8);c.fillRect(-1.7,-p.height,3.4,p.height);
 c.beginPath();c.moveTo(-1,-p.height+8);c.quadraticCurveTo(1,-p.height,8,-p.height);
 c.lineTo(11,-p.height);c.lineWidth=3.4;c.strokeStyle='#283a37';c.stroke();
 c.fillStyle='#32443b';c.fillRect(4,-p.height-2,16,5);
 c.fillStyle=night?'#ffd984':'#e8d7aa';c.fillRect(5,-p.height+3,14,3);
 c.restore();
}
