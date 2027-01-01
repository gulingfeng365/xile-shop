// Work in original game units. All candidate blocks have their edges on
// existing road centrelines. A block can replace local junctions inside its
// boundary, never a reserved stop, quay, airport, transit or water corridor.
import {across,deep,coreI,coreJ,blockKey,metre,pixelsPerKm} from '../../../site/city2d-grid.js';
import {streetX,streetY,streetRect,overlaps} from '../../../site/city2d-rebuild-block.js';
import {stops} from '../../../site/city2d-transit.js';
import {avenues} from '../../../site/city2d-corridors.js';
import {railAxes,terminals} from '../../../site/city2d-hubs.js';
import {spines} from '../../../site/city2d-network.js';
import {districtSites} from '../../../site/city2d-development.js';
import {wards,apartment} from '../../../site/city2d-atlas.js';
import {capitals,regionStyle,expansion} from '../../../site/city2d-cities.js';
import {landmarks} from '../../../site/city2d-institutions.js';
import {schools} from '../../../site/city2d-schools.js';
import {post} from '../../../site/city2d-service.js';
import {column,row} from '../../../site/city2d-region.js';
import {routes,seats} from '../../../site/city2d-nation-data.js';
import {coastFerryStops} from '../../../site/city2d-coast-ferry.js';
import {layouts,towns,frontage} from '../../../site/city2d-jobs.js';
import {campusFederalBus} from '../../../site/city2d-campus-federal-bus.js';
import {readCityBusSourceSpecs} from '../xl-map-02-b-transit-transfer.mjs';

const worldPoint=([x,y])=>[x*pixelsPerKm,y*pixelsPerKm];
const covered=(b,r)=>b[0]<r[0] && b[1]<r[1] && b[2]>r[0]+r[2] && b[3]>r[1]+r[3];

// Closed segment versus closed rectangle. A shared corner, a hole wholly
// contained in the block and a notch between the corners all disqualify it.
export function touches(a,b,x,y,right,bottom) {
  if((a[0]<x && b[0]<x)||(a[0]>right && b[0]>right)||
     (a[1]<y && b[1]<y)||(a[1]>bottom && b[1]>bottom))return false;
  let start=0,end=1;
  for(let i=0;i<2;i++){
    const delta=b[i]-a[i];
    if(!delta)continue;
    const u=((i?y:x)-a[i])/delta, v=((i?bottom:right)-a[i])/delta;
    start=Math.max(start,Math.min(u,v));end=Math.min(end,Math.max(u,v));
    if(start>end)return false;
  }
  return true;
}
function ringHit(ring,x,y) {
  let hit=false;
  for(let i=1;i<ring.length;i++){
    const a=ring[i-1],b=ring[i];
    if((a[1]>y)!==(b[1]>y) && x<a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]))hit=!hit;
  }
  return hit;
}
function contact(rings,[x,y,w,h]){
  for(const ring of rings)for(let i=1;i<ring.length;i++)
    if(touches(ring[i-1],ring[i],x,y,x+w,y+h))return true;
  return false;
}
export function surface(geometry) {
  if(!['Polygon','MultiPolygon'].includes(geometry.type))throw Error('unsupported land geometry');
  const polygons=(geometry.type==='Polygon'?[geometry.coordinates]:geometry.coordinates).map(input=>{
    const rings=input.map(r=>r.map(worldPoint)),xs=rings[0].map(p=>p[0]),ys=rings[0].map(p=>p[1]);
    const bounds=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
    const bbox=[bounds[0],bounds[1],bounds[2]-bounds[0],bounds[3]-bounds[1]];
    function inside(x,y){
      return ringHit(rings[0],x,y)&&!rings.some((r,i)=>i>0&&ringHit(r,x,y));
    }
    return {bounds,bbox,inside,rings};
  });
  return {
    bounds:[0,1,2,3].map(k=>(k<2?Math.min:Math.max)(...polygons.map(p=>p.bounds[k]))),
    distance2([x,y],best=Infinity){
      for(const p of polygons){
        const [left,top,right,bottom]=p.bounds;
        if(Math.max(0,left-x,x-right)**2+Math.max(0,top-y,y-bottom)**2>=best)continue;
        if(p.inside(x,y))return 0;
        for(const ring of p.rings)for(let i=1;i<ring.length;i++){
          const [a,b]=ring[i-1],dx=ring[i][0]-a,dy=ring[i][1]-b;
          const t=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy||1)));
          best=Math.min(best,(x-a-t*dx)**2+(y-b-t*dy)**2);
        }
      }
      return best;
    },
    contains:r=>polygons.some(p=>covered(p.bounds,r)&&p.inside(r[0],r[1])&&!contact(p.rings,r)),
    intersects:r=>polygons.some(p=>overlaps(p.bbox,r,1)&&(p.inside(r[0],r[1])||contact(p.rings,r)))
  };
}

