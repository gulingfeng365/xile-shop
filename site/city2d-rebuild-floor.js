// A visit owns only one floor and one authorization snapshot. The host owns
// the door, access checks, input loop and save. Coordinates stay in game units.
import {metre} from './city2d-grid.js';
import {contains} from './city2d-rebuild-block.js';
import {clip,floorClear} from './city2d-rebuild-physics.js';
import {measureFloor} from './city2d-rebuild-area.js';
import {housingFloor} from './city2d-rebuild-housing.js';
import {serviceFloor} from './city2d-rebuild-services.js';
import {drawRebuildInterior,interiorLayout,interiorScope} from './city2d-rebuild-interior.js';

const radius=8,reach=1.5*metre;
const distance=([x,y],[u,v])=>Math.hypot(u-x,v-y);
const finite=Number.isFinite;
function freeze(o) {
  if(o&&typeof o==='object') {
    for(const child of Object.values(o))freeze(child);
    Object.freeze(o);
  }
  return o;
}

// The owner may grant a single flat in a building. Replace every other
// private enclosure and its door with solids before exposing the floor or
// finding paths. No private rooms, partitions or fixtures survive in it.
function floor(spec,level,visibleUnits) {
  const raw=spec.kind==='housing'?housingFloor(spec,level):serviceFloor(spec,level);
  const layout=interiorLayout({spec,plan:raw,level,visibleUnits});
  let plan=raw;
  if(layout.concealed.length) {
    const locked=layout.concealed.map(rect=>{
      const u=raw.units.find(u=>u.rect===rect);
      const door=layout.doors.find(d=>d.hidden&&d.y===u.entry[1]&&Math.abs(d.x-u.entry[0])<=metre);
      if(!door)throw Error('missing private threshold');
      return {rect,door};
    });
    const inside=([x,y,w,h])=>locked.some(q=>contains(q.rect,x,y)&&contains(q.rect,x+w,y+h));
    plan={...raw,rooms:layout.rooms,fixtures:layout.fixtures,locked,
      units:raw.units.filter(u=>!layout.concealed.includes(u.rect)),
      walls:[...raw.walls.filter(w=>!inside(w)),...locked.flatMap(q=>[q.rect,q.door.rect])]};
    Object.assign(plan,measureFloor(spec,plan));
  }
  const stops=[];
  if(level===1)stops.push({kind:'exit',label:'离开建筑',point:plan.entry});
  function landing(point,key,lift=false) {
    if(point&&floorClear(spec,plan,point))
      stops.push({kind:'stairs',label:lift?'电梯':'楼梯',point,key,lift,levels:spec.levels});
  }
  landing(plan.core,'main');
  landing(plan.auxCore,'aux');
  for(const [i,f] of plan.fixtures.filter(f=>f.kind==='stairs'||f.kind==='lift').entries()) {
    const [x,y,w,h]=f.rect;
    landing([x+w/2,y+h+16],'shaft-'+i,f.kind==='lift');
  }
  for(const d of layout.doors) {
    if(d.main||!d.vertical||!d.face)continue;
    const point=[d.x+(d.face==='E'?1:-1)*(d.rect[2]/2+12),d.y];
    stops.push(d.hidden?{kind:'unit',label:'住户门 · 需授权',locked:true,point}:
      {kind:'unit',label:d.label+' 室',unit:d.label,locked:false,point});
  }
  for(const room of plan.rooms)if(room.door)
    stops.push({kind:'room',label:room.label,room:room.id,point:room.door});
  return {plan:freeze(plan),stops:freeze(stops),level,solids:[...plan.walls,...plan.fixtures.map(f=>f.rect)]};
}

