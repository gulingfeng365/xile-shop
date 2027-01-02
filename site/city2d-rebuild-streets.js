// Permanent road sections and the pedestrian graph share the original
// non-uniform junction grid. A merged superblock removes interior roads.
// Neither proximity nor a straight line by itself can create a street.
import {blockKey,streetRow,metre,across,deep} from './city2d-grid.js';
import {streetX,streetY,lane,walkLine,pavement,crossingWidth,contains} from './city2d-rebuild-block.js';
import {clip} from './city2d-rebuild-physics.js';
import {segmentId,streetSegment,routeMetres} from './city2d-map-contract.js';

const hit=(a,b)=>a[0]===b[0]&&a[1]===b[1];
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const inside=(i,j)=>Number.isSafeInteger(i)&&Number.isSafeInteger(j)&&i>=0&&j>=0&&i<across&&j<deep;
const bounded=(v,l,h)=>Math.max(l,Math.min(h,v));
const directions=[[1,0],[0,1],[-1,0],[0,-1]];
const junction=(i,j)=>'junction-'+blockKey(i,j);
export function streetId(i,j,axis) {
  if(!inside(i,j)||![0,1].includes(axis))throw Error('unknown grid edge');
  return segmentId(junction(i,j),junction(i+1-axis,j+axis));
}
const accessKey=(i,j,x,y)=>blockKey(i,j)*4+(x>0?1:0)+(y>0?2:0);
const same=(a,b)=>a&&b&&a.i===b.i&&a.j===b.j;
const corner=(b,i,j)=>!b||(b.i===i||b.i+b.nx===i)&&(b.j===j||b.j+b.ny===j);
const restriction=(edge,mode)=>!edge||edge.rules.includes('closed')||edge.rules.includes('no-'+mode);

function push(list,p){
  if(!list.length||!hit(list.at(-1),p))list.push(p);
}
function result(mode,parts) {
  const points=[],streets=[];
  for(const {path,id} of parts){
    for(const p of path){
      // A door can occupy the middle of an erased junction. Both remaining
      // segments use corner anchors. Trim their collinear backtrack only,
      // without replacing a bend or an actual crossing with a diagonal.
      if(mode==='walk')while(points.length>1){
        const a=points.at(-2),b=points.at(-1);
        if(!((a[0]===b[0]&&b[0]===p[0]&&(b[1]-a[1])*(p[1]-b[1])<0)||
             (a[1]===b[1]&&b[1]===p[1]&&(b[0]-a[0])*(p[0]-b[0])<0)))break;
        points.pop();
      }
      push(points,[...p]);
    }
    if(id&&streets.at(-1)!==id)streets.push(id);
  }
  return {mode,points,streets,distanceM:routeMetres(points)};
}
function heap() {
  const q=[];
  return {
    add(item){
      let n=q.length;
      while(n>0){
        const p=(n-1)>>>1;
        if(q[p].score<=item.score)break;
        q[n]=q[p];n=p;
      }
      q[n]=item;
    },
    pop(){
      const head=q[0],tail=q.pop();
      if(q.length){
        let k=0;
        for(;;){
          let n=k*2+1;
          if(n>=q.length)break;
          if(n+1<q.length&&q[n+1].score<q[n].score)n++;
          if(q[n].score>=tail.score)break;
          q[k]=q[n];k=n;
        }
        q[k]=tail;
      }
      return head;
    }
  };
}

