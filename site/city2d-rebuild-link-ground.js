// Native stop signs and surveyed curbs can be on the narrow original
// pavement, outside the frontage used by measured housing. Connect only
// the requested feet to real footway nodes. Retain the published street
// graph, asymmetric crossings, collision tests and passage owner.
import {blockKey,streetRow} from './city2d-grid.js';
import {streetX,streetY,lane,walkLine} from './city2d-rebuild-block.js';
import {routeMetres} from './city2d-map-contract.js';
import {shortestPath} from './city2d-rebuild-streets.js';
import {isLinkPoint,samePoint} from './city2d-rebuild-link-motion.js';

const signs=[-1,1];
const clean=points=>points.filter((p,i)=>!i||!samePoint(p,points[i-1]));
function legal(g,path){
  return path.length&&g.clear(path[0])&&path.every((p,i)=>!i||g.clear(path[i-1],p));
}

function apron(ground,p,goal){
  const {clear,anchors,footCorner,lookup}=ground;
  const i=Math.floor(p[0]/840),j=streetRow(p[1]),info=lookup(i,j);
  const out=new Map();
  function connect(node,points,id){
    const path=clean(goal?points.slice().reverse():points);
    if(!legal(ground,path))return;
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