// Build the navigation cells lazily. Every edge is an actual wall/furniture
// edge plus avatar clearance. Even a narrow opening between two fixtures
// therefore has cells, and a four-neighbour step never cuts a blocked corner.
function mesh(spec,solids) {
  const right=spec.frontage-radius,bottom=spec.depth-radius;
  const rects=solids.map(([x,y,w,h])=>[Math.max(radius,x-radius),Math.max(radius,y-radius),
    Math.min(right,x+w+radius),Math.min(bottom,y+h+radius)]);
  const axis=(i,end)=>[...new Set([radius,end,...rects.flatMap(r=>[r[i],r[i+2]])])].sort((a,b)=>a-b);
  const xs=axis(0,right),ys=axis(1,bottom),cols=xs.length-1,size=cols*(ys.length-1);
  const blocked=new Uint8Array(size);
  for(const [l,t,r,b] of rects) {
    const a=xs.indexOf(l),z=xs.indexOf(r),j=ys.indexOf(b);
    for(let i=ys.indexOf(t);i<j;i++)blocked.fill(1,i*cols+a,i*cols+z);
  }
  const mid=(arr,i)=>(arr[i]+arr[i+1])/2;
  const cell=(axis,n)=>n===axis.at(-1)?axis.length-2:axis.findIndex(v=>v>n)-1;
  const index=([x,y])=>cell(xs,x)+cols*cell(ys,y);
  const center=k=>[mid(xs,k%cols),mid(ys,Math.floor(k/cols))];
  // Reuse one flood for repeated destination probes from the same cell.
  const queue=new Int32Array(size),parent=new Int32Array(size);
  let source=-1;
  function flood(start) {
    parent.fill(-1);
    queue[0]=source=parent[start]=start;
    let end=1;
    function add(k) {
      if(!blocked[k]&&parent[k]===-1){parent[k]=queue[i];queue[end++]=k}
    }
    let i;
    for(i=0;i<end;i++) {
      const k=queue[i],col=k%cols;
      if(col>0)add(k-1);
      if(col<cols-1)add(k+1);
      if(k>=cols)add(k-cols);
      if(k+cols<size)add(k+cols);
    }
  }
  return (from,to)=>{
    const start=index(from),end=index(to);
    if(blocked[start]||blocked[end])return null;
    if(source!==start)flood(start);
    if(parent[end]===-1)return null;
    const path=[to];
    let delta=0;
    for(let k=end;k!==start;k=parent[k]) {
      if(k-parent[k]!==delta)path.push(center(k));
      delta=k-parent[k];
    }
    path.push(center(start),from);
    return path.reverse();
  };
}

function planRoute(spec,state,from,to) {
  const clear=(a,b)=>floorClear(spec,state.plan,a,b,radius);
  if(!clear(to,to))return null;
  if(clear(from,to))return [from.slice(),to];
  state.cells??=mesh(spec,state.solids);
  const raw=state.cells(from,to);
  if(!raw)return null;
  // Skip all intermediate turns that have a clear continuous sight line.
  // Validate each chosen segment against the same collision as manual motion.
  const route=[from.slice()];
  for(let i=0;i<raw.length-1;) {
    let j=raw.length-1;
    while(j>i&&!clear(raw[i],raw[j]))j--;
    if(j===i)return null;
    route.push(raw[j]);
    i=j;
  }
  return route;
}

// Static geometry/publisher verification: this does not create a visit, actor,
// runtime state or permission. It calls the same native path/collision owner.
export function measureServiceRoomAccess(spec,level){
  if(spec?.kind!=='service')throw Error('service geometry only');
  const plan=serviceFloor(spec,level),from=level===1?plan.entry:plan.core;
  if(!from||!floorClear(spec,plan,from))throw Error('invalid service landing');
  const state={plan,solids:[...plan.walls,...plan.fixtures.map(f=>f.rect)]};
  return Object.freeze(plan.rooms.map(room=>Object.freeze({id:room.id,
    reachable:!!planRoute(spec,state,from,room.door)})));
}

// Stop just before first contact. The planner, the pedestrian and the camera
// all use an eight-unit square margin and regard wall tangency as blocked.
function sweep(spec,state,from,to) {
  const delta=[to[0]-from[0],to[1]-from[1]];
  let t=1;
  for(let i=0;i<2;i++)if(delta[i]) {
    const side=delta[i]<0?radius:(i?spec.depth:spec.frontage)-radius;
    t=Math.min(t,(side-from[i])/delta[i]);
  }
  let touched=false;
  for(const rect of state.solids) {
    const hit=clip(rect,from,to,radius);
    if(hit&&hit[0]<=t){t=hit[0];touched=true}
  }
  if(!touched&&t===1)return to;
  if(touched)t=Math.max(0,t-1e-5/Math.max(1e-5,Math.hypot(...delta)));
  return from.map((n,i)=>n+t*delta[i]);
}

function slide(spec,state,from,dx,dy) {
  if(!finite(dx)||!finite(dy)||(!dx&&!dy))return from;
  const scale=Math.min(1,Math.max(spec.frontage,spec.depth)/Math.max(Math.abs(dx),Math.abs(dy)));
  const to=[from[0]+dx*scale,from[1]+dy*scale];
  const hit=sweep(spec,state,from,to);
  if(hit===to)return to;
  const clear=p=>floorClear(spec,state.plan,from,p,radius);
  let best=clear(hit)?hit:from;
  for(const target of [[to[0],hit[1]],[hit[0],to[1]]]) {
    const end=sweep(spec,state,hit,target);
    if(distance(from,end)>distance(from,best)&&clear(end))best=end;
  }
  return best;
}

