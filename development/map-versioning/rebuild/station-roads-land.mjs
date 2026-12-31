// A replacement uses existing lattice junctions. The corridor test follows
// settlement-plan, but a new shortcut also protects the full width of the
// existing highway reserve and any individually occupied native parcel.
import {readFileSync} from 'node:fs';
import {isDeepStrictEqual as same} from 'node:util';
import {onRoad} from '../../../site/city2d-streets.js';
import {metre,pixelsPerKm,blockKey,streetTop,across,deep} from '../../../site/city2d-grid.js';
import {streetX,streetY,streetRect,verge,lane} from '../../../site/city2d-rebuild-block.js';
import {streetId,createStreetNetwork} from '../../../site/city2d-rebuild-streets.js';
import {siteConstraints,surface,touches} from './land.mjs';

const world=file=>JSON.parse(readFileSync(new URL('../../../design/world/'+file,import.meta.url)));
const ends=([i,j,k])=>[[i,j],[i+1-k,j+k]];
const byId=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;
let bridgeSurvey;
function bridgeSource(){
  if(bridgeSurvey)return bridgeSurvey;
  const water=world('hydrology.json'),axes=[];
  for(const {name,path} of water.rivers)for(let i=1;i<path.length;i++){
    const channel=[path[i-1],path[i]].map(p=>p.slice(0,2).map(n=>n*pixelsPerKm));
    axes.push({water:name,channel});
  }
  const inland=siteConstraints({...water,rivers:[]},world('transport-network.json'));
  return bridgeSurvey={inland,axes};
}
function bridgeAt(edge,rect,[x,y,w,h]){
  const [i,j,k]=edge,{inland,axes}=bridgeSource();
  if(!inland.clear(i,j,1-k,k,rect))return null;
  const intersects=({channel:[a,b]},p)=>touches(a,b,x-p,y-p,x+w+p,y+h+p);
  const near=axes.filter(a=>intersects(a,verge+10*metre));
  if(!near.length||near.some(a=>a.water!==near[0].water))return null;
  const axis=near.find(a=>intersects(a,0))??near[0];
  return {edge,water:axis.water,channel:axis.channel.map(p=>p.slice())};
}

// Only a bare procedural crossroads can be regraded. The two generic
// markers occur even on uninhabited tiles. Named services and bus routes
// are separately protected by siteConstraints, including turning aprons.
export function clearNativeJunction(t){
  if(!t?.key||t.rebuild||t.terminal||t.lake||t.water||t.harbor||t.portBasin||t.roadWorks||
    t.network||t.avenue||t.closed||t.depot||t.center||t.place||t.busCourt||t.roadTier!=null||
    !t.fourLane||!Array.isArray(t.lots)||t.lots.length!==4||Object.keys(t.stops??{}).length!==1)return false;
  const stop=t.stops['stop'+t.key];
  if(!stop||!(stop[2]==='公路休息点'&&stop[3]==='呼叫接驳'||stop[2]==='公交站'&&stop[3]==='查看公交站牌'))
    return false;
  return t.lots.every(l=>l&&Number.isSafeInteger(l.id)&&l.plotId===(l.retired?'retired/':'')+'road-'+l.id&&
    !(l.site||l.firm!=null||l.terminal||l.branch!=null||l.schoolIndex!=null||l.officeCode||
      l.sector!=null||l.closed||l.rebuilt||l.use||l.name||l.owner!=null||l.lease!=null||l.title!=null));
}

function bareCrossroads(t,i,j){
  if(!clearNativeJunction(t)||t.key!==blockKey(i,j)||t.x!==840*i||t.y!==streetTop(j))return false;
  // Sweep both old axes, including the outside of both 3 m lanes.
  const x=streetX(i),y=streetY(j);
  for(const n of [-lane+1,-lane/2,lane/2,lane-1]){
    for(let u=t.x;u<t.x+840;u+=metre)if(!onRoad(t,u,y+n))return false;
    for(let v=t.y;v<streetTop(j+1);v+=metre)if(!onRoad(t,x+n,v))return false;
  }
  return true;
}

