// Connections to unchanged streets are tested against the pre-existing
// junctions, crosswalks, bridge decks, walls and verge objects. A missing
// district or a failed terrain sample never authorizes travel.
import {streetRow,streetTop,streetInset,blockKey,across,deep,metre} from './city2d-grid.js';
import {streetX,streetY,lane,walkLine} from './city2d-rebuild-block.js';
import {terrainClear,clip} from './city2d-rebuild-physics.js';
import {streetId,createStreetNetwork} from './city2d-rebuild-streets.js?v=mixed-walkway-v3';
import {pedestrianRoadPlace,onRoad,roadCenter,streetZebraOffset,
  boulevardSideZebraY,boulevardZebraOffset,throughLane,localFootwaySpan,pedestrianWalkingPenalty,parkingBays,layout} from './city2d-streets.js';
import {settlementStreets,crossesWater} from './city2d-rebuild-links.js';
import {airfieldShaft} from './city2d-rebuild-air-airport.js';
import {section} from './city2d-corridors.js';
import {coastPortFootway,coastCrossingTile} from './city2d-coast-port-access.js';
import {reviewedStreetMasksForView} from './city2d-reviewed-map-reader-core.js';
// New hooks are neutral for every ordinary/unreviewed view; unknown caller
// properties cannot install a mask in the shared native compiler.
const ordinarySourceHooks=Object.freeze({edgeAllowed:null,crossingAllowed:null,
  sourceTurnAllowed:null,walkTransitionAllowed:null,walkTransitionPath:undefined});
const rp=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const rpk=(i,j)=>i+'/'+j,rnk=n=>[n.i,n.j,n.x,n.y].join('/'),rsk=(a,b,id)=>JSON.stringify([rnk(a),rnk(b),id]);
const rtk=(to,turn,direction)=>JSON.stringify([to,turn,direction]);
function compileReviewedRetention(view,original){
 const masks=reviewedStreetMasksForView(view);
 if(!masks)return null;
 if(!original||typeof original.at!=='function')throw Error('reviewed original native ground required');
 const affected=new Map(),touched=new Set(),edges=[],walks=new Set(),paths=new Map();
 // These masks come only from the canonical reader's internal view WeakMap.
 // No raw getter, external policy function or third streetGround argument is
 // used. Cross-district scopes must remain disjoint as reviewed originally.
 for(const m of masks){
   for(const [id,e] of m.targets)edges.push(e);
   for(const a of m.affectedEdges){
     const [id,e,allow,target,cross,turns,oldRules]=a;
     if(affected.has(id))throw Error('overlapping reviewed original street arms');
     affected.set(id,{allow,target,cross:new Set(cross),turns:new Set(turns),oldRules});
   }
   for(const p of m.touchedJunctions){const k=rpk(...p);if(touched.has(k))throw Error('overlapping reviewed original junction');touched.add(k);}
   for(const k of m.allowedDirectedWalkKeys){if(walks.has(k))throw Error('overlapping reviewed original walk');walks.add(k);}
   for(const [k,p] of m.priorSameSideNativePaths){if(paths.has(k))throw Error('overlapping reviewed original path');paths.set(k,p);}
 }
 return {
   edges,
   edgeAllowed(id,i,j,axis){const row=affected.get(id);return row?row.allow:!touched.has(rpk(i,j))&&!touched.has(rpk(i+1-axis,j+axis));},
   crossingAllowed(id,endpoint,rect){return !affected.has(id)||affected.get(id).cross.has(JSON.stringify(rect));},
   turnAllowed(from,to,turn,direction,i,j){
     if(!touched.has(rpk(i,j)))return true;
     if(!affected.has(from)&&!affected.has(to))return false;
     if(affected.has(from)&&!affected.get(from).allow||affected.has(to)&&!affected.get(to).allow)return false;
     return affected.has(from)&&affected.get(from).turns.has(rtk(to,turn,direction));
   },
   walkTransitionAllowed(a,b,id){if(!touched.has(rpk(a.i,a.j))&&!touched.has(rpk(b.i,b.j)))return true;return walks.has(rsk(a,b,id));},
   walkTransitionPath(a,b,id){
     // The original private exact source compiler's same-side seam guard;
     // current geometry's checkedLink still validates every real leg.
     const path=paths.get(rsk(a,b,id));if(!path||!rp(a.p)||!rp(b.p))return null;
     const dx=b.i-a.i,dy=b.j-a.j;if(Math.abs(dx)+Math.abs(dy)!==1)return null;
     const axis=dx?0:1,side=axis?a.x:a.y;
     if(side!==(axis?b.x:b.y)||streetId(Math.min(a.i,b.i),Math.min(a.j,b.j),axis)!==id)return null;
     const distance=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
     if(distance(a.p,path[0])>2.5*metre||distance(path.at(-1),b.p)>2.5*metre)return null;
     const center=axis?streetX(a.i):streetY(a.j),points=[a.p,...path,b.p];
     if(points.some(p=>(p[1-axis]-center)*side<lane))return null;
     const out=[];for(const p of points)if(!out.length||distance(out.at(-1),p)>0)out.push([...p]);
     return out;
   },
   rules(id,base=[]){
     if(!Array.isArray(base)||!base.every(x=>typeof x==='string'))throw Error('invalid original road restrictions');
     const original=affected.get(id)?.oldRules;
     return original?[...new Set([...original,...base])]:base;
   }
 };
}