// A* against measured segments. Reconstruct the travelled polyline including
// both end connections. A node limit yields no path, never an air distance.
export function shortestPath(starts,goals,neighbours,target,limit=20000) {
  if(!Number.isSafeInteger(limit)||limit<=0||!point(target))return null;
  const end=new Map(),known=new Map(),queue=heap();
  let best=Infinity,finish=null;
  for(const goal of goals){
    if(!end.has(goal.node.key))end.set(goal.node.key,[]);
    end.get(goal.node.key).push(goal);
  }
  if(!end.size)return null;
  function relax(part,parent){
    const cost=(parent?.cost??0)+routeMetres(part.path)*metre;
    const {node}=part;
    if(cost>=(known.get(node.key)??Infinity))return;
    known.set(node.key,cost);
    queue.add({node,cost,score:cost+distance(node.p,target),part,parent});
  }
  for(const first of starts)relax(first,null);
  let count=0;
  for(let item=queue.pop();item;item=queue.pop()){
    if(item.score>=best)break;
    if(known.get(item.node.key)!==item.cost)continue;
    if(++count>limit)return null;
    for(const part of end.get(item.node.key)??[]){
      const cost=item.cost+routeMetres(part.path)*metre;
      if(cost<best){best=cost;finish={part,parent:item}}
    }
    if(item.cost<best)for(const next of neighbours(item.node))relax(next,item);
  }
  if(!finish)return null;
  const parts=[];
  for(let item=finish;item;item=item.parent)parts.push(item.part);
  return parts.reverse();
}

function arc(a,b,center) {
  const out=[a];
  const angle=Math.atan2(a[1]-center[1],a[0]-center[0]),r=distance(a,center);
  const d=Math.atan2(b[1]-center[1],b[0]-center[0])-angle;
  const delta=Math.atan2(Math.sin(d),Math.cos(d));
  for(let k=1;k<8;k++){
    const t=angle+delta*k/8;
    out.push([center[0]+Math.cos(t)*r,center[1]+Math.sin(t)*r]);
  }
  out.push(b);
  return out;
}

