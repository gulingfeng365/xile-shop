import {homes,footprint,facadeHeight,floorCount} from './city2d-orbit.js?v=w63owner2-r340-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-orbitBitmap-390eb59bf059-serviceWall514-920b72a37215';
import {groundPitch,heightFactor,upright as stand} from './city2d-projection.js';
import {metre,localLane,national} from './city2d-grid.js';
import {preparePerspectiveStreetModels,queuePerspectiveStreetModels,localStreetVisual,perspectiveModelStyle,visiblePerspectiveModel,paintPerspectiveModelLabel} from './city2d-perspective-model-layer.js?v=sealed-street-perspective-v1';
import {parkingDepth,walkLine} from './city2d-rebuild-block.js';
import {storeyMetres,upperWidth} from './city2d-towers.js';
import {roadCenter,parkingBays,localFootwaySpan,countryClass,onRoad,layout,streetZebraOffset,junctionLights} from './city2d-streets.js';
import {coastCrossingTile,paintCoastCrossings} from './city2d-coast-port-access.js';
import * as coastVisualSource from './city2d-coast-ferry.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8';
import {section} from './city2d-corridors.js';
import * as nativeTramGroundModule from './city2d-boulevard.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-nativeTramEye-v1910-nativeStationPlatform-v1';
import {spineHalf,parkEntrances} from './city2d-network.js';
import * as streetFixtureSource from './city2d-geometry.js';
import {isG102CabinRoom,g102CabinFloor,g102Racks,g102Rows} from './city2d-g102-cabin.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533';
import {column,originY,row,width} from './city2d-region.js';
import {displayFxReducedMotion,displayResidueMs,drawDisplayResidue,drawImpact,drawMuzzleFlash,sidearmVolume} from './city2d-armory-art.js';
import {drawCatalogWeapon,isCatalogWeapon} from './city2d-weapon-art.js';
import {drawPoliceHeldWeapon} from './city2d-police-visual.js';
import {models as civilianModels,transitSize as civilianTransitSize,tramSpacing,tramLength,tramGroundBody} from './city2d-vehicles.js';
import {catalog as vehicleCatalogue} from './city2d-catalog.js';

// Compatible with a previously cached native boulevard module. Until
// the same ground artwork export is available, keep the prior eye
// presentation, with no new tram or floating tracks.
const hasNativeTramGround=typeof nativeTramGroundModule.nativeTramTrackRects==='function';
const {furniture,shelves,trees}=streetFixtureSource;
const nativeStreetBench=typeof streetFixtureSource.streetBench==='function'?streetFixtureSource.streetBench:()=>null;
const {coastFerryStops,coastSea,paintCoastFerry}=coastVisualSource;
const walls=['#d89e6e','#e8cba1','#a4c4ae','#d5b278','#dba38a'];
const roofs=['#a55e44','#80634e','#5c8272','#957046','#a47161'];
const canvasColor='#dab987';
const near=5;
// Match the original top-down base materials, without painting a new
// surface class or flattening a retained land-cover zone. (The detailed
// original parcel and verge overlays still own their individual geometry.)
const nativeLandBase=Object.freeze({coastal:'#dcc888',wetland:'#a4c285',alluvial:'#a6c57a',
 woodland:'#abc879',conifer:'#90ab80',highland:'#b3bb81',alpine:'#c6d9d4',arid:'#d6ba83'});
function streetBase(tile){
 if(tile.rebuild)return '#b2ce75';
 if(national&&tile.lake)return '#b2ce75';
 if(!tile.key||tile.lake||tile.avenue||tile.harbor)return canvasColor;
 if(tile.place)return nativeLandBase[tile.landscape?.kind]??'#afcc77';
 if(tile.rural)return nativeLandBase[tile.landscape?.kind]??
  (tile.climate==='snow'?'#cbdeda':tile.zone==='coast'?'#efd095':tile.zone==='field'?'#c9d26f':'#9bbd6a');
 return '#aacc77';
}

// Only the retained native lake uses this original park artwork. Cache
// static world polygons; the per-frame projection remains exact and the
// physical lake, route and access owners are not modified.
const nativeParkCache=new WeakMap();
export function nativeParkArtwork(tile){
 const names=['入口','银杏坡','湖心桥','风铃亭'],loop=names.map(k=>tile.stops?.[k]?.slice(0,2));
 const key=JSON.stringify([tile.x,tile.y,tile.water,loop]);
 const prev=nativeParkCache.get(tile);if(prev?.key===key)return prev;
 const paths=[],water=[],portals=[],at=(u,v)=>[tile.x+u,tile.y+v];
 const rect=(u,v,w,h,z,color)=>paths.push({color,points:[[u,v,z],[u+w,v,z],[u+w,v+h,z],[u,v+h,z]]});
 const band=(a,b,w,color,z)=>{
  const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy);if(!d)return;
  const u=-dy*w/2/d,v=dx*w/2/d;
  paths.push({color,points:[[a[0]+u,a[1]+v,z],[b[0]+u,b[1]+v,z],[b[0]-u,b[1]-v,z],[a[0]-u,a[1]-v,z]]});
 };
 if(loop.every(p=>p&&p.every(Number.isFinite))){
  // Stop points are the four original closed park-walk corners.
  for(const [color,w] of [['#93ad62',54],['#f4dbac',48],['#dbbd87',2]]){
   for(let i=0;i<loop.length;i++)band(loop[i],loop[(i+1)%loop.length],w,color,.10);
   for(const p of loop)paths.push({color,points:Array.from({length:24},(_,i)=>[p[0]+w/2*Math.cos(i*Math.PI/12),p[1]+w/2*Math.sin(i*Math.PI/12),.10])});
  }
  // The original four surface footpaths and short spur are not roads.
  for(const [a,b,w] of [[[0,440],[174,440],49],[[840,440],[660,437],49],[[420,0],[420,190],49],[[420,720],[420,462],49],[[420,600],[300,637],36]])
   band(at(...a),at(...b),w,'#f4dbac',.10);
  // The existing little plank landing is decorative, not a new deck.
  for(let i=0;i<9;i++){
   rect(tile.x+476+i*12,tile.y+148,13,60,.11,'#935b39');
   rect(tile.x+477+i*12,tile.y+150,11,54,.12,'#ce9760');
  }
  for(const v of [146,202])rect(tile.x+472,tile.y+v,116,6,.13,'#824631');
 }
 if(Array.isArray(tile.water)){
  const [a,b,rx,ry]=tile.water;
  for(const [offset,w,h,color] of [[0,rx+6,ry+6,'#8eae62'],[0,rx+3,ry+3,'#f4d894'],[0,rx,ry,'#579998'],[4,rx-3,ry-5,'#77babc']])
   water.push({color,points:Array.from({length:96},(_,i)=>[tile.x+a+w*Math.cos(i*Math.PI/48),tile.y+b+offset+h*Math.sin(i*Math.PI/48),.35])});
 }
 // Adapt the transformed ground rectangles of the original underground
 // entrance painter. Ignore its separate top-down billboard sign art.
 let transform=[tile.x,tile.y,0],stack=[],color,shape=null,group;
 const point=(u,v)=>[transform[0]+u*Math.cos(transform[2])-v*Math.sin(transform[2]),transform[1]+u*Math.sin(transform[2])+v*Math.cos(transform[2]),.39];
 const paint=(u,v,w,h,r=0)=>{
  if(!stack.length)return;
  let points;
  if(r){const a=Math.min(r,w/2,h/2);points=[];
   for(const [x,y,start] of [[u+w-a,v+a,-Math.PI/2],[u+w-a,v+h-a,0],[u+a,v+h-a,Math.PI/2],[u+a,v+a,Math.PI]])
    for(let i=0;i<=4;i++)points.push(point(x+a*Math.cos(start+i*Math.PI/8),y+a*Math.sin(start+i*Math.PI/8)));
  }else points=[point(u,v),point(u+w,v),point(u+w,v+h),point(u,v+h)];
  group.rows.push({color,points});const bounds=group.bounds;
  for(const [x,y] of points){bounds[0]=Math.min(bounds[0],x);bounds[1]=Math.min(bounds[1],y);bounds[2]=Math.max(bounds[2],x);bounds[3]=Math.max(bounds[3],y)}
 };
 parkEntrances({
  save(){if(!stack.length)portals.push(group={rows:[],bounds:[Infinity,Infinity,-Infinity,-Infinity]});stack.push([...transform])},
  restore(){transform=stack.pop()},translate(u,v){const p=point(u,v);transform[0]=p[0];transform[1]=p[1]},rotate(a){transform[2]+=a},
  set fillStyle(v){color=v},get fillStyle(){return color},fillRect(u,v,w,h){paint(u,v,w,h)},
  beginPath(){shape=null},roundRect(...args){shape=args},fill(){if(shape)paint(...shape)},fillText(){}
 });
 const art={key,paths,water,portals};nativeParkCache.set(tile,art);return art;
}

// First-person uses the original junctionLights artwork positions, and
// only phases supplied by the same live street rule as the overhead view.
// A missing phase is not permission to run a second visual traffic clock.
const nativeSignalCache=new WeakMap();
export function nativeSignalArtwork(tile,lights){
 if(!tile)return [];
 const g=layout(tile);
 if(!g.signal||tile.rebuild||tile.network?.closed||tile.network?.tunnel||
    !Array.isArray(lights)||lights.length!==2||!lights.every(v=>Number.isInteger(v)&&v>=0&&v<=2))return [];
 const key=[tile.x,tile.y,g.cx,g.cy,!!tile.fourLane,!!tile.network?.spine,...lights].join('/');
 const old=nativeSignalCache.get(tile);if(old?.key===key)return old.posts;
 const posts=[];let transform=[0,0],stack=[],group=null,color,shape=null;
 const point=(x,y)=>[transform[0]+x,transform[1]+y];
 const rect=(x,y,w,h)=>{if(group)group.rects.push({color,rect:[...point(x,y),w,h]})};
 junctionLights({
  save(){stack.push([...transform]);if(stack.length===2){group={rects:[],lenses:[]};posts.push(group)}},
  restore(){transform=stack.pop();if(stack.length!==2)group=null},
  translate(x,y){transform[0]+=x;transform[1]+=y},
  set fillStyle(v){color=v},get fillStyle(){return color},
  fillRect(...a){rect(...a)},beginPath(){shape=null},roundRect(x,y,w,h){shape={rect:[x,y,w,h]}},
  arc(x,y,r){shape={circle:[x,y,r]}},
  fill(){if(shape?.rect)rect(...shape.rect);else if(shape?.circle&&group){
   const [x,y,r]=shape.circle;group.lenses.push({color,point:point(x,y),radius:r});
  }}
 },tile,undefined,lights);
 const result=[];
 for(const p of posts){
  const base=p.rects.find(q=>q.color==='#495146'),pole=p.rects.find(q=>q.color==='#39473e'),head=p.rects.find(q=>q.color==='#273b34'),cap=p.rects.find(q=>q.color==='#4e6254');
  if(!base||!pole||!head||!cap||p.lenses.length!==3)continue;
  const x=base.rect[0]+5,y=base.rect[1]+3;
  const axis=(x-tile.x-g.cx)*(y-tile.y-g.cy)>0?0:1;
  result.push({x,y,axis,base,pole,head,cap,lenses:p.lenses});
 }
 nativeSignalCache.set(tile,{key,posts:result});return result;
}