function protectedJunctions(){
  const fixed=new Set();
  function reserve(a,b,c=a,d=b){
    for(let j=b;j<=d;j++)for(let i=a;i<=c;i++)fixed.add(blockKey(i,j));
  }
  // Authored campus, park lake, signed transport/recovery envelopes, markets,
  // depots and their turning aprons keep the original junction geometry.
  reserve(coreI-1,coreJ-1,coreI+60,coreJ+25);
  for(const {i,j} of [...stops.values(),...districtSites,...terminals])reserve(i,j);
  for(const {left,j} of avenues)reserve(left,j,left+71,j);
  for(const {i,top} of spines)reserve(i,top,i,top+59);
  for(const perCity of layouts)for(const [i,j] of perCity)reserve(i-1,j-1,i+1,j+1);
  for(const {x,y} of coastFerryStops)reserve(column(x)-1,row(y)-1,column(x)+1,row(y)+1);
  const localRoutes=seats.flatMap((_,i)=>readCityBusSourceSpecs(i));
  for(const {bounds:b} of [...localRoutes,campusFederalBus])
    reserve(column(b.west),row(b.north),column(b.east),row(b.south));
  // Protect actual infrastructure rather than assuming every metre in a
  // named 72x60 precinct is an immutable station, waterway or service desk.
  for(const {i,j} of [...capitals,...schools,...landmarks])reserve(i,j);
  for(let city=0;city<towns.length;city++){
    const {i,j}=post(city,2);reserve(i,j);
    for(let n=0;n<648;n+=2){
      const q=frontage(city,n);reserve(q.i,q.j);
    }
  }
  for(const [k,{i,j,n,city}] of wards.entries()){
    const lease=apartment(k);
    reserve(i,j);reserve(lease.i,lease.j);
    if(n===0&&regionStyle(city)===1){
      const extra=expansion[city-3];
      for(let y=j-6;y<=j+53;y++){
        const canal=extra?(y-extra.top)%extra.water===0:y%4===0;
        if(canal)reserve(i-6,y,i+65,y);
      }
    }
  }
  return fixed;
}

export function siteConstraints(hydrology,transport) {
  const fixed=protectedJunctions();
  const lines=new Map(),bucket=p=>Math.floor(p/pixelsPerKm);
  function keepLine(a,b,pad,road=false) {
    const x0=bucket(Math.min(a[0],b[0])-pad),x1=bucket(Math.max(a[0],b[0])+pad);
    const y0=bucket(Math.min(a[1],b[1])-pad),y1=bucket(Math.max(a[1],b[1])+pad);
    const segment={a,b,pad,road};
    for(let u=x0;u<=x1;u++)for(let v=y0;v<=y1;v++){
      if(!touches(a,b,u*pixelsPerKm-pad,v*pixelsPerKm-pad,(u+1)*pixelsPerKm+pad,(v+1)*pixelsPerKm+pad))continue;
      const k=u*1024+v;
      if(!lines.has(k))lines.set(k,[]);
      lines.get(k).push(segment);
    }
  }
  function keepPath(path,marginM,road=false){
    for(let i=1;i<path.length;i++)keepLine(worldPoint(path[i-1]),worldPoint(path[i]),marginM*metre,road);
  }
  // roadTier's 30-54 m influence selects the scenery of the nearest tile.
  // The protected physical reserve uses 1-4 lanes per side, a 7.5 m
  // shoulder/footway allowance and the block's own external setback.
  for(const [tier,,path] of routes)keepPath(path,10.5+3*tier,true);
  for(const route of transport?.routes??[])if(route.mode.endsWith('铁路'))keepPath(route.path,10);
  // The source only supplies river axes. Ten metres each side is a
  // conservative local planning allowance, not a surveyed water boundary.
  for(const {path} of hydrology.rivers)keepPath(path,10);
  for(const {air} of seats)if(air)keepPath([[air[0]-2,air[1]],[air[0]+2,air[1]]],60);
  for(const axis of railAxes){
    let from=axis.at(0);
    for(let d=10*metre;d<axis.length+10*metre;d+=10*metre){
      const to=axis.at(Math.min(d,axis.length));
      keepLine([from.x,from.y],[to.x,to.y],10*metre);from=to;
    }
  }
  const lakes=hydrology.lakes.map(([,x,y,w,h])=>[x,y,w,h].map(n=>n*pixelsPerKm));
  function terrainClear([x,y,w,h],joiningRoad=false){
    for(const [cx,cy,rx,ry] of lakes){
      const dx=Math.max(0,x-cx,cx-x-w),dy=Math.max(0,y-cy,cy-y-h);
      if((dx/rx)**2+(dy/ry)**2<=1)return false;
    }
    for(let u=bucket(x);u<=bucket(x+w);u++)for(let v=bucket(y);v<=bucket(y+h);v++){
      const segments=lines.get(u*1024+v);
      if(segments)for(const {a,b,pad,road} of segments)
        if(!(joiningRoad&&road)&&touches(a,b,x-pad,y-pad,x+w+pad,y+h+pad))return false;
    }
    return true;
  }
  function clear(i,j,nx,ny,rect,joiningRoad=false){
    if(i<=0||j<=0||i+nx>=across-1||j+ny>=deep-1)return false;
    for(let v=j;v<=j+ny;v++)for(let u=i;u<=i+nx;u++)if(fixed.has(blockKey(u,v)))return false;
    return terrainClear(rect,joiningRoad);
  }
  return {clear,terrainClear,fixedCount:fixed.size};
}