// A normal shortest drive can bypass the new street entirely. Isolate
// each permitted pair so the actual car must sweep that turn at its
// posted radius, against the same ground and all surrounding obstacles.
const arms=[[1,0],[0,1],[-1,0],[0,-1]];
export function sweptTurns(ground,edge){
  const segment=ground.segment(...edge);
  if(!segment?.connector||new Set(segment.turns.map(t=>t.direction)).size!==2)return 0;
  const [a,b]=ends(edge);
  for(const turn of segment.turns){
    const forward=turn.direction==='forward',[u,v]=forward?b:a;
    const dir=arms.find(([x,y])=>streetId(u+Math.min(0,x),v+Math.min(0,y),Math.abs(y))===turn.to);
    if(!dir)return 0;
    const [dx,dy]=dir,allowed=new Set([segment.id,turn.to]);
    const isolated=createStreetNetwork({at:()=>null,around:()=>[],groundClear:ground.clear,
      external:(i,j,k)=>allowed.has(streetId(i,j,k))});
    const path=isolated.drive(forward?a:b,[u+dx,v+dy]);
    if(!path||!same(path.streets,[segment.id,turn.to]))return 0;
  }
  return segment.turns.length;
}

export function roadSurvey({shard,view,boundary,constraints,original}){
  const district=surface(boundary),occupied=new Set(),previous=new Set(),found=new Map(),sites=new Map();
  const old=[...shard.metro?.links??[],...shard.footways?.roads??[]];
  for(const edge of old){
    previous.add(streetId(...edge));
    for(const p of ends(edge))occupied.add(blockKey(...p));
  }
  function legalJunction(i,j){
    const key=blockKey(i,j);
    if(sites.has(key))return sites.get(key);
    const bounds=[i*840,streetTop(j),840,streetTop(j+1)-streetTop(j)];
    const ok=occupied.has(key)||view.around(bounds).length>0||
      bareCrossroads(original.at(streetX(i),streetY(j)),i,j);
    sites.set(key,ok);return ok;
  }
  function review(i,j,k){
    if(!Number.isSafeInteger(i)||!Number.isSafeInteger(j)||![0,1].includes(k)||
      i<=0||j<=0||i+1-k>=across-1||j+k>=deep-1)return null;
    const id=streetId(i,j,k);
    if(found.has(id))return found.get(id);
    found.set(id,null);
    if(previous.has(id))return null;
    const edge=[i,j,k],frame=streetRect(i,j,1-k,k),[x,y,w,h]=frame;
    if(!district.contains([x-420,y-440,w+840,h+880]))return null;
    // A frontage already has its road. On either side of an internal
    // superblock seam, adding this edge would split an existing parcel.
    if([-1,1].some(d=>view.at(x+w/2+k*d,y+h/2+(1-k)*d)))return null;
    const rect=[x-verge,y-verge,w+2*verge,h+2*verge];
    const open=constraints.clear(i,j,1-k,k,rect);
    const bridge=open?null:bridgeAt(edge,rect,frame);
    if(!open&&!bridge)return null;
    const result={id,edge,lengthM:(w+h)/metre,bridge};
    found.set(id,result);
    return result;
  }
  return {review,found,previous,allowed:link=>ends(link.edge).every(p=>legalJunction(...p))};
}

export function roadAddition(links){
  const rows=[...links].sort(byId);
  const roads=rows.map(q=>q.edge),bridges=rows.flatMap(q=>q.bridge?[q.bridge]:[]);
  return {roads,bridges,lengthM:rows.reduce((n,r)=>n+r.lengthM,0)};
}

// Merge proposals sharing a crossing only when their bridge metadata
// agrees. Duplicate edges within one input are a corrupt inventory.
export function stationRoadUnion(plans){
  const links=new Map();
  for(const source of plans){
    const bridges=new Map(source.bridges.map(b=>[streetId(...b.edge),b]));
    if(bridges.size!==source.bridges.length)throw Error('duplicate station bridge');
    const seen=new Set();
    for(const edge of source.roads){
      const [i,j,k]=edge,id=streetId(i,j,k),bridge=bridges.get(id)??null;
      if(seen.has(id))throw Error('duplicate station road');
      const prev=links.get(id);
      if(prev&&(!same(prev.bridge,bridge)||!same(prev.edge,edge)))throw Error('conflicting station roads');
      const [,,w,h]=streetRect(i,j,1-k,k);
      seen.add(id);links.set(id,{id,edge,bridge,lengthM:(w+h)/metre});
      bridges.delete(id);
    }
    if(bridges.size)throw Error('orphan station bridge');
  }
  return roadAddition(links.values());
}

// Preserve the old transfers and metro declarations. A walking shortcut
// neither certifies a new transfer nor revokes an existing service.
export function withStationRoads(shard,addition){
  const base=shard.footways??{roads:[],bridges:[],pairs:[],transfers:[]};
  const {roads,bridges}=stationRoadUnion([base,addition]);
  if(!addition.roads.length)return shard;
  return {...shard,footways:{...base,roads,bridges}};
}