// Read-only projection of the exact current public road scene. These
// explicitly civil body families are the only accepted models; no
// historical held outline, wrong layer, unsupported equipment model,
// account identity, or guessed dimensions ever create visible metal.
const plainCivilStyles=new Set(['compact','sedan','suv','wagon','van','truck']);
const civilCategories=new Set(['城市小车','家用轿车','运动轿跑','越野皮卡','旅行房车','客运接驳','物流货运']);
export function civilRoadStyle(style){return typeof style==='string'&&(plainCivilStyles.has(style)||civilCategories.has(vehicleCatalogue[style]?.category))}
export function civilRoadArtwork(rows,lowBeam=false){
 const result=[],keys=new Map();
 for(const r of Array.isArray(rows)?rows:[]){
  if(!r||r.level!=='surface'||r.visualOnly||r.historical||r.held||
     ![r.x,r.y,r.c,r.s,r.halfLength,r.halfWidth].every(Number.isFinite)||
     Math.abs(r.c*r.c+r.s*r.s-1)>1e-6||r.halfLength<=0||r.halfWidth<=0)continue;
  const style=r.shape??r.style??(r.bus?'bus':r.npcOwned?'sedan':null),spec=vehicleCatalogue[style];
  let model;
  if(r.bus){
   if(!(style==='bus'||style==='coach'||style==='公交'||style==='大巴'||spec?.category==='客运接驳'))continue;
   const body=['公交','大巴'].map(k=>civilianTransitSize[k]).find(([l,w])=>l/2===r.halfLength&&w/2===r.halfWidth);
   if(!body)continue;model=body;
  }else{
   if(r.special||!civilRoadStyle(style))continue;
   model=civilianModels[style];
   if(!Array.isArray(model)||model[0]!==r.halfLength||model[1]!==r.halfWidth)continue;
  }
  const color=r.color??(r.npcOwned?'#c45b3a':null);
  if(typeof color!=='string'||!/^[#][0-9a-f]{6}$/i.test(color))continue;
  // The output contains no route/person/owner identifiers. A current
  // duplicate by the same existing visible route is replaced, not cached.
  const paint={x:r.x,y:r.y,c:r.c,s:r.s,L:r.halfLength,W:r.halfWidth,bus:!!r.bus,model,color,
   brake:r.brake===true,lowBeam:!!lowBeam&&!r.npcOwned};
  const id=r.npcOwned?r.id??r.route:r.route;
  const key=typeof id==='string'||typeof id==='number'?(r.npcOwned?'npc/':r.bus?'bus/':'road/')+String(id):null;
  if(key!==null&&keys.has(key))result[keys.get(key)]=paint;
  else{if(key!==null)keys.set(key,result.length);result.push(paint)}
 }
 return result;
}
function civilTint(hex,f){
 const n=parseInt(hex.slice(1),16),a=[16,8,0].map((shift,i)=>{
  const u=n>>shift&255;return Math.round(u+(f>=0?[255,248,220][i]-u:u-[22,34,42][i])*f)
 });
 return 'rgb('+a.join(',')+')';
}
// Civil source body rings use a yaw-independent world height, a separate
// hull length/width and the original cabin/wheel/lens coordinates.
function civilRing(lo,hi,w,z,b=3){
 return [[lo+b,-w,z],[hi-b,-w,z],[hi,-w+b,z],[hi,w-b,z],
  [hi-b,w,z],[lo+b,w,z],[lo,w-b,z],[lo,-w+b,z]];
}

// Only the original public trackScene's actually painted, unmasked surface
// tram is admitted. Its clipped current body must exactly match the owner;
// this cannot create a second boardable or colliding vehicle.
export function civilTramArtwork(rows){
 const out=[],seen=new Set();
 for(const q of Array.isArray(rows)?rows:[]){
  if(!q||q.painted!==true||q.gradeMasked||q.body?.level!=='surface'||q.body.kind!=='tram'||
     ![q.x,q.y,q.doors].every(Number.isFinite)||Math.abs(q.dir)!==1||q.doors<0||q.doors>1||
     typeof q.color!=='string'||!/^[#][0-9a-f]{6}$/i.test(q.color))continue;
  const edge=q.edge;
  if(edge&&(!Number.isFinite(edge.left)||!Number.isFinite(edge.right)||edge.right-edge.left!==480))continue;
  const body=tramGroundBody(q.x,q.y,q.dir,edge);
  if(!body||!['x','y','c','s','halfLength','halfWidth','kind','level'].every(k=>q.body[k]===body[k]))continue;
  const k=[q.x,q.y,q.dir,edge?.left,edge?.right].join('/');
  if(seen.has(k))continue;seen.add(k);
  out.push({x:q.x,y:q.y,dir:q.dir,color:q.color,doors:q.doors,edge:edge?{left:edge.left,right:edge.right}:null,body})
 }
 return out;
}
// The original 2D edge clips only; do not add a new physical end cap
// or display the unused portion past the real terminal boundary.
export function clipCivilTramFace(vertices,edge){
 if(!edge)return vertices;
 let p=vertices;
 for(const [limit,sign] of [[edge.left,1],[edge.right,-1]]){
  const next=[];
  for(let i=0;i<p.length;i++){
   const a=p[i],b=p[(i+1)%p.length],inside=sign*(a[0]-limit)>=0,after=sign*(b[0]-limit)>=0;
   if(inside)next.push(a);
   if(inside!==after){
    const f=(limit-a[0])/(b[0]-a[0]);next.push([limit,a[1]+f*(b[1]-a[1]),a[2]+f*(b[2]-a[2])]);
   }
  }
  p=next;if(p.length<3)return [];
 }
 return p;
}

// The already gated bounded coast service supplies exactly one currently
// painted public hull. Its centre is on the real water and its existing
// beveled outline stays in the original sea (the authoritative service
// uses that shoreline). Its edge may touch the original boarding deck at
// a real berth; do not erase a legal currently painted ferry for that.
export function civilFerryArtwork(rows){
 const water=coastVisualSource.coastFerryWater;
 if(typeof water!=='function')return [];
 const [length,width,height]=civilianTransitSize['渡轮'],L=length/2,W=width/2,out=[];
 for(const q of Array.isArray(rows)?rows:[]){
  if(!q||q.painted!==true||q.color!=='#368877'||![q.x,q.y,q.angle].every(Number.isFinite))continue;
  const c=Math.cos(q.angle),s=Math.sin(q.angle);
  if(!water(q.x,q.y))continue;
  const outline=civilRing(-L,L,W,0,18),sea=([a,b])=>coastSea(q.x+c*a-s*b,q.y+s*a+c*b);
  if(!outline.every((a,i)=>{
   const b=outline[(i+1)%outline.length];return sea(a)&&sea([(a[0]+b[0])/2,(a[1]+b[1])/2])
  }))continue;
  out.push({x:q.x,y:q.y,c,s,L,W,height,color:q.color});
  break;
 }
 return out;
}

// The street artwork already contains vertical projection. Undo it exactly
// once in eye space. Ground dimensions always remain in national map units.
const rise=heightFactor(groundPitch);
export function buildingSolid(tile,lot){
 const levels=floorCount(lot),depth=footprint(lot);
 const height=lot.tower||lot.measured?levels*metre*storeyMetres(lot):facadeHeight(lot)/rise;
 return {x:tile.x+lot.u-lot.w/2,y:tile.y+lot.v-depth,width:lot.w,depth,height,levels}
}
// 与街面画法一致，优先使用同一地块的真实停靠点。四面依次为北东南西。
function doorWall(tile,lot){
 if(lot.measured)return ['N','E','S','W'].indexOf(lot.measured.facing);
 const stop=tile.stops?.[lot.plotId];
 if(stop){
  const dx=stop[0]-tile.x-lot.u,dy=stop[1]-tile.y-lot.v;
  if(Math.abs(dx)<10&&dy>=-6)return 2;
  if(Math.abs(dx)<10&&dy<=-(lot.footprint||lot.h)+6)return 0;
  if(dx>8)return 1;
  if(dx< -8)return 3
 }
 return lot.facing==='N'?0:lot.facing==='E'?1:lot.facing==='W'?3:2
}
// A measured door is indexed in just its owner tile, but its building
// can extend over the neighbouring tiles. Paint the signed physical
// footprint from the loaded block index, not from the door catalogue.
// Deduplicate per frame: no historic doorway, unloaded lot or cached
// previous-district object can create an additional building.
function* streetBuildings(tile,painted){
 if(!tile.rebuild){yield* (tile.key?tile.lots:homes);return}
 const [left,top,width,depth]=tile.rebuild.bounds;
 for(const block of tile.rebuild.blocks)for(const measured of block.lots){
  if(painted.has(measured.id))continue;
  const [x,y,w,h]=measured.rect;
  if(x>=left+width||x+w<=left||y>=top+depth||y+h<=top)continue;
  painted.add(measured.id);
  let seed=0;
  for(const c of measured.id)seed=(Math.imul(seed,31)+c.charCodeAt(0))>>>0;
  yield {id:measured.source?.lotId??seed,plotId:measured.id,measured,
   use:measured.spec.use,levels:measured.spec.levels,facing:measured.facing,
   u:x-tile.x+w/2,v:y-tile.y+h,w,h,footprint:h};
 }
}
// Keep only the measured parts of a continuous block footway which
// the existing per-segment sidewalk strips do not cover. In a merged
// block the erased internal junction is not an interruption of the
// sidewalk. All rectangles remain within their signed source footprint.
const extraFootwayCache=new WeakMap();
function extraFootways(tile){
 const {blocks,segments,bounds}=tile.rebuild,saved=extraFootwayCache.get(tile);
 if(saved?.blocks===blocks&&saved.segments===segments&&saved.bounds===bounds)return saved.rects;
 const overlap=([x,y,w,h],[u,v,a,b])=>{
  const left=Math.max(x,u),top=Math.max(y,v),right=Math.min(x+w,u+a),bottom=Math.min(y+h,v+b);
  return left<right&&top<bottom?[left,top,right-left,bottom-top]:null;
 };
 function subtract(r,q){
  const hit=overlap(r,q);
  if(!hit)return [r];
  const [x,y,w,h]=r,[a,b,c,d]=hit;
  return [[x,y,w,b-y],[x,b+d,w,y+h-b-d],[x,b,a-x,d],[a+c,b,x+w-a-c,d]]
   .filter(p=>p[2]>0&&p[3]>0);
 }
 const occupied=segments.flatMap(s=>s.sidewalks).map(r=>overlap(r,bounds)).filter(Boolean);
 const rects=[];
 for(const block of blocks)for(const r of block.walks??[]){
  const within=overlap(r,bounds);
  if(!within)continue;
  let pending=[within];
  for(const mask of occupied){
   pending=pending.flatMap(p=>subtract(p,mask));
   if(!pending.length)break;
  }
  rects.push(...pending);occupied.push(...pending);
 }
 extraFootwayCache.set(tile,{blocks,segments,bounds,rects});
 return rects;
}
// Reuse the exact authored localFootwaySpan used by pedestrian exit
// planning and the two-dimensional painter. Only coalesce identical
// four-unit cells; curved edges, parking bypass and rail/water gaps
// keep the original cell geometry. Four-lane and measured ground have
// their own already-matched surfaces and never enter this path.
const nativeFootwayCache=new WeakMap();
export function nativeFootways(tile,bays=parkingBays(tile)){
 if(!tile.key||tile.rebuild||tile.fourLane||tile.lake||tile.harbor||tile.avenue||tile.rural&&!tile.place)return [];
 const rails=tile.footwayRail??[],place=tile.place,net=tile.network;
 const key=JSON.stringify([tile.dy,tile.rural,place?.bend,place?.promenade,place?.canal,place?.city,
  !!net?.spine,net?.edge,net?.closed,tile.water,bays]);
 const saved=nativeFootwayCache.get(tile);
 if(saved?.key===key&&rails.length===saved.rails.length&&rails.every((r,i)=>r===saved.rails[i]))return saved.rects;
 const rects=[];
 // Same exclusion as city2d-streets.paintLocalFootways: continuous
 // footway spans may not paint over the extant pond or open track.
 const dry=(axis,i,a,b)=>{
  if(tile.water){
   const [cx,cy,rx,ry]=tile.water;
   const [u,v,r,t]=axis==='horizontal'?[cx,cy,rx,ry]:[cy,cx,ry,rx];
   const j=Math.max(a,Math.min(b,v));
   if(r>0&&t>0&&((i-u)/r)**2+((j-v)/t)**2<1)return false;
  }
  return !rails.some(clear=>[a,(a+b)/2,b].some(j=>!clear(axis==='horizontal'?i:j,axis==='horizontal'?j:i,3)));
 };
 for(const [axis,max] of [['horizontal',840],['vertical',560+(tile.dy||0)]])
 for(const side of [-1,1]){
  let prior=null;
  for(let i=0;i<max;i+=4){
   const span=localFootwaySpan(tile,axis,i,side,bays);
   if(!span||!dry(axis,i+2,...span)){prior=null;continue}
   const [a,b]=span,w=Math.min(4,max-i),d=b-a;
   if(axis==='horizontal'){
    if(prior&&prior[1]===a&&prior[3]===d&&prior[0]+prior[2]===i)prior[2]+=w;
    else rects.push(prior=[i,a,w,d]);
   }else{
    if(prior&&prior[0]===a&&prior[2]===d&&prior[1]+prior[3]===i)prior[3]+=w;
    else rects.push(prior=[a,i,d,w]);
   }
  }
 }
 nativeFootwayCache.set(tile,{key,rails:rails.slice(),rects});
 return rects;
}
// Retained ordinary urban surface: its existing road classifier and
// original 2D streetSurface agree on four marked arms. Exclude all
// special level, port, lake, four-lane and surveyed alignments.
const nativeUrbanMarkCache=new WeakMap();
export function nativeUrbanMarks(tile){
 if(!tile?.key||tile.rebuild||tile.fourLane||tile.avenue||tile.network||tile.lake||tile.harbor||tile.portBasin||tile.place?.canal||tile.place?.promenade||layout(tile).rural)return null;
 const {cx,cy}=layout(tile),key=[tile.x,tile.y,cx,cy].join('/');
 const prev=nativeUrbanMarkCache.get(tile);if(prev?.key===key)return prev;
 const stripes=[],seams=[],stops=[];
 const rect=(group,color,u,v,w,h,r=0)=>{
  const x=tile.x+u,y=tile.y+v,z=.15,points=[];
  if(r){
   for(const [a,b,start] of [[x+w-r,y+r,-Math.PI/2],[x+w-r,y+h-r,0],[x+r,y+h-r,Math.PI/2],[x+r,y+r,Math.PI]])
    for(let i=0;i<=4;i++)points.push([a+r*Math.cos(start+i*Math.PI/8),b+r*Math.sin(start+i*Math.PI/8),z]);
  }else points.push([x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z]);
  group.push({color,rect:[x,y,w,h],radius:r,points});
 };
 for(const s of [-1,1]){
  const a=cx+s*streetZebraOffset,b=cy+s*streetZebraOffset;
  for(let k=0;k<14;k++){
   rect(stripes,'#f9efd0',a-12,cy-68+k*10,24,5.8,1);
   rect(stripes,'#f9efd0',cx-68+k*10,b-12,6.3,24,1);
  }
  // The original central lane separation is a narrow asphalt strip.
  rect(seams,'#747f77',cx-1.95,b-15,3.9,30);
  const u=cx+s*128,v=cy+s*128;
  // Original approach-only stop bars, with butt ends (not a full road barricade).
  rect(stops,'#f9efd0',u-1.75,Math.min(cy-s*2,cy-s*69),3.5,67);
  rect(stops,'#f9efd0',Math.min(cx+s*3,cx+s*69),v-1.75,66,3.5);
 }
 const marks={key,groups:[stripes,seams,stops],cx,cy};nativeUrbanMarkCache.set(tile,marks);return marks;
}
// A visual material join is allowed only when an actual loaded signed
// two-lane segment spans this exact native edge at the same axis/width.
// Do not infer a road from adjacency, a portal, or a missing district.
export function nativeSignedRoadSeam(tile,neighbor,vertical,dir){
 if(!nativeUrbanMarks(tile)||tile.water||tile.roadWorks||![-1,1].includes(dir)||!neighbor?.rebuild)return null;
 const {segments,bounds,onRoad:measuredRoad,waterRects}=neighbor.rebuild;
 if(!Array.isArray(segments)||!Array.isArray(bounds)||typeof measuredRoad!=='function'||!Array.isArray(waterRects))return null;
 const axis=vertical?1:0,perp=1-axis,{cy}=layout(tile),length=vertical?560+tile.dy:840,start=vertical?tile.y:tile.x;
 const boundary=start+(dir>0?length:0),center=vertical?tile.x+roadCenter(tile,dir>0?length:0):tile.y+cy;
 if((dir>0?bounds[axis]:bounds[axis]+bounds[axis+2])!==boundary||
    bounds[perp]>center-localLane||bounds[perp]+bounds[perp+2]<center+localLane)return null;
 const matches=segments.filter(s=>{
  if(!Array.isArray(s.points)||s.points.length!==2||!Array.isArray(s.restrictions)||s.restrictions.length||!Array.isArray(s.lanes)||s.lanes.length!==2)return false;
  const [a,b]=s.points;if(a[perp]!==center||b[perp]!==center||Math.min(a[axis],b[axis])>boundary-192||Math.max(a[axis],b[axis])<boundary+192)return false;
  const directions=new Set(s.lanes.map(l=>l.direction));
  return directions.has('forward')&&directions.has('reverse')&&s.lanes.every(l=>l.width===localLane&&Array.isArray(l.points)&&l.points.length===2&&
    l.points[0][perp]===l.points[1][perp]&&Math.abs(l.points[0][perp]-center)===localLane/2&&
    Math.min(l.points[0][axis],l.points[1][axis])===Math.min(a[axis],b[axis])&&Math.max(l.points[0][axis],l.points[1][axis])===Math.max(a[axis],b[axis]));
 });
 if(matches.length!==1)return null;
 const segment=matches[0],offsets=segment.lanes.map(l=>l.points[0][perp]-center).sort((a,b)=>a-b);
 if(offsets[0]!==-localLane/2||offsets[1]!==localLane/2)return null;
 const point=(p,d)=>vertical?[center+p,boundary+d]:[boundary+d,center+p];
 for(const p of [-localLane+1,0,localLane-1])
  if(!onRoad(tile,...point(p,-dir))||!measuredRoad(...point(p,dir)))return null;
 // A nearby signed wet/bridge surface is not this ordinary continuous
 // dry pavement. Only the original common dry road band is eligible.
 const low=Math.min(boundary,boundary+dir*144),high=Math.max(boundary,boundary+dir*144);
 for(const r of waterRects){
  const x=neighbor.x+r[0],y=neighbor.y+r[1],a=vertical?y:x,b=a+r[axis+2],c=vertical?x:y,d=c+r[perp+2];
  if(a<high&&b>low&&c<center+localLane&&d>center-localLane)return null;
 }
 return {id:segment.id,boundary,center,vertical,dir};
}
// Port markings are the original clipped 2D cells, not the generic
// native street marks. Cache the two ordinary immutable rural alignments
// only; a future differently configured port is sampled from its own tile.
const coastCrossingCache=new WeakMap();
export function coastCrossingPaint(tile){
 if(!coastCrossingTile(tile))return [];
 const key=tile.place?null:[tile.key,tile.x,tile.y,tile.dy,!!tile.busCourt].join('/');
 const old=key&&coastCrossingCache.get(tile);if(old?.key===key)return old.groups;
 const groups=[];let color;
 paintCoastCrossings({save(){},restore(){},set fillStyle(v){color=v},fillRect(x,y,w,h){
  let group=groups.at(-1);if(group?.color!==color)groups.push(group={color,rects:[]});
  group.rects.push([tile.x+x,tile.y+y,w,h]);
 }},tile,onRoad);
 // Exact union of opaque 2-unit source cells: join horizontal runs
 // before extending identical adjacent rows, never their bounding box.
 for(const group of groups){
  const rows=new Map();
  for(const [x,y,w,h] of group.rects){
   const k=y+'/'+h;let row=rows.get(k);
   if(!row)rows.set(k,row={y,h,spans:[]});
   row.spans.push([x,x+w]);
  }
  const joined=[],active=new Map();
  for(const {y,h,spans} of [...rows.values()].sort((a,b)=>a.y-b.y||a.h-b.h)){
   const merged=[];
   for(const [l,r] of spans.sort((a,b)=>a[0]-b[0]||a[1]-b[1])){
    const p=merged.at(-1);if(p&&p[1]>=l)p[1]=Math.max(p[1],r);else merged.push([l,r]);
   }
   for(const [l,r] of merged){
    const k=l+'/'+r,p=active.get(k);
    if(p&&p[1]+p[3]===y)p[3]+=h;
    else{const q=[l,y,r-l,h];joined.push(q);active.set(k,q)}
   }
  }
  group.rects=joined;
 }
 if(key)coastCrossingCache.set(tile,{key,groups});
 return groups;
}
// Cache immutable signed geometry, not live road permissions. The same
// complete segment endpoints and junction trim as the top-down renderer
// determine phase before clipping to a visible tile.
const signedMarkCache=new WeakMap();
function signedRoadPaint(tile){
 const {segments,bounds}=tile.rebuild;
 const saved=signedMarkCache.get(tile);
 if(saved?.bounds===bounds&&saved.segments.length===segments.length&&saved.segments.every((s,i)=>s===segments[i]&&
   saved.crossingSource[i].length===(s?.crossings?.length??0)&&saved.crossingSource[i].every((r,j)=>r.every((v,k)=>v===s.crossings[j][k]))))return saved.paint;
 const [left,top,w,h]=bounds,right=left+w,bottom=top+h;
 const seen=new Set(),edges=[],joints=new Map(),pad=walkLine+2*metre;
 for(const s of segments){
  if(!s||seen.has(s.id))continue;
  const [a,b]=s.points,vertical=a[0]===b[0],length=vertical?Math.abs(a[1]-b[1]):Math.abs(a[0]-b[0]);
  if(!length||(!vertical&&a[1]!==b[1]))continue;
  const x=Math.min(a[0],b[0]),y=Math.min(a[1],b[1]);
  if(!(left<x+(vertical?0:length)+pad&&right>x-pad&&top<y+(vertical?length:0)+pad&&bottom>y-pad))continue;
  seen.add(s.id);
  for(const p of [a,b]){
   const key=p.join(','),q=p===a?b:a;
   let j=joints.get(key);
   if(!j)joints.set(key,j={p,axes:0,arms:new Set()});
   j.axes|=vertical?2:1;
   j.arms.add(vertical?(q[1]<p[1]?'N':'S'):(q[0]<p[0]?'W':'E'));
  }
  edges.push({s,vertical,length,x,y});
 }
 const marks=[],aprons=[],setback=walkLine-metre;
 const crop=([x,y,w,h])=>{
  if(w<=0||h<=0)return null;
  const a=Math.max(x,left),b=Math.max(y,top),u=Math.min(x+w,right),v=Math.min(y+h,bottom);
  return a<u&&b<v?[a,b,u-a,v-b]:null;
 };
 const apron=rect=>{const p=crop(rect);if(p)aprons.push(p)};
 for(const {s,vertical,length,x,y} of edges){
  // Exactly the existing original 2D street verge between carriageway
  // and sidewalk. This coloured apron grants no additional parking.
  for(const z of [-setback,localLane]){
   const l=length-2*setback;
   apron(vertical?[x-z-parkingDepth,y+setback,parkingDepth,l]:
     [x+setback,y+z,l,parkingDepth]);
  }
  const rect=(a,z,l,d,color)=>{
   if(l<=0||d<=0)return;
   const [u,v,du,dv]=vertical?[x-z-d,y+a,d,l]:[x+a,y+z,l,d];
   const lft=Math.max(u,left),tp=Math.max(v,top),rt=Math.min(u+du,right),bt=Math.min(v+dv,bottom);
   if(lft<rt&&tp<bt)marks.push({s,rect:[lft,tp,rt-lft,bt-tp],color});
  };
  const [first,last]=s.points.map(p=>joints.get(p.join(',')));
  const trim=j=>j.axes===3||j.arms.size<2;
  const start=trim(first)?localLane+3:0,end=trim(last)?localLane+3:0;
  for(const z of [-localLane+4,localLane-6])rect(start,z,length-start-end,2,'#f9efd0');
  const offset=walkLine+metre+14,n=Math.round(length/60);
  for(let i=0;i<n;i++){
   const center=(i+.5)*length/n;
   if((start&&center<offset)||(end&&center>length-offset))continue;
   rect(center-14,-1.5,28,3,'#f8d584');
  }
 }
 // Where both actual collinear arms exist, the original 2D verge
 // continues through the missing side arm. Never invent that missing road.
 for(const {p:[x,y],arms} of joints.values()){
  if(arms.has('W')&&arms.has('E'))for(const side of ['N','S'])if(!arms.has(side))
   apron([x-setback,side==='N'?y-setback:y+localLane,2*setback,parkingDepth]);
  if(arms.has('N')&&arms.has('S'))for(const side of ['W','E'])if(!arms.has(side))
   apron([side==='W'?x-setback:x+localLane,y-setback,parkingDepth,2*setback]);
 }
 // Crossing shapes are immutable map geometry, clipped once per tile.
 // The segment reference still owns the live restriction below.
 const crossingByRect=new Map(),crossings=[];
 for(const s of segments)for(const [x,y,cw,ch] of s?.crossings??[]){
  const key=[x,y,cw,ch].join('/');
  let groups=crossingByRect.get(key);
  if(!groups){
   groups=[];crossingByRect.set(key,groups);
   const cx=x+cw/2,cy=y+ch/2,vertical=ch>cw,half=Math.min(cw,ch)/2;
   const ex=vertical?half:walkLine,ey=vertical?walkLine:half;
   if(cx+ex>left&&cx-ex<right&&cy+ey>top&&cy-ey<bottom){
    const add=(rects,color)=>{
     const out=rects.map(([u,v,a,b])=>crop(vertical?[cx+u,cy+v,a,b]:[cx-v-b,cy+u,b,a])).filter(Boolean);
     if(out.length)groups.push({color,rects:out});
    };
    add([-localLane-parkingDepth,localLane].map(a=>[-half,a,half*2,parkingDepth]),'#d8c7a3');
    for(const a of [-walkLine+1,walkLine-13]){
     add([[-half+3,a,2*half-6,12]],'#d3a455');
     const dots=[];for(let j=-half+7;j<half-3;j+=6)dots.push([j,a+2,2,8]);
     add(dots,'#f7cf71');
    }
    const bars=[];for(let a=-localLane+3;a<localLane-5;a+=12)bars.push([-half+3,a,2*half-6,6]);
    add(bars,'#f8efd5');
   }
  }
  if(groups.length)crossings.push({s,key,groups});
 }
 const paint={marks,aprons,crossings};
 signedMarkCache.set(tile,{bounds,segments:segments.slice(),crossingSource:segments.map(s=>(s?.crossings??[]).map(r=>r.slice())),paint});
 return paint;
}
function clip(points){
 const result=[];
 for(let i=0;i<points.length;i++){
  const a=points[i],b=points[(i+1)%points.length];
  if(a[2]>=near)result.push(a);
  if((a[2]>=near)===(b[2]>=near))continue;
  const f=(near-a[2])/(b[2]-a[2]);
  result.push([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,near]);
 }
 return result;
}
function polygon(ctx,points,color,edge){
 ctx.fillStyle=color;
 ctx.beginPath();
 for(const [x,y] of points)ctx.lineTo(x,y);
 ctx.closePath();ctx.fill();
 if(edge){ctx.strokeStyle=edge;ctx.stroke()}
}
function roomGround(room){
 if(room.startsWith('detention-'))return '#d7bf94';
 return room.startsWith('metro-')?'#bbb6a2':'#e4c38e';
}


const signedStaticGroundCache=new WeakMap(),sealedStaticGroundBlocks=new WeakSet();
function measuredParcelRows(blocks,patch){
 const parcels=new Set();
 for(const block of blocks)for(const lot of block.lots){
  if(parcels.has(lot.id))continue;
  parcels.add(lot.id);
  const [x,y,w,h]=lot.parcel;
  if(w<=4||h<=4)continue;
  patch([x+2,y+2,w-4,h-4],lot.spec.kind==='housing'?'#d2de7833':'#e3d3a773',.01);
  patch([x,y,1,h],'#8d9b6538',.012);
  patch([x,y,w,1],'#8d9b6538',.012);
 }
}
function measuredParkingRows(blocks,patch){
 const parkedRects=new Set();
 for(const b of blocks)for(const plot of b.lots){
  for(const [x,y,w,h] of plot.bays){
   const key=[x,y,w,h].join('/');
   if(parkedRects.has(key))continue;
   parkedRects.add(key);
   patch([x,y,w,h],'#6b7b6f',.09);
   // Clip only AFTER deriving the original whole bay outline.
   for(const r of [[x+1,y+1,w-2,2],[x+1,y+h-3,w-2,2],
     [x+1,y+3,2,h-6],[x+w-3,y+3,2,h-6]])
    patch(r,'#f2ebce',.10);
  }
  patch(plot.approach,'#ece2c5',.10);
 }
}
// Signed map-reader seals a block after generating the original lots and
// reserved station bays. Never cache mutable/unverified geometry. This
// does not cache traffic restrictions, rights, occupancy, or camera pixels.
function canCacheStaticGround(block){
 if(sealedStaticGroundBlocks.has(block))return true;
 if(!Object.isFrozen(block)||!Object.isFrozen(block.lots)||
    !block.lots.every(lot=>Object.isFrozen(lot)&&Object.isFrozen(lot.parcel)&&
     Object.isFrozen(lot.spec)&&Object.isFrozen(lot.approach)&&Object.isFrozen(lot.bays)&&
     lot.bays.every(Object.isFrozen)))return false;
 sealedStaticGroundBlocks.add(block);
 return true;
}
function staticMeasuredGround(tile){
 const {blocks,bounds}=tile.rebuild,saved=signedStaticGroundCache.get(tile);
 if(saved&&saved.bounds.every((v,i)=>v===bounds[i])&&
    saved.blocks.length===blocks.length&&saved.blocks.every((v,i)=>v===blocks[i]))return saved;
 if(!blocks.every(canCacheStaticGround))return null;
 const [left,top,w,h]=bounds,parcels=[],parking=[];
 const collect=rows=>([x,y,width,depth],colour,z)=>{
  const a=Math.max(x,left),b=Math.max(y,top),u=Math.min(x+width,left+w),v=Math.min(y+depth,top+h);
  if(a<u&&b<v)rows.push([a,b,u-a,v-b,colour,z]);
 };
 measuredParcelRows(blocks,collect(parcels));
 measuredParkingRows(blocks,collect(parking));
 const value={bounds:bounds.slice(),blocks:blocks.slice(),parcels,parking};
 // Bound additional retained arrays even for unusually large signed tiles.
 if(parcels.length+parking.length<=512)signedStaticGroundCache.set(tile,value);
 return value;
}

export function perspectiveView(canvas,{initial,figure,canSee}){
 const ctx=canvas.getContext('2d',{alpha:false});
 let heading=initial,drag=null,lastX=0,steps=0,walking=0,frame=0,w=0,h=0,ratio=1;
 let lastActorX,lastActorY,lastRoom,painted=0;
 let lastRequest,lastHeading,lightFrames=0,lastStreetModelSignature='';
 const turn=amount=>{heading+=amount};
 // First-person camera owns only its drag pointer; left-thumb walking
 // and any other contacts keep their independent input lifetimes.
 let dragBounds=null;
 const bounds=()=>{
  const {left,top,width,height}=canvas.getBoundingClientRect();
  return [left,top,width,height];
 };
 const finishDrag=(id,release)=>{
  if(drag===null||id!==drag)return;
  drag=null;dragBounds=null;
  if(release)try{
   if(canvas.hasPointerCapture?.(id))canvas.releasePointerCapture(id);
  }catch{/* The browser may have implicitly released this pointer. */}
 };
 canvas.onpointerdown=e=>{
  if(drag!==null||e.button!==0)return;
  try{
   canvas.setPointerCapture(e.pointerId);
   if(canvas.hasPointerCapture?.(e.pointerId)===false)return;
  }catch{return}
  drag=e.pointerId;lastX=e.clientX;dragBounds=bounds();
 };
 canvas.onpointermove=e=>{
  if(e.pointerId!==drag||!dragBounds)return;
  // Resize can precede the next frame, including a throttled paint.
  if(bounds().some((v,i)=>v!==dragBounds[i])){finishDrag(drag,true);return}
  turn((e.clientX-lastX)*.007);
  lastX=e.clientX;
 };
 canvas.onpointerup=canvas.onpointercancel=e=>finishDrag(e.pointerId,true);
 canvas.onlostpointercapture=e=>finishDrag(e.pointerId,false);
 function frameView({x,y,room,world,people,props,streetModels=[],streetModelsHistorical=false,signalAt,civilTrams=[],civilFerries=[],civilRailBridge=[],civilRoadVehicles=[],civilRoadExtras=[],civilRoadLowBeam=false,item,aiming,shot,hit,night,nightMix=Number(night),t}){
  const streetScope=preparePerspectiveStreetModels(streetModels,room,streetModelsHistorical);
  // Authoritative model removal or mode change must retire the old visual
  // even within the ordinary paint interval. Stable and additive sources
  // retain the existing adaptive cadence, no extra simulation tick.
  const sourceRemoved=!!lastStreetModelSignature&&lastStreetModelSignature!==streetScope.signature&&
   (!streetScope.signature||lastStreetModelSignature.split(':')[0]!==streetScope.signature.split(':')[0]||
    lastStreetModelSignature.split(':')[1].split('|').some(id=>!streetScope.rows.some(p=>p.id===id)));
  // A 24ms minimum makes a 60Hz requestAnimationFrame render every
  // other frame. Earn the faster cadence only on consecutive inexpensive
  // moving street views; a delayed request or costly paint restores the
  // original interval. This only schedules drawing, not world updates.
  if(lastRequest!=null&&(t-lastRequest>22||t<lastRequest))lightFrames=0;
  lastRequest=t;
  const ordinaryStreet=room==='street'&&!item&&!aiming&&!shot&&!hit;
  const moving=heading!==lastHeading||x!==lastActorX||y!==lastActorY;
  if(!ordinaryStreet)lightFrames=0;
  const fast=ordinaryStreet&&moving&&lightFrames>=6&&w*h*ratio*ratio<=800000;
  const elapsed=t-frame;
  if(room!==lastRoom&&drag!==null)finishDrag(drag,true);
  if(elapsed>=0&&elapsed<(fast?15.5:24)&&w&&!sourceRemoved&&room===lastRoom)return;
  frame=t;
  const started=performance.now();
  const box=canvas.getBoundingClientRect();
  if(box.width<1||box.height<1){lightFrames=0;return;}
  const d=Math.min(1.5,devicePixelRatio||1);
  if(w!==box.width||h!==box.height||d!==ratio){
   if(w&&drag!==null)finishDrag(drag,true);
   w=box.width;h=box.height;ratio=d;
   canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
  }
  const travel=Math.hypot(x-(lastActorX??x),y-(lastActorY??y));
  // 根据实际经过时间平滑起步和收步，切换房间或恢复页面时不把跳变当成一步。
  if(room!==lastRoom||elapsed<=0||elapsed>250||travel>metre*4||displayFxReducedMotion()){
   walking=steps=0
  }else{
   steps+=Math.min(travel,elapsed*.13)*.13;
   walking+=(Math.min(1,travel/(elapsed*.09))-walking)*(1-Math.exp(-elapsed/105))
  }
  lastActorX=x;lastActorY=y;lastRoom=room;
  const eye=1.56*metre+walking*Math.sin(steps*2)*1.3;
  const horizon=h*.45;
  const lens=Math.min(w*.91,h*1.28),c=Math.cos(heading),s=Math.sin(heading);
  const sideLimit=Math.max(1,w*.5/lens);
  const view=(u,v,z)=>[-s*(u-x)+c*(v-y),z-eye,c*(u-x)+s*(v-y)];
  const project=([side,up,depth])=>[w*.5+side*lens/depth,horizon-up*lens/depth];
  const indoor=room!=='street';
  // Conservative visibility rejection only; paintCoastFerry still owns
  // the exact original bounded water/deck shapes.
  const westPort=coastFerryStops[0],eastPort=coastFerryStops[1];
  const coastVisible=!indoor&&x>westPort.x-2200&&x<eastPort.x+2200&&
   y>Math.min(westPort.y,eastPort.y)-2200&&y<Math.max(westPort.y,eastPort.y)+2200;
  ctx.setTransform(d,0,0,d,0,0);
  const sky=ctx.createLinearGradient(0,0,0,horizon+100);
  const lightColor=(day,dark)=>'rgb('+day.map((v,i)=>Math.round(v+(dark[i]-v)*nightMix)).join(',')+')';
  sky.addColorStop(0,indoor?'#ccd0b1':lightColor([141,194,181],[70,98,123]));
  sky.addColorStop(1,indoor?'#eee0b9':lightColor([244,232,179],[198,167,139]));
  ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
  ctx.fillStyle=indoor?roomGround(room):lightColor([181,188,136],[119,125,111]);
  ctx.fillRect(0,horizon,w,h-horizon);
  const queue=[],renderedBridgeRails=new Set(),renderedStreetLights=new Set(),civilOccluders=[];
  // Peer and our registered parked car use the actual existing overhead
  // body colors/brake state. Their original motor() path has no ambient
  // night-beam flag; it is not inferred from local sky or the clock.
  const civilRoadArt=indoor?[]:civilRoadArtwork(civilRoadVehicles,civilRoadLowBeam),tramArt=indoor||!hasNativeTramGround?[]:civilTramArtwork(civilTrams),ferryArt=coastVisible?civilFerryArtwork(civilFerries):[],bridgeArt=!indoor&&Array.isArray(civilRailBridge)?civilRailBridge:[];
  if(!indoor&&Array.isArray(civilRoadExtras)&&civilRoadExtras.length)civilRoadArt.push(...civilRoadArtwork(civilRoadExtras,false));
  function face(vertices,color,edge=null,ground=false,wallDepth){
   const camera=vertices.map(p=>view(...p));
   if(camera.every(p=>p[2]<near)||camera.every(p=>p[2]>1100)||
     camera.every(p=>p[0]>(p[2]+8)*sideLimit)||camera.every(p=>p[0]<-(p[2]+8)*sideLimit))return;
   const visible=clip(camera);
   if(visible.length<3)return;
   const depth=visible.reduce((sum,p)=>sum+p[2],0)/visible.length;
   const points=visible.map(project);
   const draw=()=>polygon(ctx,points,color,edge);
   if(ground)draw();else queue.push({depth:wallDepth??depth,draw});
   return depth;
  }
  function rectangle(u,v,wid,dep,color,z=0){
   face([[u,v,z],[u+wid,v,z],[u+wid,v+dep,z],[u,v+dep,z]],color,null,true);
  }
  // Optional, same-frame original rail painter output. It is only
  // street artwork: never a new rail owner, walkable deck or collision.
  function drawCivilRailBridge(rows){
   if(indoor||!Array.isArray(rows))return;
   const seenPiers=new Set();
   const prism=(u,v,axis,a,b,half,low,high,style,capStart=true,capEnd=true,innerHalf=0)=>{
    const cs=Math.cos(axis),sn=Math.sin(axis),dx=x-u,dy=y-v;
    const lx=dx*cs+dy*sn,ly=-dx*sn+dy*cs;
    const p=(s,t,z)=>[u+s*cs-t*sn,v+s*sn+t*cs,z];
    const points=[];
    for(const s of [a,b])for(const t of [-half,half])for(const z of [low,high])points.push(view(...p(s,t,z)));
    const sideMax=(w/2+2)/lens,topMax=(horizon+2)/lens,bottomMax=(h-horizon+2)/lens;
    if(points.every(q=>q[2]<near)||points.every(q=>q[2]>1100)||
       points.every(q=>q[0]>sideMax*q[2])||points.every(q=>q[0]<-sideMax*q[2])||
       points.every(q=>q[1]>topMax*q[2])||points.every(q=>q[1]<-bottomMax*q[2]))return;
    // Use the same conservative complete-height rendered-wall occlusion
    // as existing ordinary civil traffic; partial silhouettes remain.
    const middle=p((a+b)/2,0,0),groundCorners=[p(a,-half,0),p(a,half,0),p(b,-half,0),p(b,half,0)];
    if(civilBodyHidden(middle[0],middle[1],groundCorners,high))return;
    const top=(t,z)=>[p(a,-t,z),p(b,-t,z),p(b,t,z),p(a,t,z)];
    if(eye>high){
     const depth=face(top(half,high),style.top);
     if(innerHalf>0&&depth!=null)face(top(innerHalf,high),style.inner,null,false,depth);
    }
    if(eye<low)face(top(half,low),style.bottom);
    for(const d of [-1,1])if(ly*d>=half){
     const side=(lo,hi)=>[p(a,d*half,lo),p(b,d*half,lo),p(b,d*half,hi),p(a,d*half,hi)];
     const depth=face(side(low,high),style.side);
     if(style.band&&depth!=null)face(side(high-(high-low)*.73,high),style.band,null,false,depth);
    }
    if(capStart&&lx<=a)face([p(a,-half,low),p(a,half,low),p(a,half,high),p(a,-half,high)],style.side);
    if(capEnd&&lx>=b)face([p(b,-half,low),p(b,half,low),p(b,half,high),p(b,-half,high)],style.side);
   };
   const slab={top:'#62584f',inner:'#b5ac99',bottom:'#736654',side:'#736654',band:'#c9baa2'};
   const concrete={top:'#e5dbc5',bottom:'#8a8176',side:'#8a8176',band:'#e0d5bf'};
   const base={top:'#786e62',bottom:'#786e62',side:'#786e62'};
   for(const r of rows){
    if(!r||!Array.isArray(r.span)||r.span.length!==2||![r.x,r.y,r.axis,...r.span,r.half,r.innerHalf,r.top,r.bottom].every(Number.isFinite)||
       r.span[1]<=r.span[0]||r.half<=0||r.innerHalf<=0||r.innerHalf>r.half||r.bottom<0||r.top<=r.bottom)continue;
    prism(r.x,r.y,r.axis,...r.span,r.half,r.bottom,r.top,slab,!!r.capStart,!!r.capEnd,r.innerHalf);
    for(const p of Array.isArray(r.piers)?r.piers:[]){
     if(!p||![p.x,p.y].every(Number.isFinite))continue;
     const key=p.x+':'+p.y;if(seenPiers.has(key))continue;seenPiers.add(key);
     // Original 2D artwork's actual base footprint (56×20), upright
     // 40-unit shaft and 114-unit head, only at the original painted pier.
     // Use that footprint for visible depth; it is not a new measured
     // structural or collision record.
     prism(p.x,p.y-3,0,-28,28,10,0,3,base);
     prism(p.x,p.y-3,0,-20,20,10,3,r.bottom,concrete);
     prism(p.x,p.y-3,0,-57,57,10,Math.max(3,r.bottom-8),r.bottom,concrete);
    }
   }
  }
  function boxShape(u,v,wid,dep,tall,color,roof,floor=0,storeys=1,front=2,opening=38,roofMode=null){
   const q=view(u+wid*.5,v+dep*.5,tall*.5);
   const radius=Math.hypot(wid,dep)*.5;
   if(q[2]+radius<near||q[2]-radius>920||Math.abs(q[0])>q[2]*sideLimit+radius*Math.hypot(1,sideLimit))return;
   const f=tall+floor;
   const points=[[u,v],[u+wid,v],[u+wid,v+dep],[u,v+dep]];
   for(let i=0;i<4;i++){
    if(i===0&&y>v||i===1&&x<u+wid||i===2&&y<v+dep||i===3&&x>u)continue;
    const [a,b]=points[i],[e,g]=points[(i+1)%4];
    const distance=face([[a,b,floor],[e,g,floor],[e,g,f],[a,b,f]],color,'#614c3a55');
    if(!roof||distance==null)continue;
    // Bind facade details to their wall. Independently depth-sorting each
    // pane can bury half of the window grid at an oblique viewing angle.
    const length=Math.hypot(e-a,g-b),columns=Math.max(1,Math.floor(length/58));
    const point=(k,z)=>[a+(e-a)*k,b+(g-b)*k,z+floor];
    const panel=(l,r,lo,hi,tint,edge)=>face([point(l,lo),point(r,lo),point(r,hi),point(l,hi)],tint,edge,false,distance);
    panel(0,1,0,6,'#996d53');
    const step=tall/storeys;
    const visible=Math.min(storeys,1+Math.ceil((eye+horizon*(q[2]+radius)/lens)/step));
    // The original face cull's depth and horizontal frustum predicates
    // do not depend on height. An entire window column outside the same
    // plane cannot contribute a window, its lintel or its frame at any
    // storey. Keep a conservative epsilon and the original pane calls
    // for every other column; no detail/geometry/camera precision loss.
    let first=0,last=columns;
    if(columns>=8&&columns*visible>=20){
     const outside=j=>{
      const l=(j+.19)/columns,r=(j+.81)/columns,
        p=view(...point(l,0)),q=view(...point(r,0)),eps=1e-5;
      return p[2]<near-eps&&q[2]<near-eps||p[2]>1100+eps&&q[2]>1100+eps||
        p[0]>(p[2]+8)*1.2+eps&&q[0]>(q[2]+8)*1.2+eps||
        p[0]<-(p[2]+8)*1.2-eps&&q[0]<-(q[2]+8)*1.2-eps;
     };
     while(first<last&&outside(first))first++;
     while(last>first&&outside(last-1))last--;
    }
    for(let level=0;level<visible;level++){
     const bottom=step*level,lo=bottom+step*.24,hi=bottom+step*.75;
     panel(0,1,bottom+step*.91,bottom+step*.98,'#f6d39e');
     for(let j=first;j<last;j++){
      const l=(j+.19)/columns,r=(j+.81)/columns;
      if(!level&&i===front&&l<.5+(opening/2+2)/length&&r>.5-(opening/2+2)/length)continue;
      panel(l,r,lo,hi,night?'#f7d59b':'#76a4a4','#435d57');
      panel(l,r,lo-3,lo,'#ffedca');
      if(distance<420){
       const mid=(l+r)/2;
       panel(mid-1/length,mid+1/length,lo,hi,'#f8e9c9');
       panel(l,r,hi-6,hi-4,'#f8e9c9')
      }
     }
    }
    if(i===front){
     const half=Math.min(.36,opening/(2*length)),door=Math.min(tall*.89,2.25*metre);
     panel(.5-half,.5+half,0,door,'#4e443b');
     panel(.5-half*.86,.5+half*.86,0,door-3,'#407165');
     for(const j of [-1,1]){
      const mid=.5+j*.42*half;
      panel(mid-.34*half,mid+.34*half,door*.28,door*.89,'#a5c9bd');
      panel(mid-.34*half,mid+.34*half,door*.41,door*.45,'#ebd195')
     }
     panel(.5-half*1.2,.5+half*1.2,door,door+4,'#ffdb93')
    }
   }
   if(roof){
    if(roofMode==='flat'||roofMode===null&&storeys>=4){
     face(points.map(([a,b])=>[a,b,f]),roof);return
    }
    if(roofMode==='pitched'){
     // The measured exterior and orbit art both use a hipped roof on
     // detached/lowrise housing, oriented along the actual long side.
     // No surveyed roof elevation exists; retain a purely visual rise.
     const vertical=dep>wid,long=Math.max(wid,dep),short=Math.min(wid,dep);
     const inset=Math.min(long*.28,short*.39),peak=f+Math.min(24,short*.26);
     const p=(l,s,z)=>vertical?[u+s,v+l,z]:[u+l,v+s,z];
     const a=p(0,0,f),b=p(long,0,f),c=p(long,short,f),d=p(0,short,f);
     const e=p(inset,short/2,peak),g=p(long-inset,short/2,peak);
     face([a,b,g,e],roof,'#594c3a66');
     face([e,g,c,d],roof,'#594c3a66');
     face([a,e,d],roof,'#594c3a66');
     face([b,c,g],roof,'#594c3a66');
     return;
    }
    const ridge=v+dep*.5,peak=f+Math.min(24,dep*.26);
    face([[u,v,f],[u+wid,v,f],[u+wid,ridge,peak],[u,ridge,peak]],roof,'#594c3a66');
    face([[u,ridge,peak],[u+wid,ridge,peak],[u+wid,v+dep,f],[u,v+dep,f]],roof,'#594c3a66');
    face([[u,v,f],[u,ridge,peak],[u,v+dep,f]],color);
    face([[u+wid,v,f],[u+wid,v+dep,f],[u+wid,ridge,peak]],color);
   }else face(points.map(([a,b])=>[a,b,f]),'#b79c78');
  }
  // Retained native towers already have a two-storey podium and stepped
  // upper masses in the orbit renderer. Use that exact existing design
  // in eye space too; only the original ground envelope is a collider.
  function retainedTower(lot,solid,wall,roof,front){
   const {floors,style}=lot.tower,story=metre*storeyMetres(lot);
   const depth=lot.footprint??122,centre=solid.x+solid.width/2,end=solid.y+solid.depth;
   boxShape(solid.x,solid.y,solid.width,solid.depth,story*2,wall,roof,0,2,front,38,'flat');
   const tiers=style===1?3:style===3?Math.ceil(floors/9):1;
   let remaining=floors-2,base=story*2;
   for(let j=0;j<tiers;j++){
    const n=Math.ceil(remaining/(tiers-j)),height=n*story;
    const w=upperWidth(lot)-j*9,d=depth-10-j*4,inset=5+2*j;
    boxShape(centre-w/2,end-inset-d,w,d,height,wall,roof,base,n,-1,38,'flat');
    remaining-=n;base+=height;
   }
  }
  function tree(u,v,style){
   const q=view(u,v,0);
   if(q[2]<near||q[2]>780||Math.abs(q[0])>q[2]*sideLimit+41)return;
   const base=project(q),groundScale=lens/q[2],ht=65+style*12;
   queue.push({depth:q[2],draw(){
    ctx.save();ctx.translate(...base);ctx.scale(groundScale,groundScale);
    ctx.fillStyle='#74543d';ctx.fillRect(-1.8,-ht,3.6,ht);
    const amber=style===1;
    for(const [u,v,r,color] of [[-16,-ht,24,amber?'#d89a3f':'#849758'],[16,-ht-4,25,amber?'#edac55':'#a5aa58'],[0,-ht-23,26,amber?'#f4c46b':'#aeba71']]){
     ctx.fillStyle=color;ctx.beginPath();ctx.arc(u,v,r,0,Math.PI*2);ctx.fill();
    }
    ctx.restore();
   }});
  }
  // A retained streetlight is a real solid on the street, even where
  // the measured atlas takes over on the next tile. Render the exact
  // installed base and the existing artwork height/arm. Never synthesize
  // posts on a measured tile with an empty streetLights array.
  function streetLight(tile,p){
   if(!Array.isArray(p.base)||p.base.length!==4||!p.base.every(Number.isFinite)||
      ![p.x,p.y,p.height].every(Number.isFinite)||p.height<=0)return;
   const [a,b,w,d]=p.base;
   if(w<=0||d<=0)return;
   const base=[tile.x+a,tile.y+b,w,d],key=base.join('/');
   if(renderedStreetLights.has(key))return;
   renderedStreetLights.add(key);
   const x=tile.x+p.x,y=tile.y+p.y,top=p.height/rise;
   const dark='#283a37';
   boxShape(...base,8/rise,dark,null);
   boxShape(x-1.7,y-1.7,3.4,3.4,top,dark,null);
   boxShape(x-1.7,y-1.7,13,3.4,3.4/rise,dark,null,top-3.4/rise);
   boxShape(x+4,y-2.5,16,5,5/rise,'#32443b',null,top-2/rise);
   boxShape(x+5,y-1.5,14,3,3/rise,night?'#ffd984':'#e8d7aa',null,top-6/rise);
  }
  // These are existing visual signal posts, not new street colliders.
  // Each pair faces its original road axis; colors come only from the
  // current shared rule snapshot (including its all-red wait state).
  function junctionSignal(tile){
   if(typeof signalAt!=='function')return;
   const g=layout(tile);if(!g.signal||tile.rebuild||tile.network?.closed||tile.network?.tunnel)return;
   const posts=nativeSignalArtwork(tile,signalAt(tile));
   for(const p of posts){
    const {x:u,y:v,axis,base,pole,head,cap}=p;
    const camera=view(u,v,25/rise);
    if(camera[2]<near-20||camera[2]>1000||Math.abs(camera[0])>(camera[2]+30)*1.2)continue;
    // The whole original post fits inside this conservative bound.
    // Reject only when every corner is outside one actual canvas plane;
    // these linear tests also hold for a near-clipped housing silhouette.
    const corners=[];
    for(const a of [-8,8])for(const b of [-8,8])for(const z of [0,51/rise])corners.push(view(u+a,v+b,z));
    const sideMax=(w/2+2)/lens,topMax=(horizon+2)/lens,bottomMax=(h-horizon+2)/lens;
    if(corners.every(p=>p[2]<near)||corners.every(p=>p[0]>sideMax*p[2])||
       corners.every(p=>p[0]<-sideMax*p[2])||corners.every(p=>p[1]>topMax*p[2])||
       corners.every(p=>p[1]<-bottomMax*p[2]))continue;
    boxShape(...base.rect,2/rise,base.color,null);
    const pw=pole.rect[2],ph=(v-pole.rect[1])/rise;
    boxShape(u-pw/2,v-pw/2,pw,pw,ph,pole.color,null);
    const oriented=(part,depth)=>{
     const width=part.rect[2],z=(v-part.rect[1]-part.rect[3])/rise,height=part.rect[3]/rise;
     if(axis===0)boxShape(u-depth/2,v-width/2,depth,width,height,part.color,null,z);
     else boxShape(u-width/2,v-depth/2,width,depth,height,part.color,null,z);
    };
    oriented(head,5);oriented(cap,5.5);
    // Both ends of the same road share the same supplied phase; a
    // cross-axis view sees the housing side, not an invented color.
    const side=axis===0?Math.sign(x-u):Math.sign(y-v);if(!side)continue;
    for(const l of p.lenses){
     const z=(v-l.point[1])/rise,r=l.radius,points=[];
     for(let i=0;i<16;i++){
      const d=i*Math.PI/8,a=r*Math.cos(d),b=r/rise*Math.sin(d);
      points.push(axis===0?[u+side*2.55,v+a,z+b]:[u+a,v+side*2.55,z+b]);
     }
     face(points,l.color);
    }
   }
  }
  // The retained four-lane road has a measured carriageway profile
  // (including its merge into a loaded two-lane tile). Use precisely the
  // original districtStreet geometry in eye space, rather than painting
  // the old constant two-lane strip over this physical road.
  // The signed station lift is a real ground solid, not merely a map
  // label. Use its original floor rectangle and current block membership;
  // 2.5m is visual canopy height only, not a surveyed vertical clearance.
  // The point marks the existing street-facing side, not an access portal.
  const renderedStationLifts=new Set();
  function stationLifts(tile){
   if(!tile.rebuild)return;
   const [left,top,width,depth]=tile.rebuild.bounds;
   for(const block of tile.rebuild.blocks)for(const lift of block.stations??[]){
    if(renderedStationLifts.has(lift.id))continue;
    const [u,v,w,d]=lift.rect;
    if(u>=left+width||u+w<=left||v>=top+depth||v+d<=top)continue;
    renderedStationLifts.add(lift.id);
    const passage=lift.id.startsWith('xlp-'),tint=passage?'#9a4d22':'#196b75',height=2.5*metre;
    const points=[[u,v],[u+w,v],[u+w,v+d],[u,v+d]];
    const [px,py]=lift.point;
    const front=py<v?0:px>u+w?1:py>v+d?2:px<u?3:-1;
    for(let i=0;i<4;i++){
     if(i===0&&y>v||i===1&&x<u+w||i===2&&y<v+d||i===3&&x>u)continue;
     const [a,b]=points[i],[e,g]=points[(i+1)%4];
     const distance=face([[a,b,0],[e,g,0],[e,g,height],[a,b,height]],tint,'#375759');
     if(distance==null)continue;
     const length=Math.hypot(e-a,g-b);
     const panel=(l,r,lo,hi,color)=>{
      const p=(k,z)=>[a+(e-a)*k/length,b+(g-b)*k/length,z];
      face([p(l,lo),p(r,lo),p(r,hi),p(l,hi)],color,null,false,distance);
     };
     panel(6,length-6,8,height-6,'#7db6b9');
     panel(6,length-6,height-12,height-8,'#dce9d4');
     if(i===front){
      // Colour the actual sidewalk-facing facade without implying a
      // walkable opening in the existing collision geometry.
      const mid=length/2;
      panel(mid-14,mid+14,8,height-15,passage?'#c68958':'#396f79');
      panel(mid-14,mid+14,height-18,height-15,'#dce9d4');
     }
    }
    face(points.map(([a,b])=>[a,b,height]),'#dce9d4');
   }
  }
  function fourLaneGround(tile){
   const cy=tile.dy+280,arms=[];
   const half=(axis,a)=>tile.streetSection?.(axis,a).half??144;
   for(const axis of [0,1])for(const d of [-1,1]){
    const center=axis?cy:420,end=axis?(d>0?560+tile.dy-cy:cy):420;
    const width=z=>half(axis,center+d*z);
    const taper=width(end)<144,points=[0];
    if(taper)for(let z=8;z<end;z+=8)points.push(z);
    points.push(end);
    const at=(z,q,height=.10)=>axis?[tile.x+420-q,tile.y+cy+d*z,height]:[tile.x+420+d*z,tile.y+cy+q,height];
    arms.push({axis,d,end,width,points,taper,at});
   }
   // Both aprons precede both carriageways: their intersection is not
   // falsely covered by a separate pale curb or pavement. Use the
   // same eye-space asphalt material as adjoining measured roads; the
   // existing retained district's pavement uses its original apron tint.
   for(const apron of [34,0])for(const {width,points,at} of arms){
    face([...points.map(z=>at(z,-width(z)-apron,.09)),
      ...points.slice().reverse().map(z=>at(z,width(z)+apron,.09))],
      apron?'#d8c7a3':'#536562',null,true);
   }
   const line=(at,a,x,b,y,color,thickness)=>{
    const dx=b-a,dy=y-x,length=Math.hypot(dx,dy);
    if(!length)return;
    const u=-dy*thickness/2/length,v=dx*thickness/2/length;
    face([at(a+u,x+v,.12),at(b+u,y+v,.12),at(b-u,y-v,.12),at(a-u,x-v,.12)],color,null,true);
   };
   for(const {d,end,width,taper,at} of arms){
    for(const side of [-1,1]){
     const step=taper?8:end;
     for(let z=145;z<end;z+=step){
      const next=Math.min(z+step,end);
      line(at,z,(width(z)-4)*side,next,(width(next)-4)*side,'#f9efd0',2);
     }
     line(at,196,3*side,end,3*side,'#f8d584',2);
     for(let z=207;z<end;z+=39){
      const next=Math.min(z+19,end);
      if(width(next)>105)line(at,z,72*side,next,72*side,'#f9efd0',2);
     }
    }
    if(!tile.rural){
     const h=Math.floor((width(178)-4)/12)*12;
     for(let j=-h;j<h;j+=12)
      face([at(154,j,.13),at(178,j,.13),at(178,j+6,.13),at(154,j+6,.13)],'#f9efd0',null,true);
     line(at,190,-d*6,190,-d*(width(190)-6),'#f9efd0',4);
    }
    // districtStreet paints this precise outbound merge arrow only when
    // a retained four-lane arm tapers to its existing narrower neighbour.
    // Project the same seven points in the same rotated arm coordinates.
    if(taper&&end>=360){
     const z=end-161,q=d*(width(z)-34),a=d>0?-.42:Math.PI-.42,c=Math.cos(a),s=Math.sin(a);
     face([[-12,-2],[3,-2],[1,-6],[14,0],[1,6],[3,2],[-12,2]]
       .map(([u,v])=>at(z+d*(c*u-s*v),q+s*u+c*v,.125)),'#f9f1d7cc',null,true);
    }
   }
  }
  // Clip the original signed arrow polygon to each tile; the usual
  // scene paint order can then draw adjacent halves exactly once.
  function laneArrow(tile,segment,line){
   if(!Array.isArray(segment.restrictions)||segment.restrictions.length||!['forward','reverse'].includes(line.direction))return;
   const [[x,y],[u,v]]=line.points,dx=Math.sign(u-x),dy=Math.sign(v-y);
   if(Math.abs(dx)+Math.abs(dy)!==1)return;
   const cx=(u+x)/2,cy=(v+y)/2,[left,top,w,h]=tile.rebuild.bounds;
   if(cx+16<left||cx-16>left+w||cy+16<top||cy-16>top+h)return;
   let pts=[[-15,-2],[3,-2],[3,-6],[16,0],[3,6],[3,2],[-15,2]]
    .map(([a,b])=>[cx+dx*a-dy*b,cy+dy*a+dx*b]);
   for(const [axis,edge,sign] of [[0,left,1],[0,left+w,-1],[1,top,1],[1,top+h,-1]]){
    const kept=[];
    for(let i=0;i<pts.length;i++){
     const p=pts[i],q=pts[(i+1)%pts.length],a=sign*(p[axis]-edge),b=sign*(q[axis]-edge);
     if(a>=0)kept.push(p);
     if((a>=0)!==(b>=0)){
      const f=a/(a-b);kept.push([p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f]);
     }
    }
    pts=kept;if(pts.length<3)return;
   }
   face(pts.map(([x,y])=>[x,y,.125]),'#e3e5cc',null,true);
  }
  // The original farmJunction selects the road grade from the actual
  // row and column. Preserve those material bands and the junction
  // paint order; fine gravel stipple remains the top-down texture.
  function countryGround(tile){
   const i=Math.round(tile.x/840),j=Math.round(tile.y/720),cy=tile.dy+280,end=560+tile.dy;
   const order={access:0,gravel:1,collector:2},roads=[{type:countryClass(i),vertical:true},{type:countryClass(j),vertical:false}];
   for(const {type,vertical} of roads.sort((a,b)=>order[a.type]-order[b.type])){
    const length=vertical?end:840,centre=vertical?cy:420;
    const paint=(a,b,w,h,color)=>vertical?rectangle(tile.x+420-b-h,tile.y+a,h,w,color,.10):rectangle(tile.x+a,tile.y+cy+b,w,h,color,.10);
    const strip=(mid,w,color)=>paint(0,mid-w/2,length,w,color);
    if(type==='collector'){
     strip(0,164,'#b8aa75');strip(0,154,'#f4dfac');strip(0,144,'#747f77');
     for(const d of [-1,1]){
      strip(d*65,2,'#eee2bc');
      if(national)for(const [a,b] of [[0,centre-86],[centre+86,length]])if(b>a)paint(a,d*77-4,b-a,8,'#ceb98b');
     }
     for(let n=9;n<length-20;n+=42)if(Math.abs(n-centre)>92)paint(n,-1.5,22,3,'#f8d584');
    }else{
     const gravel=type==='gravel',snow=tile.climate==='snow';
     strip(0,163,snow?'#dce2cd':gravel?'#aeaa65':'#abc674');
     strip(0,148,snow?'#d4d5bd':gravel?'#d2b483':tile.zone==='field'?'#b5c079':'#9cc271');
     for(const d of [-1,1]){
      strip(d*36,57,snow?'#c1c9b6':gravel?'#dec396':'#c3c383');
      for(const track of [18,54]){
       strip(d*track,11,gravel?'#b9996c':'#bda875');
       strip(d*track,6,gravel?'#c8a773':'#d7c389');
      }
     }
    }
   }
  }
  function paintParkRows(rows){
   for(const {color,points} of rows)face(points,color,null,true);
  }
  function parkPortalGround(tile){
   for(const {rows,bounds:[l,t,r,b]} of nativeParkArtwork(tile).portals){
    // Skipping a whole portal is conservative: its ground polygon lies
    // inside the four corners, and all camera rejection planes are linear.
    const camera=[[l,t],[r,t],[r,b],[l,b]].map(([u,v])=>view(u,v,.39));
    if(camera.every(p=>p[2]<near)||camera.every(p=>p[2]>1100)||
       camera.every(p=>p[0]>(p[2]+8)*1.2)||camera.every(p=>p[0]<-(p[2]+8)*1.2))continue;
    paintParkRows(rows);
   }
  }
  function streetGround(tile){
   if(national&&tile.lake&&!tile.rebuild){paintParkRows(nativeParkArtwork(tile).paths);return}
   if(tile.rebuild){
    const {segments,blocks,bounds:[left,top,w,h]}=tile.rebuild;
    // Every ordinary measured ground polygon below (including apron,
    // lanes, parcels, bays, arrows, crossings and water) is clipped to
    // these exact signed bounds. The existing per-face rejection planes
    // are linear in ground coordinates. Reject a whole set only when ALL
    // four bounds corners are strictly outside the SAME original plane.
    // A bridge-bank may extend beyond bounds, so keep its original path.
    if([left,top,w,h].every(Number.isFinite)&&w>0&&h>0&&
       !(tile.boxes??[]).some(q=>q[4]==='bridge-bank')){
     const camera=[[left,top],[left+w,top],[left+w,top+h],[left,top+h]].map(p=>view(...p,0)),eps=1e-6;
     if(camera.every(p=>p[2]<near-eps)||camera.every(p=>p[2]>1100+eps)||
       camera.every(p=>p[0]>(p[2]+8)*1.2+eps)||
       camera.every(p=>p[0]<-(p[2]+8)*1.2-eps))return;
    }
    const patch=([x,y,width,depth],colour,z)=>{
     const a=Math.max(x,left),b=Math.max(y,top),u=Math.min(x+width,left+w),v=Math.min(y+depth,top+h);
     if(a<u&&b<v)rectangle(a,b,u-a,v-b,colour,z);
    };
    // The same signed parcel paint as the original 2D map depicts
    // land use and the actual boundary, not a new wall or access right.
    // Split only the existing flat tint/border at the loaded tile edge.
    const staticRows=staticMeasuredGround(tile);
    if(staticRows)for(const row of staticRows.parcels)rectangle(...row);
    else measuredParcelRows(blocks,patch);
    // Preserve the existing road/water overlay order: a physical deck
    // or marked carriageway wins wherever actual surfaces meet.
    for(const p of extraFootways(tile))patch(p,'#ebd9b7',.11);
    const roadPaint=signedRoadPaint(tile);
    // The real apron underlies the existing road, sidewalk, slots and
    // crossing/wet overlays; individual bay geometry and rights remain.
    for(const r of roadPaint.aprons)rectangle(...r,'#78897e',.089);
    for(const s of segments){
     const [[x,y],[u,v]]=s.points,r=localLane;
     patch([x-r,y-r,u-x+r*2,v-y+r*2],'#536562',.10);
     for(const p of s.sidewalks)patch(p,'#ebd9b7',.11);
    }
    // Paint the exact accepted dry shoulder approach once, on its
    // surveyed tile only, before bays and the unchanged road markings.
    for(const {axis,half,points} of tile.rebuild.walkwayTransitions??[]){
     const rim=(p,side)=>[p[0]+(axis?side*half:0),p[1]+(axis?0:side*half),.112];
     face([...points.map(p=>rim(p,-1)),...points.slice().reverse().map(p=>rim(p,1))],'#ebd9b7',null,true);
    }
    if(staticRows)for(const row of staticRows.parking)rectangle(...row);
    else measuredParkingRows(blocks,patch);
    // Draw the original road centre and edge paint on open segments.
    // Batch projected cells to avoid hundreds of separate Canvas fills.
    // Re-check current restrictions each frame; no cached permission.
    const {marks}=roadPaint;
    for(const color of ['#f9efd0','#f8d584']){
     if(!ctx.moveTo){
      for(const q of marks)if(q.color===color&&Array.isArray(q.s.restrictions)&&!q.s.restrictions.length)rectangle(...q.rect,color,.121);
      continue;
     }
     let any=false;ctx.fillStyle=color;ctx.beginPath();
     for(const q of marks){
      if(q.color!==color||!Array.isArray(q.s.restrictions)||q.s.restrictions.length)continue;
      const [x,y,w,h]=q.rect,camera=[[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(p=>view(...p,.121));
      if(camera.every(p=>p[2]<near)||camera.every(p=>p[2]>1100)||
         camera.every(p=>p[0]>(p[2]+8)*1.2)||camera.every(p=>p[0]<-(p[2]+8)*1.2))continue;
      const pts=clip(camera).map(project);
      if(!pts.length)continue;
      any=true;ctx.moveTo(...pts[0]);for(const p of pts.slice(1))ctx.lineTo(...p);ctx.closePath();
     }
     if(any)ctx.fill();
    }
    // Actual original lane markings. Do not infer permission from a
    // direction label: restricted or unknown segments receive no arrow.
    for(const s of segments)for(const line of s.lanes??[])laneArrow(tile,s,line);
    // Same original crossing artwork as drawRebuildExterior: the two
    // actual verge approaches, tactile strips and twelve narrow zebra
    // bars. Clip the whole original rectangles at the loaded tile edge.
    // The existing no-crossing restriction also hides these markings.
    // This painting creates no new walk permission or road surface.
    const paintedCrossings=new Set();
    for(const {s,key,groups} of roadPaint.crossings){
     if(!Array.isArray(s.restrictions)||s.restrictions.includes('no-crossing')||paintedCrossings.has(key))continue;
     paintedCrossings.add(key);
     // Keep original color-run order where crossings touch one another.
     for(const {color,rects} of groups){
      if(!ctx.moveTo){for(const r of rects)rectangle(...r,color,.13);continue}
      ctx.fillStyle=color;ctx.beginPath();let any=false;
      for(const [l,t,w,h] of rects){
       const r=l+w,b=t+h,camera=[[l,t],[r,t],[r,b],[l,b]].map(p=>view(...p,.13));
       if(camera.every(p=>p[2]<near)||camera.every(p=>p[2]>1100)||
          camera.every(p=>p[0]>(p[2]+8)*1.2)||camera.every(p=>p[0]<-(p[2]+8)*1.2))continue;
       const pts=clip(camera).map(project);if(!pts.length)continue;
       any=true;ctx.moveTo(...pts[0]);for(const p of pts.slice(1))ctx.lineTo(...p);ctx.closePath();
      }
      if(any)ctx.fill();
     }
    }
    // The signed wet rectangles already exclude all bridge decks. Paint
    // them after the road/apron/pavement so the first-person surface
    // agrees with collision classification. The same solid rail can
    // intersect more than one tile; draw its original footprint once.
    if(Array.isArray(tile.rebuild.waterRects)){
     for(const [x,y,w,h] of tile.rebuild.waterRects)
      patch([tile.x+x,tile.y+y,w,h],'#589ba9',.14);
     for(const [x,y,w,h,kind] of tile.boxes??[])if(kind==='bridge-bank'){
      const rect=[tile.x+x,tile.y+y,w,h],key=rect.join('/');
      if(renderedBridgeRails.has(key))continue;
      renderedBridgeRails.add(key);
      boxShape(...rect,metre,'#466163',null);
     }
    }
    return;
   }
   if(tile.fourLane){fourLaneGround(tile);return}
   if(tile.key&&tile.rural&&!tile.place&&tile.roadTier==null&&!tile.network&&!tile.avenue&&!tile.center&&!tile.harbor&&!tile.lake&&
      (tile.area!=='境外水域'||coastCrossingTile(tile))){countryGround(tile);return}
   const end=560+tile.dy,bays=parkingBays(tile);
   const footways=nativeFootways(tile,bays);
   if(footways.length){
    // All cells are one opaque material. Batch the projected, clipped
    // subpaths instead of one Canvas fill per four-unit curved cell.
    // A minimal Canvas adapter may expose only the original lineTo path.
    if(!ctx.moveTo)for(const [x,y,w,h] of footways)rectangle(tile.x+x,tile.y+y,w,h,'#ebd9b7',.09);
    else{
     ctx.fillStyle='#ebd9b7';ctx.beginPath();
     let any=false;
     for(const [a,b,w,h] of footways){
      const u=tile.x+a,v=tile.y+b;
      const camera=[[u,v],[u+w,v],[u+w,v+h],[u,v+h]].map(([x,y])=>view(x,y,.09));
      if(camera.every(p=>p[2]<near)||camera.every(p=>p[2]>1100)||
        camera.every(p=>p[0]>(p[2]+8)*1.2)||camera.every(p=>p[0]<-(p[2]+8)*1.2))continue;
      const points=clip(camera).map(project);
      if(!points.length)continue;
      any=true;ctx.moveTo(...points[0]);
      for(const p of points.slice(1))ctx.lineTo(...p);
      ctx.closePath();
     }
     if(any)ctx.fill();
    }
   }
   const ordinary=nativeUrbanMarks(tile);
   const lane=ordinary?'#747f77':'#6d7773',curb=ordinary?'#f9efd0':'#f9e1b7',stripe=ordinary?'#f8d584':'#f3cd80';
   function strip(vertical,start,end,sectionAt){
    const point=(d,n)=>[tile.x+(vertical?n:d),tile.y+(vertical?d:n),.1];
    if(ordinary&&ctx.moveTo){
     // Keep exactly the previous 48-unit cross sections and individual
     // camera rejection/near clipping, but fill each opaque material as
     // one compound path. Adjacent quadrilaterals then share an edge in
     // the same fill instead of independently antialiasing against grass.
     const cells=[];
     for(let a=start;a<end;a+=48){
      const b=Math.min(end,a+48),[i,r]=sectionAt(a),[j,s]=sectionAt(b);
      cells.push({a,b,i,r,j,s});
     }
     const paint=(apron,color)=>{
      ctx.fillStyle=color;ctx.beginPath();let any=false;
      for(const {a,b,i,r,j,s} of cells){
       const camera=[point(a,i-r-apron),point(a,i+r+apron),point(b,j+s+apron),point(b,j-s-apron)].map(p=>view(...p));
       if(camera.every(p=>p[2]<near)||camera.every(p=>p[2]>1100)||
          camera.every(p=>p[0]>(p[2]+8)*1.2)||camera.every(p=>p[0]<-(p[2]+8)*1.2))continue;
       const pts=clip(camera).map(project);if(!pts.length)continue;
       any=true;ctx.moveTo(...pts[0]);for(const p of pts.slice(1))ctx.lineTo(...p);ctx.closePath();
      }
      if(any)ctx.fill();
     };
     paint(4,curb);paint(0,lane);
     // Finite, visual-only asphalt feather on the native side of a
     // verified common signed road. Each fill is made from exactly the
     // original road cells; no grass, footway, mark or other tile expands.
     const lineProject=(a,b)=>{
      if(a[2]<near&&b[2]<near)return null;
      if(a[2]<near||b[2]<near){
       const f=(near-a[2])/(b[2]-a[2]);
       const q=[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,near];
       if(a[2]<near)a=q;else b=q;
      }
      return [project(a),project(b)];
     };
     const fadeColor=t=>{const a=[83,101,98],b=[116,127,119];return 'rgb('+a.map((v,i)=>Math.round(v+(b[i]-v)*Math.max(0,Math.min(1,t)))).join(',')+')'};
     for(const dir of [-1,1]){
      const part=dir<0?cells.slice(0,3):cells.slice(-3);
      if(!part.length)continue;
      const pieces=[];
      for(const {a,b,i,r,j,s} of part){
       const camera=[point(a,i-r),point(a,i+r),point(b,j+s),point(b,j-s)].map(p=>view(...p));
       if(camera.every(p=>p[2]<near)||camera.every(p=>p[2]>1100)||
          camera.every(p=>p[0]>(p[2]+8)*1.2)||camera.every(p=>p[0]<-(p[2]+8)*1.2))continue;
       const pts=clip(camera).map(project);if(pts.length)pieces.push({a,b,i,j,pts});
      }
      if(!pieces.length)continue;
      const edge=dir<0?part[0].a:part.at(-1).b,inner=dir<0?part.at(-1).b:part[0].a;
      const [ec]=sectionAt(edge),[ic]=sectionAt(inner),atEdge=point(edge+dir,ec);
      const neighbor=world.at(atEdge[0],atEdge[1]);
      if(!nativeSignedRoadSeam(tile,neighbor,vertical,dir))continue;
      const edgeLine=lineProject(view(...point(edge,ec-localLane)),view(...point(edge,ec+localLane)));
      const innerLine=lineProject(view(...point(inner,ic-localLane)),view(...point(inner,ic+localLane)));
      let gradient=null;
      if(edgeLine&&innerLine&&ctx.createLinearGradient){
       const [a,b]=edgeLine,dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy);
       if(d>.001){
        let u=-dy/d,v=dx/d;
        const distance=p=>(p[0]-a[0])*u+(p[1]-a[1])*v;
        if(innerLine.reduce((sum,p)=>sum+distance(p),0)<0){u=-u;v=-v}
        const span=Math.min(...innerLine.map(distance));
        if(span>.001){
         // A gradient normal to the actual projected edge has the exact
         // signed color all along the shared edge, and reaches the native
         // color before either endpoint of the inner boundary.
         gradient=ctx.createLinearGradient(a[0],a[1],a[0]+u*span,a[1]+v*span);
         gradient.addColorStop(0,'#536562');gradient.addColorStop(1,'#747f77');
        }
       }
      }
      if(!gradient&&ctx.createLinearGradient){
       // If a complete cross-section crosses/vanishes behind the near
       // plane, use a clipped longitudinal edge line. Its visible color
       // range is interpolated at that actual clip, never restarted.
       for(const offset of [0,-localLane,localLane]){
        let a=view(...point(edge,ec+offset)),b=view(...point(inner,ic+offset)),from=0,to=1;
        if(a[2]<near&&b[2]<near)continue;
        if(a[2]<near||b[2]<near){
         const f=(near-a[2])/(b[2]-a[2]),q=[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,near];
         if(a[2]<near){a=q;from=f}else{b=q;to=f}
        }
        const p=project(a),q=project(b);
        if(Math.hypot(p[0]-q[0],p[1]-q[1])<=.001)continue;
        gradient=ctx.createLinearGradient(...p,...q);
        gradient.addColorStop(0,from===0?'#536562':fadeColor(from));
        gradient.addColorStop(1,to===1?'#747f77':fadeColor(to));break;
       }
      }
      if(gradient){
       ctx.fillStyle=gradient;ctx.beginPath();
       for(const {pts} of pieces){ctx.moveTo(...pts[0]);for(const p of pts.slice(1))ctx.lineTo(...p);ctx.closePath()}
       ctx.fill();
      }else{
       // A near-plane edge may be completely behind the eye. Keep the
       // same visible polygons and conservative per-cell color rather
       // than projecting an invalid or unbounded screen gradient.
       for(const {a,b,pts} of pieces)polygon(ctx,pts,fadeColor(Math.abs((a+b)/2-edge)/Math.abs(inner-edge)));
      }
     }
     // The original vertical dash shapes remain separate; the horizontal
     // approach marks are still drawn from their original true source.
     if(vertical)for(const {a,b,i,j} of cells)if(Math.floor(a/48)%2===0)
      face([point(a,i-2),point(a,i+2),point(b,j+2),point(b,j-2)],stripe,null,true);
     return;
    }
    for(let a=start;a<end;a+=48){
     const b=Math.min(end,a+48),[i,r]=sectionAt(a),[j,s]=sectionAt(b);
     const band=(l,h,u,v,k)=>face([point(a,i+l),point(a,i+h),point(b,j+v),point(b,j+u)],k,null,true);
     band(-r-4,r+4,-s-4,s+4,curb);
     band(-r,r,-s,s,lane);
     if((vertical||!ordinary)&&Math.floor(a/48)%2===0)band(-2,2,-2,2,stripe)
    }
   }
   const cy=tile.dy+280,closed=tile.network?.closed;
   if(!tile.place?.promenade)strip(true,closed<0?cy:0,closed>0?cy:end,
    v=>[roadCenter(tile,v),tile.network?.spine?spineHalf(tile,v):localLane]);
   strip(false,0,840,u=>{
    if(!tile.avenue)return [cy,localLane];
    const {mid,half}=section(tile.avenue,u);
    return [mid,half]
   });
   // Original horizontal approach dashes stop short of the junction.
   if(ordinary)for(let u=0;u<840;u+=42)if(Math.abs(u+11-ordinary.cx)>=120)
    rectangle(tile.x+u+8,tile.y+ordinary.cy-1.5,21,3,stripe,.11);
   // The retained road's actual parkingBays already define its parking
   // assistance/envelope and top-down slot markings. Paint that same
   // footprint in eye space; a parking apron is not empty bare ground.
   for(const bay of bays){
    const x=tile.x+bay.x-bay.length/2,y=tile.y+bay.y,dir=bay.dir;
    rectangle(x,y-14,bay.length,28,'#ada386',.12);
    rectangle(x+1,y-13,bay.length-2,26,'#858c7d',.13);
    const tip=y+dir*10;
    for(const [z,side] of [[x+4,1],[x+bay.length-4,-1]]){
     rectangle(z-1,Math.min(y-dir*11,tip),2,21,'#f9efd0',.14);
     rectangle(Math.min(z,z+9*side),tip-1,9,2,'#f9efd0',.14);
    }
   }
   if(ordinary){
    const cx=tile.x+ordinary.cx,cy=tile.y+ordinary.cy;
    const region=[[cx-130,cy-130],[cx+130,cy-130],[cx+130,cy+130],[cx-130,cy+130]].map(([x,y])=>view(x,y,.15));
    const outside=region.every(p=>p[2]<near)||region.every(p=>p[2]>1100)||
       region.every(p=>p[0]>(p[2]+8)*1.2)||region.every(p=>p[0]<-(p[2]+8)*1.2);
    // The original bus court lies well west of the junction. If the
    // junction alone is offscreen, still draw that actual independent
    // surface below in its original overlay order.
    if(outside&&!tile.busCourt)return;
    // Paint the same four zebra groups, centre gaps and approach-only
    // bars, keeping the original dimensions and one-unit round corners.
    if(!outside)for(const group of ordinary.groups){
     if(!ctx.moveTo){for(const q of group)face(q.points,q.color,null,true);continue}
     ctx.fillStyle=group[0].color;ctx.beginPath();let any=false;
     for(const q of group){
      const [u,v,w,h]=q.rect,box=[[u,v],[u+w,v],[u+w,v+h],[u,v+h]].map(([x,y])=>view(x,y,.15));
      if(box.every(p=>p[2]<near)||box.every(p=>p[2]>1100)||
         box.every(p=>p[0]>(p[2]+8)*1.2)||box.every(p=>p[0]<-(p[2]+8)*1.2))continue;
      const camera=q.points.map(p=>view(...p));
      if(camera.every(p=>p[2]<near)||camera.every(p=>p[2]>1100)||
         camera.every(p=>p[0]>(p[2]+8)*1.2)||camera.every(p=>p[0]<-(p[2]+8)*1.2))continue;
      const pts=(box.every(p=>p[2]>=near)?camera:clip(camera)).map(project);if(!pts.length)continue;
      any=true;ctx.moveTo(...pts[0]);for(const p of pts.slice(1))ctx.lineTo(...p);ctx.closePath();
     }
     if(any)ctx.fill();
    }
   // Original native tunnel/underpass has no surface zebra at this
   // fallback junction. Do not depict a crossing where the original
   // overhead marks and existing pedestrian ground both forbid it.
   }else if(!tile.network?.tunnel)for(const side of [-1,1])for(let k=-3;k<=3;k++){
    const x=roadCenter(tile,cy)+side*(tile.network?.spine?174:100);
    rectangle(tile.x+x-15,tile.y+cy+k*18-5,30,10,'#ffefd2',.15)
   }
   // Native paired T-junctions have a real pedestrian pocket in the
   // overhead roadDetails painter. Preserve its signed, directional
   // footprint and paving instead of leaving the lawful plaza as turf.
   if(closed===1||closed===-1){
    const d=closed,length=d===1?560+tile.dy-cy:cy;
    const paving=(x,y,w,h,color,z=.15)=>{
     if(h>0)rectangle(tile.x+420+x,tile.y+cy+(d===1?y:-y-h),w,h,color,z);
    };
    paving(-98,44,196,length-44,'#a7c66b');
    paving(-65,44,130,length-44,'#957653');
    paving(-62,44,124,length-44,'#ead39d');
    // Leave the decorative one-unit tile-grid texture to the overhead
    // painter; the actual material footprints and their boundary agree.
    paving(-104,43,208,5,'#ffedc9',.152);
   }
   // The retained bus court already has a paved, physical departure
   // lane. Match the original flat blockArt's two rounded footprints
   // and four edge bars without introducing a vehicle, stop or right.
   if(tile.busCourt){
    const rounded=(x,y,w,h,color)=>{
     const r=4,pts=[];
     for(const [u,v,start] of [[x+w-r,y+r,-Math.PI/2],[x+w-r,y+h-r,0],
         [x+r,y+h-r,Math.PI/2],[x+r,y+r,Math.PI]])
      for(let i=0;i<=4;i++)pts.push([tile.x+u+r*Math.cos(start+i*Math.PI/8),tile.y+v+r*Math.sin(start+i*Math.PI/8),.153]);
     face(pts,color,null,true);
    };
    rounded(0,242,322,55,'#e3cfac');
    rounded(0,296,365,73,'#55716c');
    for(const y of [298,365])rectangle(tile.x+4,tile.y+y-1.5,308,3,'#f3dea0',.154);
    for(const x of [30,290])rectangle(tile.x+x-1.5,tile.y+303,3,57,'#fff3ce',.154);
   }
  }
  function nativeTramGround(tile){
   if(!hasNativeTramGround)return;
   const rows=nativeTramGroundModule.nativeTramTrackRects(tile);
   if(!rows.length)return;
   for(let i=0;i<rows.length;){
    const color=rows[i].color,j=i;while(i<rows.length&&rows[i].color===color)i++;
    if(!ctx.moveTo){for(let k=j;k<i;k++)rectangle(...rows[k].rect,color,.16);continue}
    ctx.fillStyle=color;ctx.beginPath();let any=false;
    for(let k=j;k<i;k++){
     const [a,b,m,n]=rows[k].rect,cam=[[a,b],[a+m,b],[a+m,b+n],[a,b+n]].map(([u,v])=>view(u,v,.16));
     if(cam.every(q=>q[2]<near)||cam.every(q=>q[2]>1100)||
        cam.every(q=>q[0]>(q[2]+8)*1.2)||cam.every(q=>q[0]<-(q[2]+8)*1.2))continue;
     const pts=clip(cam).map(project);if(!pts.length)continue;
     any=true;ctx.moveTo(...pts[0]);for(const p of pts.slice(1))ctx.lineTo(...p);ctx.closePath();
    }
    if(any)ctx.fill();
   }
  }
  function nativeTramPlatformGround(tile){
   // Current renderer may load before the new optional platform export
   // reaches its existing shared boulevard namespace. Preserve the old
   // tracks and normal camera rather than failing module linkage.
   const get=nativeTramGroundModule.nativeTramPlatformRects;
   if(typeof get!=='function')return;
   const rows=get(tile),z=.17;
   for(let i=0;i<rows.length;){
    const color=rows[i].color,j=i;while(i<rows.length&&rows[i].color===color)i++;
    const points=({rect:[u,v,w,h],radius:r})=>{
     if(!r)return [[u,v,z],[u+w,v,z],[u+w,v+h,z],[u,v+h,z]];
     const a=Math.min(r,w/2,h/2),p=[];
     for(const [x,y,start] of [[u+w-a,v+a,-Math.PI/2],[u+w-a,v+h-a,0],[u+a,v+h-a,Math.PI/2],[u+a,v+a,Math.PI]])
      for(let k=0;k<=8;k++)p.push([x+a*Math.cos(start+k*Math.PI/16),y+a*Math.sin(start+k*Math.PI/16),z]);
     return p;
    };
    if(!ctx.moveTo){for(let k=j;k<i;k++)face(points(rows[k]),color,null,true);continue}
    ctx.fillStyle=color;ctx.beginPath();let any=false;
    for(let k=j;k<i;k++){
     const [a,b,m,n]=rows[k].rect,bounds=[[a,b],[a+m,b],[a+m,b+n],[a,b+n]].map(([u,v])=>view(u,v,z));
     if(bounds.every(q=>q[2]<near)||bounds.every(q=>q[2]>1100)||
        bounds.every(q=>q[0]>(q[2]+8)*1.2)||bounds.every(q=>q[0]<-(q[2]+8)*1.2))continue;
     const cam=points(rows[k]).map(p=>view(...p));
     const projected=(bounds.every(q=>q[2]>=near)?cam:clip(cam)).map(project);if(!projected.length)continue;
     any=true;ctx.moveTo(...projected[0]);for(const p of projected.slice(1))ctx.lineTo(...p);ctx.closePath();
    }
    if(any)ctx.fill();
   }
  }
  // The original two-port painter owns the signed coastal outline and
  // deck rectangles. Adapt its static ground shapes directly into eye
  // space, after the underlying tile paint. No new map or water rule.
  function coastGround(){
   let path=[],paths=[],fillStyle,strokeStyle,lineWidth=1;
   const band=(a,b,width,color,z)=>{
    const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);if(!len)return;
    const u=-dy*width/2/len,v=dx*width/2/len;
    face([[a[0]+u,a[1]+v,z],[b[0]+u,b[1]+v,z],[b[0]-u,b[1]-v,z],[a[0]-u,a[1]-v,z]],color,null,true);
   };
   const adapter={
    save(){},restore(){},clip(){},beginPath(){path=[];paths=[]},moveTo(u,v){if(path.length)paths.push(path);path=[[u,v]]},lineTo(u,v){path.push([u,v])},closePath(){},
    get fillStyle(){return fillStyle},set fillStyle(v){fillStyle=v},get strokeStyle(){return strokeStyle},set strokeStyle(v){strokeStyle=v},
    get lineWidth(){return lineWidth},set lineWidth(v){lineWidth=v},
    fill(){if(fillStyle==='#599ca2')for(const p of [...paths,path])if(p.length>=3)face(p.map(([u,v])=>[u,v,.20]),fillStyle,null,true)},
    // Fine wave lines are a two-dimensional texture; the authoritative
    // shoreline, deck base, planks, deck edges and terminal outline are
    // the original visible world dimensions, not a new walking surface.
    stroke(){if(strokeStyle==='#d7c59b'||strokeStyle==='#eee2b2')for(const p of [...paths,path])for(let i=1;i<p.length;i++)band(p[i-1],p[i],lineWidth,strokeStyle,strokeStyle==='#d7c59b'?.21:.24)},
    fillRect(u,v,w,h){if(fillStyle==='#9d663f'||fillStyle==='#e1b983')rectangle(u,v,w,h,fillStyle,fillStyle==='#9d663f'?.22:.23)},
    strokeRect(u,v,w,h){if(strokeStyle!=='#f2e6c7')return;const q=[[u,v],[u+w,v],[u+w,v+h],[u,v+h],[u,v]];for(let i=1;i<q.length;i++)band(q[i-1],q[i],lineWidth,strokeStyle,.24)}
   };
   paintCoastFerry(adapter,{left:x-820,right:x+820,top:y-820,bottom:y+820});
  }
  if(indoor){
   if(isG102CabinRoom(room)){
    // 直接复用车厢地板、行李架和每排座位的碰撞坐标，不移动乘客。
    const [u,v,width,depth]=g102CabinFloor;
    rectangle(u,v,width,depth,'#a0b1b0');
    for(const box of g102Racks)boxShape(...box,24,'#8c7863');
    for(const row of g102Rows)for(const {box} of row.seats){
     boxShape(...box,10,'#476b91');
     boxShape(box[0],box[1],box[2],4,24,'#345776')
    }
    boxShape(u-5,v,5,depth,55,'#9ab1bb');
    boxShape(u+width,v,5,depth,55,'#9ab1bb');
    boxShape(u,v-5,width,5,55,'#d1d7d2');
    boxShape(u,v+depth,width,5,55,'#d1d7d2')
   }else{
    const fixtures=room==='shop:1'?shelves:room.startsWith('detention-')?[]:furniture;
    for(const [u,v,wid,dep] of fixtures)boxShape(u,v,wid,dep,19,'#ab7e54');
    if(room.startsWith('detention-'))boxShape(499,195,106,45,19,'#916b49');
    rectangle(30,90,780,435,'#dcc398');
    for(let i=0;i<16;i++)rectangle(30+i*49,90,1,435,'#cfb184',.05);
    boxShape(26,85,788,5,55,'#8ca286');
    boxShape(26,525,788,5,55,'#8ca286');
    boxShape(25,90,5,435,55,'#7e9682');
    boxShape(810,90,5,435,55,'#7e9682');
   }
  }else{
   const painted=new Set();
   for(let j=row(y-820);j<=row(y+820);j++){
    for(let i=column(x-820);i<=column(x+820);i++){
     const tile=world.at(i*width,originY(j));
     if(!tile)continue;
     const u=tile.x,v=tile.y;
     rectangle(u,v,840,560+tile.dy,streetBase(tile));
     streetGround(tile);
     // Original ordinary tram sleepers, rail edges and ground bed
     // paint share their exact native overhead source and end clip.
     nativeTramGround(tile);
     nativeTramPlatformGround(tile);
     // Actual two-port land crossing stripes and the dry approach ramp
     // come from the same clipped road/land source as the overhead map.
     for(const {color,rects} of coastCrossingPaint(tile)){
      if(!ctx.moveTo){for(const r of rects)rectangle(...r,color,.15);continue}
      ctx.fillStyle=color;ctx.beginPath();let any=false;
      for(const [u,v,w,h] of rects){
       const camera=[[u,v],[u+w,v],[u+w,v+h],[u,v+h]].map(([a,b])=>view(a,b,.15));
       if(camera.every(p=>p[2]<near)||camera.every(p=>p[2]>1100)||
          camera.every(p=>p[0]>(p[2]+8)*1.2)||camera.every(p=>p[0]<-(p[2]+8)*1.2))continue;
       const pts=clip(camera).map(project);if(!pts.length)continue;
       any=true;ctx.moveTo(...pts[0]);for(const p of pts.slice(1))ctx.lineTo(...p);ctx.closePath();
      }
      if(any)ctx.fill();
     }
     // The retained Cloud Port basin is a real, rectangular waterbody:
     // townGround and driveWater already use this exact water rectangle.
     // Draw its existing occupied rim and wet surface after the native
     // road/footway paint, without adding a new drive bridge or collider.
     if(!tile.rebuild&&tile.portBasin&&tile.boxes?.some(q=>q[0]===525&&q[1]===530&&q[2]===315&&q[3]===158)){
      rectangle(u+525,v+530,315,158,'#a67d53',.16);
      rectangle(u+531,v+537,309,146,'#65a9ad',.17);
     }
     // The original named harbour's authored water bands and central
     // bridge already classify driving water. Use the same conservative
     // maximum surf boundary; the existing road-deck paint remains in
     // its original central gap instead of visually allowing a wide
     // carriageway across either wet flank.
     if(!tile.rebuild&&tile.harbor&&!tile.place&&
        tile.boxes?.some(q=>q[0]===0&&q[1]===0&&q[2]===337&&q[3]===154)&&
        tile.boxes?.some(q=>q[0]===496&&q[1]===0&&q[2]===344&&q[3]===154)){
      rectangle(u,v,365,174,'#559eaa',.17);
      rectangle(u+475,v,365,174,'#559eaa',.17);
     }
     // Retained ordinary canal bridges already have these exact two
     // banks and a dry central deck. Only accept matching original
     // bank geometry; widened/other alignments keep their own surfaces.
     if(!tile.rebuild&&!tile.fourLane&&!tile.avenue&&tile.place?.canal&&!tile.place.promenade&&
        tile.boxes?.some(q=>q[0]===0&&q[1]===0&&q[2]===339&&q[3]===91)&&
        tile.boxes?.some(q=>q[0]===501&&q[1]===0&&q[2]===339&&q[3]===91)){
      for(const a of [0,501]){
       rectangle(u+a,v,339,91,'#936443',.16);
       rectangle(u+a,v,339,87,'#4d999f',.17);
      }
      rectangle(u+339,v,162,97,'#737e76',.18);
     }
     if(tile.water){
      const [a,b,rx,ry]=tile.water;
      if(national&&tile.lake&&!tile.rebuild){
       // Original physical ellipse (rx,ry), its dry rim and inner art.
       // A denser visual contour still uses precisely the same radii.
       paintParkRows(nativeParkArtwork(tile).water);
       parkPortalGround(tile);
      }else face(Array.from({length:24},(_,i)=>[u+a+rx*Math.cos(i*Math.PI/12),v+b+ry*Math.sin(i*Math.PI/12),.35]),'#79b3ad',null,true);
     }
     for(const lot of streetBuildings(tile,painted)){
      if(!lot.original&&!lot.use||lot.plotId==='bus')continue;
      const solid=buildingSolid(tile,lot),look=(lot.id??lot.variant)%walls.length;
      if(civilRoadArt.length||tramArt.length||ferryArt.length||bridgeArt.length)civilOccluders.push(lot.tower&&!lot.measured?{...solid,height:solid.height/solid.levels}:solid);
      if(lot.tower&&!lot.measured){
       retainedTower(lot,solid,walls[look],roofs[look],doorWall(tile,lot));continue;
      }
      // The surveyed plans' actual ground entrance is 32 units for
      // housingFloor and two metres for serviceFloor. Legacy artwork
      // keeps its original 38-unit door; no passage or right is changed.
      const spec=lot.measured?.spec,opening=spec?.kind==='housing'?32:spec?.kind==='service'?2*metre:38;
      const roofMode=spec?(spec.type==='detached'||spec.type==='lowrise'?'pitched':'flat'):null;
      boxShape(solid.x,solid.y,solid.width,solid.depth,solid.height,walls[look],roofs[look],0,solid.levels,doorWall(tile,lot),opening,roofMode)
     }
     // The native bus dispatch room already has a solid, authored
     // 80×26 collision footprint. Make that exact obstruction visible;
     // the original top-down face rises 26 units above its footprint.
     // This is exterior art only, not a new door, room or collision.
     if(tile.busCourt&&!tile.rebuild){
      const dispatch=tile.boxes?.find(q=>q[4]==='dispatch'&&q[0]===228&&q[1]===245&&q[2]===80&&q[3]===26);
      if(dispatch){
       const [a,b,w,h]=dispatch,u=tile.x+a,v=tile.y+b,height=26;
       boxShape(u,v,w,h,height,'#236454');
       if(eye>height)face([[u,v,height],[u+w,v,height],[u+w,v+h,height],[u,v+h,height]],'#153f42');
      }
     }
     // Use the identical existing bench helper as overhead art and the
     // sit action. Its exact box stays the physical fixture; the two
     // elevations below come from the original painted 9/19-unit form.
     // Do not invent a bench where the source helper has none.
     const bench=!tile.rebuild&&nativeStreetBench(tile);
     if(bench){
      const [a,b,w,h]=bench.box,u=tile.x+a,v=tile.y+b;
      const wood='#ea9f50',back='#ae6339';
      for(const q of [5,51])boxShape(u+q,v+2,5,h-4,9,'#213c38');
      boxShape(u,v,w,h,2,wood,null,7);
      if(eye>9)face([[u,v,9],[u+w,v,9],[u+w,v+h,9],[u,v+h,9]],wood);
      boxShape(u,v,w,2,10,back,null,9);
      if(eye>19)face([[u,v,19],[u+w,v,19],[u+w,v+2,19],[u,v+2,19]],back);
     }
     stationLifts(tile);
     for(const lamp of tile.streetLights??[])streetLight(tile,lamp);
     junctionSignal(tile);
     for(const [a,b,style] of tile.key?tile.trees:trees)if(!coastVisible||tile.rebuild||!coastSea(u+a,v+b))tree(u+a,v+b,style);
    }
   }
   if(coastVisible)coastGround();
  }
  // Current road metal is drawn from the same physical body already
  // selected for the overhead frame. This is not a second traffic actor.
  function civilBodyHidden(u,q,bodyCorners,H){
   const blockingWall=(f,p)=>{
    let l=0,h=1;
    for(const [a,b,m,n] of [[x,p[0]-x,f.x,f.x+f.width],[y,p[1]-y,f.y,f.y+f.depth]]){
     if(Math.abs(b)<1e-12){if(a<=m||a>=n)return false;continue}
     const u=(m-a)/b,v=(n-a)/b;l=Math.max(l,Math.min(u,v));h=Math.min(h,Math.max(u,v));
     if(l>=h)return false;
    }
    return l>0&&l<1-1e-6;
   };
   return civilOccluders.some(f=>f.height>Math.max(H,eye)&&blockingWall(f,[u,q])&&bodyCorners.every(p=>blockingWall(f,p)));
  }
  function drawCivilRoadVehicle(v){
   const {x:u,y:q,c:cs,s:sn,L,W,bus,model,color,brake,lowBeam}=v;
   const H=bus?model[2]+3:model[3],localX=(x-u)*cs+(y-q)*sn,localY=-(x-u)*sn+(y-q)*cs;
   // Exterior faces are not an invented interior for a camera already
   // inside its currently occupied vehicle.
   if(Math.abs(localX)<L&&Math.abs(localY)<W&&eye<H)return;
   const worldPoint=([a,b,z])=>[u+cs*a-sn*b,q+sn*a+cs*b,z];
   const corners=[];
   for(const a of [-L,L])for(const b of [-W,W])for(const z of [0,H])corners.push(view(...worldPoint([a,b,z])));
   const sideMax=(w/2+2)/lens,topMax=(horizon+2)/lens,bottomMax=(h-horizon+2)/lens;
   if(corners.every(p=>p[2]<near)||corners.every(p=>p[2]>1100)||
      corners.every(p=>p[0]>sideMax*p[2])||corners.every(p=>p[0]<-sideMax*p[2])||
      corners.every(p=>p[1]>topMax*p[2])||corners.every(p=>p[1]<-bottomMax*p[2]))return;
   // Only an actual rendered full-height building can hide the entire
   // body here. Ground collision rays also hit low bridge railings; they
   // must not make the visible roof of a crossing car disappear.
   const bodyCorners=[[-L,-W],[L,-W],[L,W],[-L,W]].map(([a,b])=>worldPoint([a,b,0]));
   if(civilBodyHidden(u,q,bodyCorners,H))return;
   const ink='#263e3c',dark=civilTint(color,-.34),rim=civilTint(color,-.12),lit=civilTint(color,.24);
   const visible=pts=>{
    const [a,b,c]=pts,u=b.map((v,i)=>v-a[i]),v=c.map((v,i)=>v-a[i]);
    const normal=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    return normal[0]*(localX-a[0])+normal[1]*(localY-a[1])+normal[2]*(eye-a[2])>0;
   };
   const surface=(pts,k,edge=null,always=false)=>{
    if(always||visible(pts))face(pts.map(worldPoint),k,edge);
   };
   const band=(bot,top,k)=>{
    for(let i=0;i<bot.length;i++){
     const j=(i+1)%bot.length;
     surface([bot[i],bot[j],top[j],top[i]],Array.isArray(k)?k[i]:k,ink);
    }
   };
   const deck=(pts,k)=>{if(eye>pts[0][2])surface(pts,k,ink,true)};
   const side=Math.sign(localY),end=Math.sign(localX);
   const wheel=(a,r,y,hub=false)=>{
    const pts=Array.from({length:20},(_,i)=>[a+(hub?r*.44:r)*Math.cos(i*Math.PI/10),y,r+(hub?r*.44:r)*Math.sin(i*Math.PI/10)]);
    surface(pts,hub?'#778482':'#292f32',null,true);
   };
   const lensRect=(a,left,right,bottom,top,k)=>{
    const v=end*a;surface([[v,left,bottom],[v,right,bottom],[v,right,top],[v,left,top]],k,null,true);
   };
   if(bus){
    const h=model[2],base=civilRing(-L,L,W,10,5),top=civilRing(-L+2,L-4,W-1,h,5),crown=civilRing(-L+5,L-7,W-4,h+3,4);
    const darkBus=civilTint(color,-.38),hi=civilTint(color,.35),roof=civilTint(color,.76);
    const chassis0=civilRing(-L+5,L-5,W-2,6,2),chassis1=civilRing(-L+5,L-5,W-2,16,2);
    band(chassis0,chassis1,ink);band(base,top,color);band(top,crown,hi);deck(crown,roof);
    if(side){
     for(const a of [27-L,L-31]){wheel(a,9,side*(W-1));wheel(a,9,side*(W-.8),true)}
     for(let a=-L+14;a<L-24;a+=24){
      const b=Math.min(a+19,L-13),v=side*W,l=h*.49,r=h-10;
      surface([[a,v,l],[b,v,l],[b,v,r],[a,v,r]],'#4d7880',ink,true);
     }
    }
    if(end){
     const u=end*L,glass=W-6;
     surface([[u,-glass,22],[u,glass,22],[u-4*end,glass-1,h-3],[u-4*end,1-glass,h-3]],'#396367',ink,true);
     const k=end>0?(lowBeam?'#fffff2':'#fff8cc'):(brake?'#ff7652':lowBeam?'#ff563f':'#f95a39');
     for(const d of [-1,1])lensRect(L,d*(glass-6),d*(glass-1),13,17,k);
    }
   }else{
    const [l,b,h,z,rear,front,a,d,lo,hi,r]=model;
    const sill=civilRing(-L+2,L-2,W-1,5,4),lower=civilRing(-L,L,W,h-4,4),belt=civilRing(-L+1,L-1,W-1,h,5);
    band(sill,lower,[rim,dark,dark,rim,color,rim,dark,dark]);band(lower,belt,[lit,color,rim,color,lit,color,rim,color]);deck(belt,lit);
    const cabin=civilRing(a,d,W-2,h+.2,2),roof=civilRing(lo,hi,W-5,z-1,2);
    band(cabin,roof,['#366364',rim,'#466f75',rim,'#31585d',rim,'#40686b',rim]);deck(roof,lit);
    if(side)for(const axle of [rear,front]){wheel(axle,r,side*(W-.9));wheel(axle,r,side*(W-.8),true)}
    if(end){
     for(const d of [-1,1]){
      lensRect(L,d*8,d*(W-3),h-8,h-2,end>0?'#ffefab':brake?'#ff432b':lowBeam?'#ff4e39':'#b94033');
      if(W-6>9)lensRect(L,d*9,d*(W-6),h-6,h-3,end>0?'#ffffeb':brake?'#ffbb5b':lowBeam?'#ff987c':'#fd8451');
     }
    }
   }
  }
  // Preserve the original three 132×46-unit sections, 138-unit
  // spacing, native 61-unit body height and the current open fraction
  // of the original bilateral centre doors, as a visual projection only.
  function drawCivilTram(v){
   const {x:u,y:q,dir,color,doors,edge,body}=v;
   const [length,breadth,high]=civilianTransitSize['有轨电车'],L=length/2,W=breadth/2,
    H=high+3,cx=dir*(x-u),cy=dir*(y-q),side=Math.sign(cy);
   const ink='#263e3c',ivory='#fff4d1',hi=civilTint(color,.35),roof='#e4ddd0';
   const point=([a,b,z])=>[u+dir*a,q+dir*b,z];
   const sideMax=(w/2+2)/lens,topMax=(horizon+2)/lens,bottomMax=(h-horizon+2)/lens;
   const outside=(left,right,halfWidth,height)=>{
    const box=[];
    for(const a of [left,right])for(const b of [q-halfWidth,q+halfWidth])for(const z of [0,height])box.push(view(a,b,z));
    return box.every(p=>p[2]<near)||box.every(p=>p[2]>1100)||
     box.every(p=>p[0]>sideMax*p[2])||box.every(p=>p[0]<-sideMax*p[2])||
     box.every(p=>p[1]>topMax*p[2])||box.every(p=>p[1]<-bottomMax*p[2])
   };
   if(outside(body.x-body.halfLength,body.x+body.halfLength,W,86))return;
   const visible=pts=>{
    const [a,b,c]=pts,ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
    return (uy*vz-uz*vy)*(cx-a[0])+(uz*vx-ux*vz)*(cy-a[1])+(ux*vy-uy*vx)*(eye-a[2])>0
   };
   const surface=(pts,k,line=null,always=false)=>{
    if(!always&&!visible(pts))return;
    const clipped=clipCivilTramFace(pts.map(point),edge);
    if(clipped.length>=3)face(clipped,k,line)
   };
   const shift=(pts,a)=>pts.map(([x,y,z])=>[x+a,y,z]);
   const band=(bot,top,k,line=ink)=>{
    for(let i=0;i<bot.length;i++){const j=(i+1)%bot.length;surface([bot[i],bot[j],top[j],top[i]],k,line)}
   };
   const deck=(pts,k)=>{if(eye>pts[0][2])surface(pts,k,ink,true)};
   const sectionHidden=(a,l,w,z)=>{
    let left=u+dir*a-l,right=u+dir*a+l;
    if(edge){left=Math.max(left,edge.left);right=Math.min(right,edge.right)}
    if(left>=right||outside(left,right,w,z))return true;
    if(x>left&&x<right&&Math.abs(y-q)<w&&eye<z)return true;
    return civilBodyHidden((left+right)/2,q,[[left,q-w],[left,q+w],[right,q-w],[right,q+w]],z)
   };
   for(const a of [-tramSpacing,0,tramSpacing]){
    if(sectionHidden(a,L,W,H))continue;
    const base=shift(civilRing(-L,L,W,10,5),a),top=shift(civilRing(-L+2,L-4,W-1,high,5),a),
     crown=shift(civilRing(-L+5,L-7,W-4,H,4),a);
    const chassis0=shift(civilRing(-L+5,L-5,W-2,6,2),a),chassis1=shift(civilRing(-L+5,L-5,W-2,16,2),a);
    band(chassis0,chassis1,ink);band(base,top,ivory);deck(top,roof);band(top,crown,hi);deck(crown,roof);
    if(side){
     for(const axle of [16-L,32-L,L-32,L-16])for(const hub of [false,true]){
      const rad=hub?7*.44:7,b=side*(hub?W-.8:W-1);
      surface(Array.from({length:20},(_,i)=>[a+axle+rad*Math.cos(i*Math.PI/10),b,7+rad*Math.sin(i*Math.PI/10)]),hub?'#778482':'#292f32',null,true)
     }
     const panel=(l,r,z0,z1,k,edgeColor=ink,b=side*(W-.4))=>surface([[a+l,b,z0],[a+r,b,z0],[a+r,b,z1],[a+l,b,z1]],k,edgeColor,true);
     panel(-L+4,L-5,13,19,color,null,side*W);
     const slot=(length-21)/5;
     for(let i=0;i<5;i++){
      const l=(i-2.5)*slot,r=l+slot-2;
      if(i===2){
       const mid=(l+r)/2,open=doors*(r-l)*.43;
       panel(l,r,8,high-6,ink);panel(l+1,r-1,9,12,'#efbd68',null);
       if(doors)panel(l+2,r-2,12,high-8,'#1b322c',null);
       for(const d of [-1,1]){
        const z=(d<0?l:mid)+d*open,e=z+(r-l)/2;
        panel(z,e,9,high-6,color);panel(z+1.4,e-1.4,high-27,high-9,'#8dc4c1')
       }
      }else{panel(l,r,high-27,high-3,'#294648');panel(l+1.5,r-1.5,high-25,high-5,'#86b9b4',null)}
     }
    }
    const end=Math.sign(cx-a);
    if(end&&a===end*tramSpacing){
     const p=a+end*L,g=15,k=end>0?'#fff3be':'#c23b31';
     surface([[p,-g,22],[p,g,22],[p-4*end,g-1,high-3],[p-4*end,1-g,high-3]],'#396367',ink,true);
     for(const d of [-1,1])surface([[p,d*9,13],[p,d*14,13],[p,d*14,17],[p,d*9,17]],k,null,true);
    }
   }
   for(const a of [-tramSpacing/2,tramSpacing/2]){
    if(sectionHidden(a,9,W-2,62))continue;
    const lo=shift(civilRing(-9,9,W-2,1,1),a),hi=shift(civilRing(-9,9,W-2,62,1),a);
    band(lo,hi,'#46504c');deck(hi,'#46504c');
    if(side)for(let d=-6;d<=6;d+=3){
     const b=side*(W-2);
     surface([[a+d,b,2],[a+d+1.5,b,2],[a+d+1.5,b,60],[a+d,b,60]],'#75817b',null,true)
    }
   }
   if(!sectionHidden(0,34,2,86)){
    const strip=(a,b)=>{
     const dx=b[0]-a[0],dy=b[1]-a[1],m=Math.hypot(dx,dy),e=1.25,
      t=[-dy*e/m,dx*e/m];
     surface([[a[0]+t[0],0,a[1]+t[1]],[b[0]+t[0],0,b[1]+t[1]],[b[0]-t[0],0,b[1]-t[1]],[a[0]-t[0],0,a[1]-t[1]]],ink,null,true)
    };
    strip([-19,60],[-3,72]);strip([-3,72],[-19,84]);
    surface([[-34,0,82.5],[-4,0,82.5],[-4,0,85.5],[-34,0,85.5]],ink,null,true)
   }
  }
  // The existing 168×54 public coastal vessel uses its original hull,
  // decks and cabin rings. No boarding surface or owner action is made
  // by the camera, and the two original terminal gates remain unchanged.
  function drawCivilFerry(v){
   const {x:u,y:q,c:cs,s:sn,L,W,height,color}=v,H=77,
    lx=(x-u)*cs+(y-q)*sn,ly=-(x-u)*sn+(y-q)*cs;
   if(Math.abs(lx)<L&&Math.abs(ly)<W&&eye<56)return;
   const ink='#263e3c',ivory='#fff4d1',roof=civilTint(color,.76),side=Math.sign(ly);
   const point=([a,b,z])=>[u+cs*a-sn*b,q+sn*a+cs*b,z],box=[];
   for(const a of [-L,L])for(const b of [-W,W])for(const z of [0,H])box.push(view(...point([a,b,z])));
   const sideMax=(w/2+2)/lens,topMax=(horizon+2)/lens,bottomMax=(h-horizon+2)/lens;
   if(box.every(p=>p[2]<near)||box.every(p=>p[2]>1100)||
      box.every(p=>p[0]>sideMax*p[2])||box.every(p=>p[0]<-sideMax*p[2])||
      box.every(p=>p[1]>topMax*p[2])||box.every(p=>p[1]<-bottomMax*p[2]))return;
   const bodyCorners=[[-L,-W],[L,-W],[L,W],[-L,W]].map(([a,b])=>point([a,b,0]));
   if(civilBodyHidden(u,q,bodyCorners,H))return;
   const visible=pts=>{
    const [a,b,c]=pts,ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
    return (uy*vz-uz*vy)*(lx-a[0])+(uz*vx-ux*vz)*(ly-a[1])+(ux*vy-uy*vx)*(eye-a[2])>0
   };
   const surface=(pts,k,line=null,always=false,wallDepth)=>{
    if(always||visible(pts))return face(pts.map(point),k,line,false,wallDepth)
   };
   const band=(bot,top,k)=>{
    let nearWall;
    for(let i=0;i<bot.length;i++){
     const j=(i+1)%bot.length,depth=surface([bot[i],bot[j],top[j],top[i]],k,ink);
     if((side>0&&i===4)||(side<0&&i===0))nearWall=depth;
    }
    return nearWall
   };
   const deck=(pts,k)=>{if(eye>pts[0][2])surface(pts,k,ink,true)};
   const cabin=(lo,hi,w,z,h,k,light)=>{
    const bottom=civilRing(lo,hi,w,z,2),top=civilRing(lo,hi,w,z+h,2);
    const wall=band(bottom,top,k);deck(top,light);return wall
   };
   const keel=civilRing(-L+7,L-13,W-7,0,13),main=civilRing(-L,L,W,14,18),railTop=civilRing(-L,L,W,18,18);
   band(keel,main,'#a75138');deck(main,'#ebb778');band(main,railTop,ivory);deck(railTop,'#eecb8d');
   const lowerWall=cabin(-56,56,18,18,23,ivory,roof),upperWall=cabin(-34,38,14,41,15,color,ivory);
   if(side){
    // Preserve all original windows on their actual opaque cabin face;
    // depth averaging must not bury half the panes on an oblique view.
    const panel=(a,b,v,z,t,k,line=ink,wallDepth)=>surface([[a,v,z],[b,v,z],[b,v,t],[a,v,t]],k,line,true,wallDepth);
    panel(-29,32,side*14,45,53,'#85c6bf',ink,upperWall);
    for(let n=-26;n<32;n+=14)panel(n-1,n+1,side*14,45,53,ivory,null,upperWall);
    for(let i=0;i<6;i++){
     const a=(i-3)*17,b=a+15;
     panel(a,b,side*18,height-14,height-3,'#294648',ink,lowerWall);
     panel(a+1.5,b-1.5,side*18,height-12,height-5,'#86b9b4',null,lowerWall)
    }
   }
   // Original public mast and flag silhouette from the same old
   // ferry art, entirely within the already painted hull footprint.
   surface([[-34,0,56],[-32,0,56],[-32,0,77],[-34,0,77]],ink,null,true);
   surface([[-32,0,77],[-57,0,70],[-32,0,64]],'#ed7744',null,true);
  }
  drawCivilRailBridge(bridgeArt);
  for(const ferry of ferryArt)drawCivilFerry(ferry);
  for(const tram of tramArt)drawCivilTram(tram);
  for(const v of civilRoadArt)drawCivilRoadVehicle(v);
  let localStreetDrawn=0;
  for(const entity of people){
   const q=view(entity.x,entity.y,0);
   if(q[2]<10||q[2]>470)continue;
   const wideEdge=Math.abs(q[0])>q[2];
   // Only existing anonymous street artwork uses the wide camera framing.
   // Other actors retain their original gate and all people retain occlusion.
   if(wideEdge&&(room!=='street'||!localStreetVisual(entity)))continue;
   const base=project(q),scale=lens/q[2];
   if((wideEdge&&!visiblePerspectiveModel(base,scale/rise,w,h))||!canSee(entity.x,entity.y))continue;
   queue.push({depth:q[2]-.1,draw(){
    ctx.save();ctx.translate(...base);ctx.scale(scale/rise,scale/rise);
    // Two people can pass closer than a metre at busy doors.
    ctx.globalAlpha=Math.min(1,Math.max(0,(q[2]-10)/(1.25*metre)));
    const local=room==='street'&&localStreetVisual(entity),{dir,style}=local?perspectiveModelStyle(entity,heading):{dir:entity.dir,style:entity};
    figure(ctx,0,0,entity.color||'#975477',entity.step||0,entity.hat,dir,style);
    if(local&&q[2]>10&&visiblePerspectiveModel(base,scale/rise,w,h)){
      // Keep the existing local nonformal artwork labelled in this
      // camera as in overhead. Its body is still the original drawing.
      ctx.save();ctx.scale(rise/scale,rise/scale);paintPerspectiveModelLabel(ctx,[0,0],scale/rise,'街区模型',false);ctx.restore();localStreetDrawn++;
    }
    if(entity.policeVisual||entity.weapon||entity.dropWeapon){
     drawPoliceHeldWeapon(ctx,stand,{x:0,y:0},entity.policeVisual||{
      weapon:entity.weapon,dropWeapon:entity.dropWeapon,downed:!!entity.downed,
      facing:entity.dir||1,aimAngle:entity.aimAngle,firing:!!entity.firing,id:entity.id
     },entity.shot||null);
    }
    ctx.restore()
   }});
  }
  const sealedStreetDrawn=queuePerspectiveStreetModels(streetScope,{view,project,canSee,figure,ctx,queue,w,h,lens,rise,heading,people,x,y});
  for(const prop of props){
   const q=view(prop.x,prop.y,4);
   if(q[2]<9||q[2]>470||Math.abs(q[0])>q[2]*sideLimit||!canSee(prop.x,prop.y))continue;
   const p=project(q),scale=lens/q[2];
   queue.push({depth:q[2],draw:()=>{
    ctx.save();ctx.translate(...p);ctx.scale(scale,scale);prop.draw(ctx);ctx.restore()
   }});
  }
  queue.sort((a,b)=>b.depth-a.depth);
  for(const q of queue)q.draw();
  if(hit&&hit.age<330){
   ctx.fillStyle='rgba(250,235,185,'+(.1*(1-hit.age/330))+')';ctx.fillRect(0,0,w,h);
  }
  if(item)heldModel(ctx,item,shot,walking,steps,w,h);
  ctx.lineWidth=3;ctx.strokeStyle='#302d2ab0';
  const aim=(color,thickness)=>{
   const u=w*.5,v=horizon;
   ctx.strokeStyle=color;ctx.lineWidth=thickness;ctx.beginPath();
   ctx.moveTo(u-12,v);ctx.lineTo(u-5,v);ctx.moveTo(u+5,v);ctx.lineTo(u+12,v);
   ctx.moveTo(u,v-12);ctx.lineTo(u,v-5);ctx.moveTo(u,v+5);ctx.lineTo(u,v+12);
   ctx.stroke();
  };
  if(aiming){aim('#3c3b3bc9',3.6);aim('#fff2d1',1.5)}
  if(shot?.impact&&shot.age>80&&shot.age<610){
   ctx.save();ctx.translate(w*.5,horizon);drawImpact(ctx,shot.impact.kind,shot.age-80);ctx.restore();
  }
  canvas.dataset.gun=item?.model||'';
  canvas.dataset.reticle=String(!!aiming);
  canvas.dataset.flash=String(!!shot&&shot.age<225);
  canvas.dataset.paint=String(++painted);
  const paintMs=performance.now()-started;
  lastHeading=heading;
  lightFrames=ordinaryStreet&&paintMs<=2.5?Math.min(6,lightFrames+1):0;
  canvas.dataset.paintMs=paintMs.toFixed(2);
  lastStreetModelSignature=streetScope.signature;
  const sealedStreetCount=sealedStreetDrawn();
  canvas.dataset.sealedStreetModelCount=String(sealedStreetCount);
  canvas.dataset.streetArtworkModelCount=String(localStreetDrawn);
  return {sealedStreetCount,streetArtworkModelCount:localStreetDrawn};
 }
 return {frame:frameView,civilRoadStyle,turn,heading:()=>heading,dispose(){
  if(drag!==null)finishDrag(drag,true);
  canvas.onpointerdown=canvas.onpointermove=canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=null;
 }};
}

function heldModel(ctx,item,shot,walking,steps,w,h){
 if(isCatalogWeapon(item)){
  const age=shot?.age??1000;
  const size=Math.min(w,h)*.42;
  const sway=Math.sin(steps)*walking*.02;
  ctx.save();
  ctx.translate(w*.64+size*sway,h*.80);
  ctx.scale(size/70,size/70);
  drawCatalogWeapon(ctx,item,{age});
  ctx.restore();
  if(shot&&age>=0&&age<225){
   ctx.save();ctx.translate(w*.78,h*.74);drawMuzzleFlash(ctx,Math.min(w,h)*.08);ctx.restore();
  }
  return;
 }
 const volume=sidearmVolume(item);
 const age=shot?.age??1000;
 const kick=Math.max(0,1-age/195);
 const size=Math.min(w,h)*.34;
 const sway=Math.sin(steps)*walking*.027;
 const centre=[w*.66+size*sway,h*.84+size*walking*.022*Math.cos(steps*2)+size*kick*.06];
 const camera=([front,up,side])=>[side*.96-front*.56,up-front*.25,33+front*.64-kick*3];
 const plan=([x,y,z])=>[centre[0]+size*x/z,centre[1]+size*y/z];
 const pieces=volume.faces.map(face=>{
  const pose=face.points.map(camera);
  return {depth:pose.reduce((sum,p)=>sum+p[2],0)/pose.length,color:face.color,points:pose.map(plan)};
 });
 ctx.save();ctx.translate(...centre);ctx.scale(size/120,size/120);
 polygon(ctx,[[15,16],[88,34],[102,109],[34,103],[2,43]],'#38615e','#2c4544');
 polygon(ctx,[[-9,-6],[11,-8],[24,8],[21,27],[5,38],[-12,23]],'#d9986b','#705344');
 polygon(ctx,[[-9,-6],[11,-8],[16,2],[1,11],[-11,8]],'#f0bd8c');
 ctx.restore();
 ctx.lineWidth=1.05;
 pieces.sort((a,b)=>b.depth-a.depth);
 for(const face of pieces)polygon(ctx,face.points,face.color,'#302835bf');
 if(shot&&age>=0&&(age<225||shot.displayResidue&&age<displayResidueMs)){
  const p=plan(camera(volume.nose)),reduced=displayFxReducedMotion();
  ctx.save();ctx.translate(...p);ctx.rotate(-.78);
  if(shot.displayResidue)drawDisplayResidue(ctx,shot,{scale:size/95,reduced});
  if(age<225){
   ctx.globalAlpha=(1-age/230)*(reduced?.24:1);
   drawMuzzleFlash(ctx,size*(reduced?.10:.17));
  }
  ctx.restore();
 }
}