export function streetGround(view,original=null) {
  const retention=compileReviewedRetention(view,original);
  // Only a verified active owner view can overlay admitted original edge IDs.
  // The signed/current footways object is never mutated or implicitly trusted.
  const declared=view.footways, footwaySource=retention?{...declared,roads:[...(declared?.roads??[]),...retention.edges]}:declared;
  const local=settlementStreets(footwaySource);
  const verifyBanks=!!(footwaySource?.roads?.length||footwaySource?.transfers?.length);
  const shared=new Set(view.metro?.links?.map(e=>streetId(...e))??[]);
  const ties=new Set();
  for(const [i,j,axis] of view.metro?.links??[]){
    ties.add(blockKey(i,j));ties.add(blockKey(i+1-axis,j+axis));
  }
  const cache=new Map(),coverage=new Map();
  let profiles=new WeakMap();
  const inGrid=(i,j)=>Number.isSafeInteger(i)&&Number.isSafeInteger(j)&&i>=0&&j>=0&&i<across&&j<deep;
  // A row-major block key is unique only inside the grid. An outside
  // point has no measured road; it must not inherit a cached opposite edge.
  const outside=Object.freeze({changed:false,tile:null,terrain:null,blocks:Object.freeze([]),bounds:null});
  function cover(i,j){
    if(!inGrid(i,j))return outside;
    const key=blockKey(i,j);
    if(coverage.has(key))return coverage.get(key);
    const bounds=[i*840,streetTop(j),840,560+streetInset(j)],blocks=view.around(bounds);
    const changed=blocks.length>0||ties.has(key)||local.junctions.has(key);
    const result={bounds,blocks,changed};
    if(coverage.size>=512)coverage.delete(coverage.keys().next().value);
    coverage.set(key,result);
    return result;
  }
  // The original four-lane tile's hidden roadLink closure reads its old
  // procedural neighbour. A measured neighbour is two lanes, even when
  // that retired procedural neighbour used to have four. Taper on the
  // retained existing pavement, using the original merge lengths.
  function nativeRoadTile(tile,i,j){
    if(!tile?.fourLane||typeof tile.streetSection!=='function'||typeof tile.roadLink!=='function')return tile;
    const cached=profiles.get(tile);
    if(cached)return cached;
    const replacement=(axis,d)=>cover(i+(axis?0:d),j+(axis?d:0)).changed;
    if(![replacement(0,-1),replacement(0,1),replacement(1,-1),replacement(1,1)].some(Boolean)){
      profiles.set(tile,tile);return tile;
    }
    const descriptors=Object.getOwnPropertyDescriptors(tile);
    delete descriptors.roadLink;delete descriptors.streetSection;
    const result=Object.create(Object.getPrototypeOf(tile),descriptors);
    const links=new Map();
    Object.defineProperties(result,{
      roadLink:{value(direction){
        const axis=Math.abs(direction)===across?1:0,d=Math.sign(direction);
        if(!replacement(axis,d))return tile.roadLink(direction);
        if(links.has(direction))return links.get(direction);
        const link={x:(i+(axis?0:d))*840,y:streetTop(j+(axis?d:0)),dy:streetInset(j+(axis?d:0)),
          wide:false,fourLane:false,rebuild:true};
        links.set(direction,link);return link;
      }},
      streetSection:{value(axis,pos){
        const size=axis?560+tile.dy:840,sign=pos<size/2?-1:1;
        if(!replacement(axis,sign))return tile.streetSection(axis,pos);
        const span=axis?210:235,distance=sign<0?pos:size-pos;
        const f=Math.max(0,Math.min(1,distance/span)),mix=f*f*(3-2*f);
        return {half:72*(1+mix),mix,slope:-sign*6*f*(1-f)/span};
      }}
    });
    profiles.set(tile,result);profiles.set(result,result);
    return result;
  }
  function lookup(i,j){
    if(!inGrid(i,j))return outside;
    const key=blockKey(i,j);
    if(cache.has(key))return cache.get(key);
    const {bounds,blocks,changed}=cover(i,j),[x,y]=bounds;
    let tile=!changed&&original?nativeRoadTile(original.at(x+420,streetY(j)),i,j):null;
    const shaft=tile&&airfieldShaft(i,j);
    if(shaft&&tile.key===shaft.key){
      const [left,top,width,height]=shaft.rect;
      const obstacle=[left-x,top-y,width,height,'airfield-shaft'];
      // Preserve original street identity and registration. The equipment
      // shed has no public door. It occupies one surveyed solid rectangle.
      tile=Object.create(tile,{boxes:{value:[...tile.boxes,obstacle],enumerable:true},
        airfieldShaft:{value:shaft,enumerable:true}});
    }
    let terrain;
    if(tile){
      const solids=[];
      const box=([a,b,w,d,kind])=>{
        if(kind==='bus-sign'){a+=20;b+=40;w=6;d=4}
        if(w>0&&d>0)solids.push({rect:[a+x,b+y,w,d]});
      };
      for(const b of tile.boxes??[])box(b);
      for(const lamp of tile.streetLights??[])box(lamp.base);
      const [cx,cy,rx,ry]=tile.water??[];
      const water=tile.water?[{ellipse:[x+cx,y+cy,rx,ry]}]:[];
      terrain={solids,water};
    }
    const surface=local.surface(i,j);
    if(surface)terrain={solids:surface.solids.map(rect=>({rect}))};
    const info={bounds,blocks,changed,tile,terrain,...(surface?{bridgeSolids:surface.solids,bridgeWet:surface.wet,bridgeRails:surface.rails}:{})};
    if(cache.size>=512)cache.delete(cache.keys().next().value);
    cache.set(key,info);
    return info;
  }
  function roadEnd(i,j,axis,sign){
    const {changed,tile}=lookup(i,j);
    if(changed)return true;
    if(!tile||tile.lake||tile.network?.tunnel||tile.roadWorks||axis===1&&tile.avenue?.bridge)return false;
    const x=streetX(i),y=streetY(j);
    // An original road must continue to the tile edge. A pedestrian-only
    // plaza, a closed arm and a canal cannot become a through service.
    const delta=sign<0?(axis?streetTop(j)-y:-420):(axis?streetTop(j+1)-y:420);
    for(let n=1;n<=4;n++){
      const offset=(delta-sign)*n/4;
      if(!axis&&tile.avenue){
        const {mid,half}=section(tile.avenue,420+offset);
        if(!onRoad(tile,x+offset,tile.y+mid+half-36))return false;
      }else if(!onRoad(tile,x+offset*(1-axis),y+offset*axis))return false;
    }
    return true;
  }
  function external(i,j,axis) {
    if((axis!==0&&axis!==1)||!inGrid(i,j)||!inGrid(i+1-axis,j+axis))return false;
    const id=streetId(i,j,axis);
    if(shared.has(id)||local.roads.has(id))return true;
    const first=blockKey(i,j),last=blockKey(i+1-axis,j+axis);
    // New junctions do not authorize new shortcuts between adjacent wet
    // tiles. Only certified spans may penetrate the river reservation.
    if(local.water.has(first)||local.water.has(last))return false;
    return !!original&&roadEnd(i,j,axis,1)&&roadEnd(i+1-axis,j+axis,axis,-1);
  }
  function groundClear(a,b,r,actualRoad=false) {
    const fromI=Math.floor(Math.min(a[0],b[0])/840),toI=Math.floor(Math.max(a[0],b[0])/840);
    const fromJ=streetRow(Math.min(a[1],b[1])),toJ=streetRow(Math.max(a[1],b[1]));
    if(!inGrid(fromI,fromJ)||!inGrid(toI,toJ))return false;
    // Retained farmland tiles can contain a procedural crossroads without
    // a bridge. Neither a painted lane nor a dry neighbouring tile licenses
    // a shortcut through the verified national water axes.
    if(verifyBanks&&crossesWater(a,b)){
      const i=Math.floor((a[0]+b[0])/1680),j=streetRow((a[1]+b[1])/2);
      if(!local.over(i,j,a,b)){
        const {tile}=lookup(i,j);
        if(!tile?.avenue?.bridge&&!tile?.network?.bridge)return false;
      }
    }

    // Only existing junctions need the extra test. Generated slabs, their
    // station cages and prescribed crossing locations are tested by the graph.
    if(!original&&!local.water.size)return true;
    for(let j=fromJ;j<=toJ;j++)for(let i=fromI;i<=toI;i++){
      const {changed,tile,terrain,bounds}=lookup(i,j);
      if(changed){
        if(terrain&&!terrainClear(terrain,a,b,{radius:r}))return false;
        continue;
      }
      if(!original)continue;
      if(!tile||!terrain||!terrainClear(terrain,a,b,{radius:r}))return false;
      if(r>8||actualRoad)continue;
      const [x,y,w,h]=bounds;
      // A walker may traverse a native road only on the painted crossing.
      // The small unpainted lip is bounded to the edges of a zebra stripe.
      const n=Math.max(1,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/8));
      // The original two-lane paint ends 4.0-4.2 units before the
      // pavement. A frame boundary or restored foot can be exactly on
      // this seam. Require paint and pavement on opposite ends of the
      // same <=4.5 unit normal, never just proximity to a crossing.
      const seam=(u,v)=>{
        if(tile.avenue||tile.fourLane||tile.place?.promenade)return false;
        const dx=u-tile.x-420-(tile.place?.bend||0),dy=v-streetY(j);
        const joins=(sx,sy)=>{
          const side=t=>pedestrianRoadPlace(tile,u+t*sx,v+t*sy);
          if(side(-4.5)!=='zebra'||side(4.5)!==null)return false;
          for(let d=.25;d<4.5;d+=.25)if(side(-d)==='zebra')return side(4.5-d)===null;
          return false;
        };
        return Math.abs(Math.abs(dx)-streetZebraOffset)<=12&&joins(0,Math.sign(dy))||
          Math.abs(Math.abs(dy)-streetZebraOffset)<=12&&joins(Math.sign(dx),0);
      };
      let zebra=0,road=0,onlySeams=true;
      for(let k=0;k<=n;k++){
        const u=a[0]+(b[0]-a[0])*k/n,v=a[1]+(b[1]-a[1])*k/n;
        if(u<x||u>=x+w||v<y||v>=y+h)continue;
        const kind=pedestrianRoadPlace(tile,u,v);
        if(kind==='zebra')zebra++;
        if(kind==='road'){road++;onlySeams=onlySeams&&seam(u,v)}
      }
      if(road&&!onlySeams&&(!zebra||road>Math.min(3,Math.ceil(zebra*.18))))return false;
    }
    return true;
  }
  function cornerPoint(i,j,x,y){
    if(!original)return null;
    const {tile}=lookup(i,j);
    if(!tile)return null;
    if(tile.avenue)return [tile.x+420+x*boulevardZebraOffset(tile),
      tile.y+boulevardSideZebraY(tile.avenue,y)-(tile.avenue.tram?16*y:0)];
    const d=tile.fourLane?166:streetZebraOffset;
    const v=streetY(j)+d*y;
    return [tile.x+(tile.fourLane?420:roadCenter(tile,v-tile.y))+d*x,v];
  }
  function retainedSidewalk(a,b,first,last){
    if(a.j!==b.j||a.y!==b.y)return null;
    const forward=a.i<b.i;
    const [left,right]=forward?[first.tile,last.tile]:[last.tile,first.tile];
    if([left,right].some(tile=>!tile||!tile.key||tile.avenue||tile.lake||
      tile.harbor||tile.water||tile.busCourt||tile.roadWorks||tile.network?.tunnel||tile.network?.spine||
      tile.place?.canal||tile.place?.promenade||layout(tile).rural))return null;
    const leftBays=parkingBays(left),rightBays=parkingBays(right),side=a.y;
    if(!leftBays.some(bay=>bay.dir===side)&&!rightBays.some(bay=>bay.dir===side))return null;
    const [start,end]=forward?[a.p,b.p]:[b.p,a.p],seam=right.x;
    if(!(start[0]<seam&&seam<end[0]))return null;
    const span=x=>{
      const tile=x<seam?left:right,bays=tile===left?leftBays:rightBays;
      const band=localFootwaySpan(tile,'horizontal',x-tile.x,side,bays);
      return band&&[tile,band[0]+tile.y,band[1]+tile.y];
    };
    const exit=span(seam-1),entry=span(seam);
    if(!exit||!entry)return null;
    const low=Math.max(exit[1],entry[1]),high=Math.min(exit[2],entry[2]);
    // An original two-lane bay apron and the adjoining wider footway can
    // end a few units apart. Use only their shared dry kerb at this seam.
    const gap=Math.max(0,low-high);
    if(gap&&(gap>8||!!left.fourLane===!!right.fourLane))return null;
    // Keep the foot on the outside of the parking apron until it is on
    // the adjoining tile. The middle of this gap can still be driveable.
    const join=gap?(side>0?high+8:low-8):(low+high)/2;
    const seamHold=gap?seam+4:seam;
    const seamEnd=gap?seam+8:seam;
    const onStrip=(x,y)=>{
      const bounds=span(x);
      if(!bounds)return false;
      const [tile,lo,hi]=bounds;
      const atSeam=gap>0&&x>=seam-8&&x<=seamEnd&&y>=lo-8&&y<=hi+8;
      return (y>=lo&&y<=hi||atSeam)&&!onRoad(tile,x,y)&&pedestrianRoadPlace(tile,x,y)==null&&
        (!tile.footwayRail?.length||pedestrianWalkingPenalty(tile,x,y)===0);
    };
    // Reuse the graph's two existing corners and the sidewalk painted on
    // each tile. The painting offsets the footway behind curbside bays.
    const points=[];
    const add=p=>{
      const current=points.at(-1),prior=points.at(-2);
      if(current?.[0]===p[0]&&current[1]===p[1])return;
      if(prior&&prior[1]===current[1]&&current[1]===p[1])points[points.length-1]=p;
      else points.push(p);
    };
    const corners=gap?[start[0],seam-1,seam,seamHold,seamEnd,end[0]]:[start[0],seam-1,seam,end[0]];
    for(let k=1;k<corners.length;k++){
      const x=corners[k-1],width=corners[k]-x,count=Math.max(1,Math.ceil(width/8));
      for(let n=k===1?0:1;n<=count;n++){
        const u=x+width*n/count,bounds=span(u);
        if(!bounds)return null;
        let y=(bounds[1]+bounds[2])/2;
        if(u>=seam-1&&u<=seamHold)y=join;
        else if(gap&&u===seamEnd)y=Math.min(bounds[2],Math.max(bounds[1],join));
        add([u,y]);
      }
    }
    for(let k=1;k<points.length;k++){
      const [x,y]=points[k-1],[u,v]=points[k],count=Math.ceil(Math.hypot(u-x,v-y)/2);
      for(let n=0;n<=count;n++)if(!onStrip(x+(u-x)*n/count,y+(v-y)*n/count))return null;
    }
    const path=[start,...points,end];
    return forward?path:path.reverse();
  }
  // The old street may have a narrower or curved sidewalk than the
  // measured grid. A free diagonal across a corner lawn is still free
  // ground, but it is not the painted walk for most of that block's length.
  // Keep the measured side on its existing standard footway, make only a
  // short transverse transition at the physical seam, and sample the
  // retained painted strip to its existing corner. No road is added and
  // the same graph edge and clearance still decide admission.
  function preferredWalkEdge(a,b){
    if(!original||Math.abs(a.i-b.i)+Math.abs(a.j-b.j)!==1)return null;
    const first=lookup(a.i,a.j),last=lookup(b.i,b.j);
    if(first.changed===last.changed)return first.changed?null:retainedSidewalk(a,b,first,last);
    const native=first.changed?last:first,tile=native.tile;
    if(!tile||layout(tile).rural||tile.lake||tile.harbor||tile.avenue||tile.water||
       tile.network?.tunnel||tile.network?.spine||tile.place?.canal||tile.place?.promenade)return null;
    const measuredNode=first.changed?a:b,oldNode=first.changed?b:a;
    const axis=a.i===b.i?1:0,across=1-axis,side=axis?oldNode.x:oldNode.y;
    const measured=measuredNode.p,old=oldNode.p,step=Math.sign(old[axis]-measured[axis]);
    const mid=axis?streetTop(Math.max(a.j,b.j)):Math.max(a.i,b.i)*840;
    if(!step||Math.sign(mid-measured[axis])!==step||Math.sign(old[axis]-mid)!==step)return null;
    const lineCenter=axis?streetX(a.i):streetY(a.j);
    if(measured[across]!==lineCenter+side*walkLine)return null;
    const bays=parkingBays(tile),origin=[tile.x,tile.y],direction=axis?'vertical':'horizontal';
    const spanAt=pos=>localFootwaySpan(tile,direction,pos-origin[axis],side,bays);
    const painted=(p,span=spanAt(p[axis]))=>!!span&&p[across]-origin[across]>=span[0]&&
      p[across]-origin[across]<=span[1]&&!pedestrianRoadPlace(tile,...p)&&!onRoad(tile,...p)&&
      // Wet shapes were excluded above; only a retained rail may still
      // suppress a true native strip's paint. Use the original predicate.
      (!tile.footwayRail?.length||pedestrianWalkingPenalty(tile,...p)===0);
    const at=pos=>{
      const span=spanAt(pos);if(!span)return null;
      const p=[];p[axis]=pos;p[across]=origin[across]+(span[0]+span[1])/2;
      return painted(p,span)?p:null;
    };
    const seam=[...measured];seam[axis]=mid-step;
    const entry=at(mid+step);
    if(!entry||(entry[across]-lineCenter)*side<lane+8)return null;
    // The existing old corner can have its own bounded approach. This
    // preference never erases that endpoint or a genuine zebra crossing.
    const lead=old[axis]-entry[axis],count=Math.max(1,Math.ceil(Math.abs(lead)/24));
    // An existing lawful same-side connection used to make almost the
    // whole sideways movement inside two units around the tile seam.
    // Keep the native painted strip unchanged. Smooth only the approach
    // on the surveyed side, inside this street's open dry shoulder.
    const half=12,offset=Math.abs(measured[across]-entry[across]);
    let transition=null;
    const distance=Math.min(144,Math.abs(mid-measured[axis])-12);
    const edgeId=streetId(Math.min(a.i,b.i),Math.min(a.j,b.j),axis);
    const measuredInfo=first.changed?first:last;
    if(distance>=96&&offset>=16&&offset<=96&&!measuredInfo.bridgeWet&&
       !local.roads.get(edgeId)?.bridge&&!local.water.has(blockKey(a.i,a.j))&&!local.water.has(blockKey(b.i,b.j))){
      const vertices=Array.from({length:7},(_,k)=>{
        const f=k/6,mix=f*f*(3-2*f),p=[];
        p[axis]=mid-step*distance*(1-f);
        p[across]=measured[across]+(entry[across]-measured[across])*mix;
        return p;
      });
      const edge=vertices.at(-1);
      const lo=vertices.reduce((v,p)=>[Math.min(v[0],p[0]),Math.min(v[1],p[1])],[Infinity,Infinity]);
      const hi=vertices.reduce((v,p)=>[Math.max(v[0],p[0]),Math.max(v[1],p[1])],[-Infinity,-Infinity]);
      const scan=[lo[0]-half,lo[1]-half,hi[0]-lo[0]+2*half,hi[1]-lo[1]+2*half];
      const parking=view.around(scan).flatMap(b=>b.lots.flatMap(l=>l.bays??[]));
      // Native bays keep their original collision/parking envelope too.
      for(const q of bays)parking.push([tile.x+q.x-q.length/2-24,tile.y+q.y-22,q.length+48,44]);
      const full=[measured,...vertices,entry];
      const edgeSpan=spanAt(mid),entrySpan=spanAt(mid+step);
      const fits=(p,r)=>r&&p[across]-origin[across]-half>=r[0]&&p[across]-origin[across]+half<=r[1];
      if(fits(edge,edgeSpan)&&fits(entry,entrySpan)&&
         vertices.every(p=>(p[across]-lineCenter)*side>=lane+half)&&
         full.every((p,k)=>!k||network.clear(full[k-1],p,k===1?8:half))&&
         [...vertices,entry].every((p,k,q)=>!k||!parking.some(r=>clip(r,q[k-1],p,half)))){
        transition={axis,half,points:vertices};
      }
    }
    const path=transition?[measured,...transition.points,entry]:[measured,seam,entry];
    for(let k=1;k<=count;k++){
      const p=at(entry[axis]+lead*k/count);
      if(!p)return null;
      const prev=path.at(-1),len=Math.hypot(p[0]-prev[0],p[1]-prev[1]),n=Math.max(1,Math.ceil(len/6));
      // The painted, dry strip itself must cover the interior of each
      // approximating line, not just the selected sample points.
      for(let t=1;t<n;t++)if(!painted([
        prev[0]+(p[0]-prev[0])*t/n,prev[1]+(p[1]-prev[1])*t/n]))return null;
      if(p[0]!==prev[0]||p[1]!==prev[1]){
        const before=path.length>3?path.at(-2):null;
        if(before&&before[across]===prev[across]&&prev[across]===p[across])path[path.length-1]=p;
        else path.push(p);
      }
    }
    if(Math.hypot(path.at(-1)[0]-old[0],path.at(-1)[1]-old[1])>40)return null;
    if(path.at(-1)[0]!==old[0]||path.at(-1)[1]!==old[1])path.push(old);
    // Renderer may read only the approach on an actually accepted graph
    // edge. Nothing here adds an edge, a bay, or a registered property.
    if(transition)Object.defineProperty(path,'walkwayTransition',{value:transition});
    return first.changed?path:path.reverse();
  }
  function walkEdge(a,b,clear){
    const p=a.p,q=b.p;
    if(!original||a.i===b.i&&a.j===b.j)return null;
    const horizontal=a.i!==b.i;
    const mid=horizontal?(Math.max(a.i,b.i)*840):streetTop(Math.max(a.j,b.j));
    const step=horizontal?Math.sign(q[0]-p[0]):Math.sign(q[1]-p[1]);
    for(const w of [0,48,96,144]){
      const u=horizontal?[mid-step*w,p[1]]:[p[0],mid-step*w];
      const v=horizontal?[mid+step*w,q[1]]:[q[0],mid+step*w];
      if(clear(p,u)&&clear(u,v)&&clear(v,q))return [p,u,v,q];
    }
    if(!horizontal&&(lookup(a.i,a.j).tile?.avenue||lookup(b.i,b.j).tile?.avenue)){
      // Existing arterial corner plots can reach the tile boundary. Locate
      // the actual slot between their wall and the side street, then follow
      // the taper on the adjoining tile. Every segment is still swept.
      const first=!!lookup(a.i,a.j).tile?.avenue;
      const start=first?p:q,end=first?q:p,sign=first?step:-step;
      for(const dx of [80,84,76,92,96,74,102,110]){
        const x=streetX(a.i)+a.x*dx;
        const turn=[x,start[1]],seam=[x,mid-sign];
        if(!clear(start,turn)||!clear(turn,seam))continue;
        for(const dy of [0,12,42,84,144]){
          const back=[end[0],mid+sign*dy];
          if(clear(seam,back)&&clear(back,end)){
            const path=[start,turn,seam,back,end];
            return first?path:path.reverse();
          }
        }
      }
    }
    return null;
  }
  // Directed centreline of the actual retained road. The measured grid
  // uses ±36, but a retained boulevard tapers and a rural lane can bend.
  // Its true paint, moving traffic and manual steering use these same
  // helpers. Do not route a replacement street through a legacy median.
  function driveLanePoint(p,dir){
    const [x,y]=p,axis=dir%2,d=dir<2?1:-1;
    const {changed,tile}=lookup(Math.floor(x/840),streetRow(y));
    if(changed||!tile)return p;
    if(!axis&&tile.avenue)return [x,tile.y+throughLane(tile,x-tile.x,d)];
    if(axis&&tile.place?.bend&&!tile.avenue)
      return [tile.x+roadCenter(tile,y-tile.y)-d*lane/2,y];
    return p;
  }
  function driveLaneLine(a,b,dir){
    const dynamic=p=>{
      const {changed,tile}=lookup(Math.floor(p[0]/840),streetRow(p[1]));
      return !changed&&(dir%2?tile?.place?.bend&&!tile.avenue:tile?.avenue);
    };
    // An edge runs between two adjoining junctions; its straight lane is
    // already valid when neither end lies in a curved retained street.
    if(!dynamic(a)&&!dynamic(b))return [a,b];
    const count=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/12));
    return Array.from({length:count+1},(_,k)=>driveLanePoint([
      a[0]+(b[0]-a[0])*k/count,a[1]+(b[1]-a[1])*k/count],dir));
  }
  function drivePavement(a,b){
    if(!original)return true;
    // Check actual native paint as well as the original solid/water sweep.
    // The measured graph owns replacement pavement; this is not a new
    // shortcut permit and does not change walking or bridge clearance.
    const i0=Math.floor(Math.min(a[0],b[0])/840),i1=Math.floor(Math.max(a[0],b[0])/840),
      j0=streetRow(Math.min(a[1],b[1])),j1=streetRow(Math.max(a[1],b[1]));
    let native=false;
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)if(!lookup(i,j).changed)native=true;
    if(!native)return true;
    const count=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/6));
    for(let k=0;k<=count;k++){
      const x=a[0]+(b[0]-a[0])*k/count,y=a[1]+(b[1]-a[1])*k/count;
      const {changed,tile}=lookup(Math.floor(x/840),streetRow(y));
      if(!changed&&!onRoad(tile,x,y))return false;
    }
    return true;
  }
  function retainedFootwayContact(p,side){
    const [x,y]=p,{changed,tile}=lookup(Math.floor(x/840),streetRow(y));
    if(changed||!tile?.key||tile.avenue||tile.lake||tile.water||tile.harbor||tile.busCourt||
       tile.roadWorks||tile.place?.canal||tile.place?.promenade||tile.network?.spine||tile.network?.tunnel||
       pedestrianRoadPlace(tile,x,y)!==null)return null;
    const span=localFootwaySpan(tile,'horizontal',x-tile.x,side),offset=y-tile.y;
    // A saved foot can be just outside the paint at a parking bypass. Keep
    // that approach within the existing pedestrian clearance and on this side.
    if(!span||offset<span[0]-8||offset>span[1]+8)return null;
    const contact=[x,tile.y+(span[0]+span[1])/2];
    return onRoad(tile,...contact)||pedestrianRoadPlace(tile,...contact)!==null||
      pedestrianWalkingPenalty(tile,...contact)!==0?null:contact;
  }
  const entries=new Map((view.metro?.terminals??[]).map(t=>[t.point.join(','),t]));
  function footways(p){
    const port=coastPortFootway(p);
    if(port){
      // Resolve only when the signed coastal district is actually loaded;
      // the original native port tile must still exist and be unchanged.
      if(view.district!=='YD-CG-03-D01'&&!view.districts?.has('YD-CG-03-D01'))return [];
      const {stop}=port,info=lookup(Math.floor(stop.x/840),streetRow(stop.landY));
      if(info.changed||coastCrossingTile(info.tile)!==stop)return [];
      return [{corner:port.corner,path:port.path}];
    }
    const t=entries.get(p.join(','));
    if(!t)return null;
    const {tile}=lookup(t.i,t.j),marker=tile?.stops?.[t.id];
    if(!marker||tile.terminal?.name!==t.name||marker[0]!==p[0]||marker[1]!==p[1])return [];
    return t.anchors;
  }
  const filter=retention?{
    edgeAllowed:(...a)=>retention.edgeAllowed(...a),
    crossingAllowed:(...a)=>retention.crossingAllowed(...a),
    sourceTurnAllowed:(...a)=>retention.turnAllowed(...a),
    walkTransitionAllowed:(...a)=>retention.walkTransitionAllowed(...a),
    walkTransitionPath:(...a)=>retention.walkTransitionPath(...a),
    rules:(id,...a)=>retention.rules(id,typeof view.rules==='function'?view.rules(id,...a):[])
  }:ordinarySourceHooks;
  const network=createStreetNetwork({...view,...filter,external,groundClear,cornerPoint,walkEdge,preferredWalkEdge,driveLanePoint,driveLaneLine,drivePavement,
    footways,retainedFootwayContact});
  function walkwayTransitions(i,j){
    if(!lookup(i,j).changed)return [];
    const result=[];
    // Each junction can contribute at most two connectors per existing
    // mixed arm; no recursion into drawing or creation of new road links.
    for(const axis of [0,1])for(const sign of [-1,1]){
      const u=i+(axis?0:sign),v=j+(axis?sign:0);
      if(u<0||v<0||u>=across||v>=deep||lookup(u,v).changed)continue;
      for(const side of [-1,1]){
        const x=axis?side:sign,y=axis?sign:side;
        const p=[streetX(i)+walkLine*x,streetY(j)+walkLine*y];
        const key=blockKey(i,j)*4+(x>0?1:0)+(y>0?2:0);
        for(const e of network.neighbours({i,j,x,y,p,key}))if(e.node.i===u&&e.node.j===v){
          if(e.path.walkwayTransition)result.push(e.path.walkwayTransition);
          break;
        }
      }
    }
    return result;
  }
  function segment(i,j,axis){
    const road=network.segment(i,j,axis);
    const extra=road&&local.roads.get(road.id);
    return extra?{...road,...extra}:road;
  }
  // Physical occupancy differs from a recommended pedestrian route. This
  // exception is deliberately limited to the original verified dry roadway.
  // Keep radius, buildings, station volumes, river reservations, native
  // water/solids and all other terrain tests. It never adds a routing edge.
  function reachedRoad(a,b=a) {
    let touchesRoad=false;
    const n=Math.max(1,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/2));
    for(let k=0;k<=n;k++){
      const u=a[0]+(b[0]-a[0])*k/n,v=a[1]+(b[1]-a[1])*k/n;
      const cell=lookup(Math.floor(u/840),streetRow(v));
      if(cell.changed||!cell.tile||!cell.terrain||cell.tile.lake||cell.tile.water||
         cell.tile.network?.tunnel||cell.tile.network?.bridge||cell.tile.avenue?.bridge)return false;
      if(pedestrianRoadPlace(cell.tile,u,v)==='road')touchesRoad=true;
    }
    return touchesRoad&&network.clear(a,b,8,true);
  }
  return Object.freeze({...network,lookup,nativeRoadTile,external,segment,reachedRoad,walkwayTransitions,bridgeDeck:local.over,passages:view.passages??[],
    invalidate(){cache.clear();coverage.clear();profiles=new WeakMap();network.invalidate()}
  });
}