// The interior is owned by one block. Shared boundary streets belong to
// both sides, but their widths/centrelines are identical by construction.
export function landIndex({boundary,footprints,constraints,landCells,expansionKm2}) {
  const district=surface(boundary);
  const shapes=new Map(footprints.map(f=>[f.id,surface(f.geometry)])),used=new Set();
  const expansion=[];
  for(const [,u,v,parts] of landCells)if(parts.construction>0){
    const left=parts.splitX && Object.keys(parts)[0]!=='construction'?parts.splitX:u;
    const right=parts.splitX && Object.keys(parts)[0]==='construction'?parts.splitX:u+4;
    expansion.push([left,v,right,v+4].map(n=>n*pixelsPerKm));
  }
  let added=0;
  function vacant(i,j,nx,ny) {
    for(let y=j;y<j+ny;y++)for(let x=i;x<i+nx;x++)if(used.has(blockKey(x,y)))return false;
    return true;
  }
  function eligible(shape,i,j,nx,ny,r=streetRect(i,j,nx,ny)) {
    if(!vacant(i,j,nx,ny)||!shape.contains(r)||!constraints.clear(i,j,nx,ny,r))return false;
    // All original tiles receiving new geometry must resolve to one shard.
    return district.contains([r[0]-420,r[1]-440,r[2]+840,r[3]+880]);
  }
  function reserve(i,j,nx,ny,extra=false) {
    if(!vacant(i,j,nx,ny))throw Error('duplicate land allocation');
    for(let y=j;y<j+ny;y++)for(let x=i;x<i+nx;x++)used.add(blockKey(x,y));
    if(extra){
      const [,,w,h]=streetRect(i,j,nx,ny);
      added+=w*h;
      if(added>expansionKm2*pixelsPerKm**2)throw Error('district expansion budget exceeded');
    }
  }
  function sites(id,nx,ny,stepX=nx,stepY=ny){
    const shape=shapes.get(id);
    if(!shape)throw Error('settlement footprint missing '+id);
    const [x,y,right,bottom]=shape.bounds,out=[];
    for(let j=row(y);streetY(j+ny)<bottom;j+=stepY){
      for(let i=column(x);streetX(i+nx)<right;i+=stepX){
        if(eligible(shape,i,j,nx,ny))out.push({i,j,nx,ny});
      }
    }
    return out;
  }
  // Expansion stays on the district's unallocated construction parcels.
  // No visual vacancy or failed address lookup establishes available land.
  function* additionalSites([cx,cy],nx,ny){
    const distance=([x,y,r,b])=>Math.hypot(Math.max(0,x-cx,cx-r),Math.max(0,y-cy,cy-b));
    const scope={contains:r=>expansion.some(b=>covered(b,r)) &&
      ![...shapes.values()].some(s=>s.intersects(r))};
    for(const [x,y,r,b] of [...expansion].sort((a,b)=>distance(a)-distance(b))){
      const options=[];
      for(let j=row(y);streetY(j+ny)<b;j+=ny)for(let i=column(x);streetX(i+nx)<r;i+=nx){
        const d=Math.hypot(streetX(i)-cx,streetY(j)-cy);
        options.push({i,j,nx,ny,d,extra:true});
      }
      options.sort((a,b)=>a.d-b.d);
      for(const p of options){
        if(added+streetRect(p.i,p.j,nx,ny).slice(2).reduce((a,b)=>a*b)>expansionKm2*pixelsPerKm**2)return;
        if(eligible(scope,p.i,p.j,nx,ny))yield p;
      }
    }
  }
  return {sites,reserve,vacant,eligible,additionalSites,shapes,expansion,
    extraAreaM2:()=>added/metre**2};
}