function player(c,{x,y}) {
  function oval(color,dx,dy,a,b) {
    c.fillStyle=color;c.beginPath();c.ellipse(x+dx,y+dy,a,b,0,0,Math.PI*2);c.fill();
  }
  oval('#31493e62',0,1,10,5);
  oval('#fff5c9',0,0,9,5);
  oval('#2b5e5a',0,0,7,3);
  for(const u of [-3,3])oval('#263d42',u,-2,2.4,3);
  oval('#163b3a',0,-8,7,7);oval('#338e7b',0,-9,6,5);
  oval('#ffcf94',0,-16,5,6);
  oval('#402e21',0,-19,5.5,4);
  for(const u of [-2,2])oval('#372e26',u,-15,.7,.9);
}

function drawVisit(c,pose,{width,height,scale=1,avatar=player}) {
  if(![width,height,scale].every(n=>finite(n)&&n>0))throw Error('invalid floor viewport');
  const origin=(focus,size,span)=>size+32<span?(size-span)/2:Math.min(size+16-span,Math.max(-16,focus-span/2));
  const x=origin(pose.x,pose.spec.frontage,width/scale),y=origin(pose.y,pose.spec.depth,height/scale);
  c.save();
  try {
    c.beginPath();c.rect(0,0,width,height);c.clip();
    c.fillStyle='#263f3a';c.fillRect(0,0,width,height);
    c.scale(scale,scale);c.translate(-x,-y);
    c.fillStyle='#1a302d';c.fillRect(-3,1,pose.spec.frontage+6,pose.spec.depth+6);
    drawRebuildInterior(c,pose);
    if(avatar)avatar(c,pose);
  } finally {c.restore()}
  return {x,y,scale};
}

export function createFloorVisit({lot,level=1,visibleUnits=[],point}={}) {
  if(!lot?.spec||!['housing','service'].includes(lot.spec.kind))return null;
  const spec=freeze({...lot.spec,...(lot.spec.slotMasks?{slotMasks:lot.spec.slotMasks.slice()}:{}),
    ...(lot.spec.capacity?{capacity:{...lot.spec.capacity}}:{})});
  const valid=n=>Number.isInteger(n)&&n>=1&&n<=spec.levels;
  if(!valid(level))return null;
  const scope=interiorScope({spec,visibleUnits});
  const allowed=Object.freeze(scope?[...new Set(scope.split(','))]:[]);
  if(spec.type==='detached'&&!allowed.includes(spec.unnumbered?'home':'101'))return null;
  let state=floor(spec,level,allowed);
  let pos=point===undefined?(level===1?state.plan.entry:state.plan.core):point;
  if(!floorClear(spec,state.plan,pos))return null;
  pos=pos.slice();
  function pose() {
    return {x:pos[0],y:pos[1],level:state.level,plan:state.plan,spec,visibleUnits:allowed};
  }
  function near() {
    let choice=null,closest=reach;
    for(const stop of state.stops) {
      const d=distance(pos,stop.point);
      if(d<=closest&&floorClear(spec,state.plan,pos,stop.point)){choice=stop;closest=d}
    }
    if(choice)return choice;
    const room=state.plan.rooms.find(r=>contains(r.rect,...pos));
    if(!room)return null;
    if(Object.hasOwn(room,'unit')) {
      const unit=room.unit??'home';
      return {kind:'unit',label:unit==='home'?'家':unit+' 室',unit,locked:false,point:room.point};
    }
    return room.label?{kind:'room',label:room.label,room:room.id,point:room.point}:null;
  }
  function change(n) {
    if(!valid(n)||state.level===n)return false;
    const stop=near();
    if(stop?.kind!=='stairs')return false;
    const next=floor(spec,n,allowed);
    const landing=next.stops.find(q=>q.kind==='stairs'&&q.key===stop.key);
    if(!landing||!floorClear(spec,next.plan,landing.point))return false;
    pos=landing.point.slice();
    state=next;
    return true;
  }
  function move(dx,dy) {
    const end=slide(spec,state,pos,dx,dy);
    if(!distance(end,pos))return false;
    pos=end;
    return true;
  }
  async function first(canvas,options={}) {
    const root=canvas?.ownerDocument?.fullscreenElement;
    if(!root||(root!==canvas&&!root.contains?.(canvas)))throw Error('confirmed fullscreen required');
    const {createRebuildInterior3D}=await import('./city2d-rebuild-interior3d.js?v=retail-foyer-gait-v1');
    const view=createRebuildInterior3D(canvas,{pointer:false,...options});
    return Object.freeze({...view,frame:(retailModels=[])=>view.frame({...pose(),retailVenue:lot.id,retailModels})});
  }
  return Object.freeze({pose,near,move,change,first,planTo:(x,y)=>planRoute(spec,state,pos,[x,y]),
    draw:(c,options)=>drawVisit(c,pose(),options)});
}
