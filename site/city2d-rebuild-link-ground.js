// Native stop signs and surveyed curbs can be on the narrow original
// pavement, outside the frontage used by measured housing. Connect only
// the requested feet to real footway nodes. Retain the published street
// graph, asymmetric crossings, collision tests and passage owner.
import {districtAtKm} from './city2d-district-infill-geography.js';
import {blockKey,streetRow,pixelsPerKm} from './city2d-grid.js';
import {pedestrianRoadPlace} from './city2d-streets.js';
import {streetX,streetY,lane,walkLine} from './city2d-rebuild-block.js';
import {routeMetres} from './city2d-map-contract.js';
import {shortestPath} from './city2d-rebuild-streets.js';
import {isLinkPoint,samePoint} from './city2d-rebuild-link-motion.js';

const signs=[-1,1];
const clean=points=>points.filter((p,i)=>!i||!samePoint(p,points[i-1]));
function legal(g,path){
  return path.length&&g.clear(path[0])&&path.every((p,i)=>!i||g.clear(path[i-1],p));
}

// A diagonal between a sign and a corner may leave the painted zebra
// before reaching the opposite pavement. A long sweep need not expose the
// narrow unmarked section that blocks the same path in short actor packets.
// Permit the genuine <=4.2 unit unpainted end of an existing native stripe
// only. A through movement can never use a parallel road as a footway.
function onCrossing(ground,tile,path){
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],dx=b[0]-a[0],dy=b[1]-a[1];
    const distance=Math.hypot(dx,dy),n=Math.max(1,Math.ceil(distance/1.5));
    for(let k=0;k<=n;k++){
      const x=a[0]+dx*k/n,y=a[1]+dy*k/n;
      if(pedestrianRoadPlace(tile,x,y)==='road'&&!ground.clear([x,y]))return false;
    }
  }
  return true;
}

// A native bus court can cut a sign off from every corner in its own
// block. Try the facing corner of the adjoining native pavement only. A
// route may not change district, cross a generated block or cut a traffic
// lane between the two tiles. Inspect each packet against its actual tile.
function nearCorner(ground,path,district){
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],dx=b[0]-a[0],dy=b[1]-a[1];
    const n=Math.max(1,Math.ceil(Math.hypot(dx,dy)/1.5));
    for(let k=0;k<=n;k++){
      const x=a[0]+dx*k/n,y=a[1]+dy*k/n;
      const q=ground.lookup(Math.floor(x/840),streetRow(y));
      if(!q?.tile||q.changed||pedestrianRoadPlace(q.tile,x,y)==='road'||
         !ground.clear([x,y])||districtAtKm([x/pixelsPerKm,y/pixelsPerKm])!==district)return false;
    }
  }
  return true;
}

function apron(ground,p,goal){
  const {clear,anchors,footCorner,lookup}=ground;
  const i=Math.floor(p[0]/840),j=streetRow(p[1]),info=lookup(i,j);
  const out=new Map();
  function connect(node,points,id,district){
    const path=clean(goal?points.slice().reverse():points);
    if(!legal(ground,path))return;
    if(district?!nearCorner(ground,path,district):!info.changed&&info.tile&&!onCrossing(ground,info.tile,path))return;
    const prior=out.get(node.key);
    if(!prior||routeMetres(path)<routeMetres(prior.path))out.set(node.key,{node,path,id});
  }
  for(const a of anchors(p))connect(a.node,a.path,a.id);
  if(!clear(p))return [];
  // A curb between the near traffic stripe and the pavement can join
  // the same side of the road. Never walk laterally across either lane.
  if(info.changed){
    for(const axis of [0,1]){
      const center=axis?streetX(i):streetY(j);
      const normal=p[1-axis]-center;
      if(Math.abs(normal)<lane||Math.abs(normal)>=walkLine)continue;
      const q=p.slice();q[1-axis]=center+Math.sign(normal)*walkLine;
      if(!clear(p,q))continue;
      for(const a of anchors(q))connect(a.node,[p,...a.path],a.id);
    }
  }else if(info.tile){
    for(const x of signs)for(const y of signs){
      const q=footCorner(i,j,x,y);
      if(!q)continue;
      // Same key as the published junction graph. The first neighbour
      // crosses only a surveyed street; the connector stays in this tile.
      const n={i,j,x,y,p:q,key:blockKey(i,j)*4+(x>0?1:0)+(y>0?2:0)};
      for(const path of [[p,q],[p,[q[0],p[1]],q],[p,[p[0],q[1]],q]])
        connect(n,path);
    }
    if(!out.size){
      const district=districtAtKm([p[0]/pixelsPerKm,p[1]/pixelsPerKm]);
      const sx=Math.sign(p[0]-streetX(i)),sy=Math.sign(p[1]-streetY(j));
      if(district&&sx&&sy)for(const [dx,dy] of [[sx,0],[0,sy]]){
        const u=i+dx,v=j+dy,x=dx?-sx:sx,y=dy?-sy:sy;
        const near=lookup(u,v);
        if(!near?.tile||near.changed)continue;
        const q=footCorner(u,v,x,y);
        if(!q)continue;
        const n={i:u,j:v,x,y,p:q,key:blockKey(u,v)*4+(x>0?1:0)+(y>0?2:0)};
        for(const path of [[p,q],[p,[q[0],p[1]],q],[p,[p[0],q[1]],q]]){
          connect(n,path,undefined,district);
          if(out.has(n.key))break;
        }
      }
    }
  }
  return [...out.values()];
}

function joined(ground,parts){
  if(!parts)return null;
  const points=[],streets=[];
  for(const {path,id} of parts){
    if(points.length&&!samePoint(points.at(-1),path[0]))return null;
    for(const p of path)if(!samePoint(points.at(-1),p))points.push([...p]);
    if(id&&streets.at(-1)!==id)streets.push(id);
  }
  return legal(ground,points)?{mode:'walk',streets,points,distanceM:routeMetres(points)}:null;
}
export function linkApproachGround(ground,ends){
  if(!ground||!['walk','anchors','footCorner','lookup','neighbours','clear'].every(k=>typeof ground[k]==='function'))
    return ground;
  const allowed=new Set(ends.filter(isLinkPoint).map(p=>p.join(','))),cache=new Map();
  function connect(p,goal){
    const id=p.join(',');
    if(!allowed.has(id))return ground.anchors(p).map(a=>goal?{...a,path:a.path.slice().reverse()}:a);
    const key=id+'/'+goal;
    if(!cache.has(key))cache.set(key,apron(ground,p,goal));
    return cache.get(key);
  }
  function walk(a,b,options={}){
    if(!isLinkPoint(a)||!isLinkPoint(b))return null;
    const route=ground.walk(a,b,options);
    if(route||!allowed.has(a.join(','))&&!allowed.has(b.join(',')))return route;
    const from=connect(a,false),to=connect(b,true);
    if(!from.length||!to.length)return null;
    return joined(ground,shortestPath(from,to,ground.neighbours,b,options.limit));
  }
  return {walk,clear:ground.clear,passages:ground.passages,pin:ground.pin};
}