// at(x,y) and around([x,y,w,h]) are synchronous reads of the same pinned
// neighbourhood. external accepts only a verified, physically connected
// outside road. It must not return true for an unloaded neighbouring shard.
export function createStreetNetwork({at,around,external=()=>false,rules=()=>[],
  groundClear=()=>true,edgeAllowed=null,crossingAllowed=null,turnAllowed=()=>true,sourceTurnAllowed=null,walkTransitionAllowed=null,walkTransitionPath,cornerPoint,walkEdge,preferredWalkEdge,footways,
  retainedFootwayContact,
  driveLanePoint=(p)=>p,driveLaneLine=(a,b)=>[a,b],drivePavement=()=>true,cacheSize=4096,
  neighbourCacheSize=0}={}) {
  if(typeof at!=='function'||typeof around!=='function'||typeof turnAllowed!=='function'||![edgeAllowed,crossingAllowed,sourceTurnAllowed,walkTransitionAllowed].every(fn=>fn===null||typeof fn==='function')||!Number.isSafeInteger(cacheSize)||cacheSize<1)
    throw Error('missing street geometry');
  if(!Number.isSafeInteger(neighbourCacheSize)||neighbourCacheSize<0)throw Error('invalid walk cache size');
  const edges=new Map();
  // Repeated offline surveys may opt in on a single immutable district.
  // Game walks continue to inspect every crossing against the live scene.
  const saved=neighbourCacheSize?new Map():null;
  function cached(n){
    if(saved.has(n.key))return saved.get(n.key).values();
    const list=[...neighbours(n)];
    if(saved.size>=neighbourCacheSize)saved.delete(saved.keys().next().value);
    saved.set(n.key,list);
    return list.values();
  }
  const steps=saved?cached:neighbours;
  function clear(a,b=a,radius=8,actualRoad=false) {
    if(!point(a)||!point(b)||!Number.isFinite(radius)||radius<0||distance(a,b)>840*90)return false;
    const box=[Math.min(a[0],b[0])-radius,Math.min(a[1],b[1])-radius,
      Math.abs(a[0]-b[0])+2*radius,Math.abs(a[1]-b[1])+2*radius];
    for(const block of around(box)){
      if(block.lots.some(l=>clip(l.rect,a,b,radius))||block.stations?.some(s=>clip(s.rect,a,b,radius)))return false;
    }
    return groundClear(a,b,radius,actualRoad)===true;
  }
  function describe(i,j,axis) {
    if(!inside(i,j)||!inside(i+1-axis,j+axis))return null;
    const key=blockKey(i,j)*2+axis;
    if(edges.has(key))return edges.get(key);
    const start=[streetX(i),streetY(j)],end=[streetX(i+1-axis),streetY(j+axis)];
    const side=(s,t)=>[start[0]+axis*s+(1-axis)*t,start[1]+(1-axis)*s+axis*t];
    const length=distance(start,end),id=streetId(i,j,axis);
    if(edgeAllowed&&edgeAllowed(id,i,j,axis)!==true)return null;
    const a=at(...side(-1,length/2)),b=at(...side(1,length/2));
    let edge=null;
    if(!same(a,b)&&(a||b||external(i,j,axis)===true)){
      const cross=[];
      for(const [u,v,d,endpoint] of [[i,j,walkLine,0],[i+1-axis,j+axis,length-walkLine,1]]){
        const geometry=crossingAllowed?[...side(-lane,d-crossingWidth/2),...(axis?[lane*2,crossingWidth]:[crossingWidth,lane*2])]:null;
        if(corner(a,u,v)&&corner(b,u,v)&&(!crossingAllowed||crossingAllowed(id,endpoint,geometry)===true))cross.push(d);
      }
      edge={i,j,id,axis,start,end,side,length,cross,rules:rules(id,i,j,axis)};
    }
    if(edges.size>=cacheSize)edges.delete(edges.keys().next().value);
    edges.set(key,edge);
    return edge;
  }
  function edgeAt(i,j,dir){
    return describe(i-(dir===2?1:0),j-(dir===3?1:0),dir%2);
  }
  function allowed(i,j,dir){
    const e=edgeAt(i,j,dir);
    return restriction(e,'drive')||e.rules.includes(dir>=2?'forward-only':'reverse-only')?null:e;
  }
  function turns(i,j,incoming) {
    const from=edgeAt(i,j,(incoming+2)%4),rows=[];
    if(!from)return rows;
    for(const [offset,turn] of [[0,'straight'],[1,'right'],[3,'left']]){
      const dir=(incoming+offset)%4,to=allowed(i,j,dir);
      if(to&&!from.rules.includes('no-'+turn)&&turnAllowed(from.id,to.id,turn)===true&&(!sourceTurnAllowed||sourceTurnAllowed(from.id,to.id,turn,incoming<2?'forward':'reverse',i,j)===true))
        rows.push({to:to.id,turn,dir});
    }
    return rows;
  }
  function segment(i,j,axis){
    if(![0,1].includes(axis))return null;
    const e=describe(i,j,axis);
    if(!e)return null;
    const {start,end,length,side,cross,rules}=e,dir=axis;
    const rect=(s,t,w,h)=>[...side(s,t),...(axis?[w,h]:[h,w])];
    const lanes=[],moves=[];
    for(const sign of [1,-1]){
      const direction=sign===1?'forward':'reverse';
      const shift=(axis?-1:1)*sign*lane/2;
      const points=[side(shift,0),side(shift,length)];
      if(sign<0)points.reverse();
      const u=i+(sign>0?1-axis:0),v=j+(sign>0?axis:0);
      const heading=sign>0?dir:dir+2;
      lanes.push({direction,width:lane,points});
      if(allowed(u-directions[heading][0],v-directions[heading][1],heading))
        moves.push(...turns(u,v,heading).map(t=>({to:t.to,turn:t.turn,direction})));
    }
    return streetSegment({from:junction(i,j),to:junction(i+1-axis,j+axis),points:[start,end],lanes,
      sidewalks:[-1,1].map(sign=>rect(sign*walkLine-pavement/2,walkLine-pavement/2,pavement,length-2*walkLine+pavement)),
      crossings:cross.map(d=>rect(-lane,d-crossingWidth/2,lane*2,crossingWidth)),
      turns:moves,restrictions:[...rules]});
  }
  function node(i,j,x,y) {
    const p=cornerPoint?.(i,j,x,y)??[streetX(i)+walkLine*x,streetY(j)+walkLine*y];
    return {i,j,x,y,key:accessKey(i,j,x,y),p};
  }
  function checkedLink(path,a,b){
    return path?.length>1&&hit(path[0],a.p)&&hit(path.at(-1),b.p)&&
      path.every((p,k)=>!k||clear(path[k-1],p));
  }
  function preferredPart(part,a){
    const b=part.node;
    if(!a||!b||!part.id||!hit(part.path[0],a.p)||!hit(part.path.at(-1),b.p))return part;
    const preferred=preferredWalkEdge?.(a,b);
    return checkedLink(preferred,a,b)?{node:b,path:preferred,id:part.id}:part;
  }
  function link(a,b,id,prefer=false){
    if(walkTransitionAllowed&&walkTransitionAllowed(a,b,id)!==true)return null;
    if(clear(a.p,b.p)){
      const part={node:b,path:[a.p,b.p],id};
      return prefer?preferredPart(part,a):part;
    }
    const path=walkEdge?.(a,b,clear);
    if(checkedLink(path,a,b)){
      const part={node:b,path,id};
      return prefer?preferredPart(part,a):part;
    }
    // Explicit original retention may preserve a previously admitted same-
    // side walkway through the bounded native/measured corner seam. It
    // cannot bypass the topology filter or the actual current clearance.
    const retained=walkTransitionPath?.(a,b,id);
    if(checkedLink(retained,a,b)){const part={node:b,path:retained,id};return prefer?preferredPart(part,a):part;}
    return null;
  }
  function* neighbours(n,prefer=false) {
    const {i,j,x,y,p}=n;
    const along=[edgeAt(i,j,x>0?0:2),edgeAt(i,j,y>0?1:3)];
    for(let axis=0;axis<2;axis++){
      const dx=axis?0:x,dy=axis?y:0;
      const a=along[axis],across=along[1-axis];
      const other=node(i+dx,j+dy,axis?x:-x,axis?-y:y);
      if(!restriction(a,'walk')){
        const path=link(n,other,a.id,prefer);
        if(path)yield path;
      }
      const next=node(i,j,axis?x:-x,axis?-y:y);
      // Across a side street both kerbs must have an apron. Across a former
      // junction in a continuous block the same sidewalk runs through.
      const crossing=across&&!restriction(across,'walk')&&!across.rules.includes('no-crossing')&&
        across.cross.includes((axis?x:y)>0?walkLine:across.length-walkLine);
      const through=!across&&!restriction(a,'walk')&&!restriction(edgeAt(i,j,axis?(y>0?3:1):(x>0?2:0)),'walk');
      if(crossing||through){
        const path=link(n,next,crossing?across.id:a.id,prefer);
        if(path)yield path;
      }
    }
  }

  function walkwayPoint(path,axis,p){
    if(!path?.length)return null;
    if(hit(p,path[0])||hit(p,path.at(-1)))return p;
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],length=b[axis]-a[axis];
      if(!length)continue;
      const n=(p[axis]-a[axis])/length;
      if(n<0||n>1)continue;
      const point=[...p];
      point[1-axis]=a[1-axis]+(b[1-axis]-a[1-axis])*n;
      return point;
    }
    return null;
  }

  // Access a footway on the same side, without cutting through the road
  // median or taking a shortcut through a corner building/parked vehicle.
  function anchors(p) {
    if(!point(p)||!clear(p))return [];
    // Protected old doors may be on a narrower, offset pavement. Its
    // surveyed connection ends at an actual graph corner, and remains
    // subject to the currently loaded surface, walls and crossing rules.
    // A raw district also exposes a static road inventory as footways.
    // Only streetGround supplies the callback for legacy terminal aprons.
    const paths=typeof footways==='function'?footways(p):null;
    if(paths)return paths.flatMap(({corner,path})=>{
      const n=node(...corner);
      if(!hit(path[0],p)||!hit(path.at(-1),n.p)||!path.every((q,k)=>!k||clear(path[k-1],q)))return [];
      return [{node:n,path}];
    });
    const block=at(...p),door=block?.lots.find(l=>hit(l.point,p)||contains(l.approach,...p));
    const q=door?.sidewalk??p;
    const col=Math.floor((q[0]-420)/840),row=streetRow(q[1]);
    const out=[];
    for(let j=row-1;j<=row+1;j++)for(let i=col;i<=col+1;i++)for(let axis=0;axis<=1;axis++){
      const normal=q[1-axis]-(axis?streetX(i):streetY(j));
      if(Math.abs(normal)<lane||Math.abs(normal)>walkLine+3*metre)continue;
      const e=describe(i,j,axis);
      if(restriction(e,'walk'))continue;
      const sign=Math.sign(normal),t=q[axis]-e.start[axis];
      if(t<0||t>e.length)continue;
      const offset=bounded(t,walkLine,e.length-walkLine);
      let contact=e.side(sign*walkLine,offset);
      const retained=!door&&Math.abs(normal)<walkLine-pavement/2&&
        !e.cross.some(d=>Math.abs(t-d)<=crossingWidth/2);
      if(retained){
        // The original horizontal footway can be narrower than the measured grid.
        contact=axis?null:retainedFootwayContact?.(q,sign);
        if(!contact)continue;
      }
      if(!clear(p,q)||!retained&&!clear(q,contact))continue;
      for(const end of [0,1]){
        const forward=end?-1:1;
        const n=node(i+end*(1-axis),j+end*axis,axis?sign:forward,axis?forward:sign);
        let path=[p,q,contact,n.p];
        if(retained&&preferredWalkEdge){
          const opposite=node(i+1-end,j,-forward,sign);
          const strip=preferredWalkEdge(opposite,n),entry=walkwayPoint(strip,0,contact);
          const alreadyOnStrip=entry&&distance(entry,q)<=8;
          if(entry&&(alreadyOnStrip||distance(entry,contact)<=8)&&
             strip.every((v,k)=>!k||-forward*(v[0]-strip[k-1][0])>=0)){
            const tail=strip.filter(v=>-forward*(v[0]-entry[0])>0);
            if(tail.length)path=alreadyOnStrip?[p,q,entry,...tail]:[p,q,contact,entry,...tail];
          }
        }
        if(path.every((v,k)=>!k||clear(path[k-1],v)))out.push({node:n,path,id:e.id,contact,sign,retained});
      }
    }
    return out;
  }
  // The same-side fast path is already admitted by anchors and clearance.
  // A native sidewalk can taper far away from the measured offset. Clip
  // its actual checked neighbour path to the two longitudinal positions;
  // do not replace it with the chord or route an actor round a whole block.
  function paintedDirect(a,b,road,side) {
    if(!preferredWalkEdge)return null;
    for(const u of a)for(const v of b){
      if(u.id!==road||v.id!==road||u.sign!==side||v.sign!==side)continue;
      const n=u.node,m=v.node,axis=Number(n.i===m.i);
      if(Math.abs(n.i-m.i)+Math.abs(n.j-m.j)!==1)continue;
      const retained=u.retained||v.retained;
      const start=retained?u.contact:u.path[1],end=retained?v.contact:v.path[1];
      const s=Math.sign(m.p[axis]-n.p[axis]);
      if((end[axis]-start[axis])*s<=0||s*(start[axis]-n.p[axis])<0||s*(m.p[axis]-end[axis])<0)continue;
      const row=axis?streetRow:x=>Math.floor(x/840);
      if(!retained&&row(start[axis])===row(end[axis]))continue;
      const strip=preferredWalkEdge(n,m);
      if(!strip?.length||!hit(strip[0],n.p)||!hit(strip.at(-1),m.p)||!strip.every((p,i)=>!i||s*(p[axis]-strip[i-1][axis])>=0))continue;
      const first=walkwayPoint(strip,axis,start),last=walkwayPoint(strip,axis,end);
      const join=retained?8:pavement;
      if(!first||!last||distance(start,first)>join||distance(end,last)>join)continue;
      const inner=strip.filter(p=>s*(p[axis]-start[axis])>0&&s*(end[axis]-p[axis])>0);
      const path=[u.path[0],start,first,...inner,last,end,v.path[0]];
      if(path.every((p,i)=>!i||clear(path[i-1],p)))return result('walk',[{path,id:road}]);
    }
    return null;
  }
  function walk(from,to,{limit}={}){
    if(point(from)&&point(to)&&hit(from,to)){
      return clear(from)?result('walk',[{path:[from]}]):null;
    }
    const a=anchors(from),b=anchors(to);
    if(!a.length||!b.length)return null;
    let direct=null,side,painted=false;
    for(const u of a)for(const v of b)if(u.id&&u.id===v.id&&u.sign===v.sign){
      const retained=u.retained||v.retained;
      const trial=retained?paintedDirect([u],[v],u.id,u.sign):clear(u.contact,v.contact)
        ?result('walk',[{id:u.id,path:[...u.path.slice(0,-1),...v.path.slice(0,-1).reverse()]}]):null;
      if(trial&&(!direct||trial.distanceM<direct.distanceM)){direct=trial;side=u.sign;painted=retained}
    }
    if(direct)return painted?direct:paintedDirect(a,b,direct.streets[0],side)??direct;
    const parts=shortestPath(a,b.map(v=>({...v,path:[...v.path].reverse()})),steps,to,limit);
    // Search the original already admitted graph with its existing cost.
    // Project only its selected edges onto the true painted footway;
    // result recomputes the length from the actual projected points.
    return parts?result('walk',preferredWalkEdge?parts.map((part,i)=>preferredPart(part,parts[i-1]?.node)):parts):null;
  }
  // Directed lane route between junctions. Each turn starts before the
  // junction centre, approaches on the right and ends on the right.
  function drive([i,j],[u,v],{limit}={}){
    if(!inside(i,j)||!inside(u,v)||(i===u&&j===v))return null;
    function laneNode(x,y,dir) {
      const [dx,dy]=directions[dir];
      const raw=[streetX(x)-dx*lane-dy*lane/2,streetY(y)-dy*lane+dx*lane/2];
      return {i:x,j:y,dir,key:blockKey(x,y)*4+dir,raw,p:driveLanePoint(raw,dir)};
    }
    function enter(x,y,dir,previous){
      const e=allowed(x,y,dir);
      if(!e)return null;
      const [dx,dy]=directions[dir],end=laneNode(x+dx,y+dy,dir);
      const raw=[streetX(x)+dx*lane-dy*lane/2,streetY(y)+dy*lane+dx*lane/2];
      const start=driveLanePoint(raw,dir),path=[];
      const segment=(a,b,first,last)=>{
        const points=driveLaneLine(a,b,dir);
        if(!Array.isArray(points)||points.length<2||!hit(points[0],first)||!hit(points.at(-1),last))return false;
        for(const p of points)push(path,p);
        return true;
      };
      if(previous){
        const p=previous.p;
        if(previous.dir===dir){if(!segment(previous.raw,raw,p,start))return null}
        else path.push(...arc(p,start,previous.dir%2?[start[0],p[1]]:[p[0],start[1]]));
      }else path.push(start);
      if(!segment(raw,end.raw,start,end.p))return null;
      if(!path.every((q,n)=>!n||clear(path[n-1],q,metre)&&drivePavement(path[n-1],q)))return null;
      return {node:end,path,id:e.id};
    }
    const starts=directions.map((_,k)=>enter(i,j,k)).filter(Boolean);
    const goals=directions.map((_,k)=>laneNode(u,v,k)).map(node=>({node,path:[node.p]}));
    const next=n=>turns(n.i,n.j,n.dir).map(t=>enter(n.i,n.j,t.dir,n)).filter(Boolean);
    // A virtual zero-length final edge to any incoming lane has no heading.
    const parts=shortestPath(starts,goals,next,[streetX(u),streetY(v)],limit);
    return parts?result('drive',parts):null;
  }
  function footCorner(i,j,x,y) {
    if(!inside(i,j)||Math.abs(x)!==1||Math.abs(y)!==1)return null;
    const n=node(i,j,x,y);
    return clear(n.p)&&!neighbours(n).next().done?n.p:null;
  }
  return Object.freeze({walk,drive,segment,clear,footCorner,anchors,neighbours:preferredWalkEdge?n=>neighbours(n,true):steps,
    invalidate(){edges.clear();saved?.clear()}
  });
}
