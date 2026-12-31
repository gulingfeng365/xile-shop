// Conservative 3D reservations for the underground parts of a yard. The
// surface footprint and right of entry are unchanged. A projected building
// is counted separately, even if there is enough vertical clearance.
import {metre as m,pixelsPerKm} from '../../../site/city2d-grid.js';
import {riverAxes} from '../../../site/city2d-rebuild-links.js';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {cityLobby} from '../../../site/city2d-rebuild-metro-city.js';
import {surface} from './land.mjs';

const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const sq=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2;
export function closeTo(p,a,b,r){
  const dx=b[0]-a[0],dy=b[1]-a[1];
  const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(sq(a,b)||1)));
  return (p[0]-a[0]-dx*t)**2+(p[1]-a[1]-dy*t)**2<=r*r;
}
function overlap(a,b,u,v,r){
  if(Math.max(a[0],b[0])+r<Math.min(u[0],v[0])||Math.max(u[0],v[0])+r<Math.min(a[0],b[0])||
     Math.max(a[1],b[1])+r<Math.min(u[1],v[1])||Math.max(u[1],v[1])+r<Math.min(a[1],b[1]))return false;
  return cross(a,b,u)*cross(a,b,v)<0&&cross(u,v,a)*cross(u,v,b)<0||
    closeTo(a,u,v,r)||closeTo(b,u,v,r)||closeTo(u,a,b,r)||closeTo(v,a,b,r);
}
const box=points=>{
  let x=Infinity,y=x,u=-x,v=-x;
  for(const [a,b] of points){x=Math.min(x,a);u=Math.max(u,a);y=Math.min(y,b);v=Math.max(v,b)}
  return [x,y,u,v];
};
const rect=([x,y,w,h])=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
const apart=([x,y,u,v],[l,t,r,b],gap)=>x>r+gap||l>u+gap||y>b+gap||t>v+gap;
export function inside(polygon,[x,y]){
  let yes=false;
  for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
    const a=polygon[i],b=polygon[j];
    if((a[1]>y)!==(b[1]>y)&&x<a[0]+(y-a[1])*(b[0]-a[0])/(b[1]-a[1]))yes=!yes;
  }
  return yes;
}
function contact(p,q,r){
  if(inside(p,q[0])||q.length>2&&inside(q,p[0]))return true;
  for(let i=0,j=p.length-1;i<p.length;j=i++)
    for(let k=0,l=q.length-1;k<q.length;l=k++)
      if(overlap(p[i],p[j],q[k],q[l],r))return true;
  return false;
}
const bank=riverAxes.flatMap(path=>path.slice(1).map((b,i)=>{
  const p=[path[i],b].map(([x,y])=>[x*pixelsPerKm,y*pixelsPerKm]);
  return {p,box:box(p)};
}));

// The source contains no pile log. Reserve 3 m plus 0.6 m per level,
// a 2 m protective layer and 4 m from rail to roof. Missing heights do
// not authorize underbuilding.
export const foundationM=levels=>Number.isSafeInteger(levels)&&levels>0?3+.6*levels:Infinity;

// The staff lift is entirely inside the two already counted workrooms.
// Its vertical envelope still matters. A public gallery could otherwise
// pass between two floors six metres clear of both.
export function workroomVolumes(common){
  if(!common.lift)return common.galleries;
  const {shaft:[x,y],fromM,toM,sizeM}=common.lift;
  const diameter=sizeM*m;
  return [...common.galleries,{topM:Math.min(fromM,toM),depthM:Math.max(fromM,toM),
    polygon:rect([x-diameter/2,y-diameter/2,diameter,diameter]),areaM2:0}];
}

export function yardSite(shard,{boundary,water}){
  if(!boundary||typeof water!=='function')throw Error('missing land or water survey');
  const district=surface(boundary),view=openDistrict(shard,{cacheLimit:512});
  const barriers=[],ground=streetGround(view);
  function access(station){
    const {point,plotId,shaft,id}=station;
    const matches=(p,q)=>p&&q&&sq(p,q)<1e-8;
    const door=view.at(...point)?.stations?.find(s=>s.id===id&&s.plotId===plotId&&
      matches(s.point,point)&&matches(s.shaft,shaft));
    const lobby=!door&&view.locate(plotId);
    if(!door&&!(lobby&&matches(lobby.point,point)&&matches(cityLobby(lobby)?.shaft,shaft))){
      // The original terminal keeps its external apron. Its immutable
      // surveyed anchors remain in the terminal inventory, not the city
      // waiting hall with the same old parcel ID.
      const old=view.metro.terminals?.find(t=>t.id===plotId&&matches(t.point,point));
      return !!old?.anchors?.some(a=>a.path.length>1&&matches(a.path[0],point));
    }
    return ground.anchors(point).some(a=>!ground.neighbours(a.node).next().done);
  }
  function obstacle(kind,p,depthM,marginM,owner,surface=false,topM=depthM){
    const interval=surface||kind==='gallery'||kind==='access'?6:12;
    barriers.push({kind,p,box:box(p),top:surface?0:topM,z:depthM,r:marginM*m,owner,interval});
  }
  // Public interchange galleries, street passages and approaches all have
  // their own levels. Reserve each segment, including intermediate bends.
  // Six metres of separation allow a walkway above a train hall. The
  // station's own final access joins its platform at the end of the lead.
  function gallery(points,z,owner,platform=false){
    if(!(Number.isFinite(z)&&z>0&&points.length>=2&&
      points.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))))
      throw Error('unsurveyed gallery '+owner);
    for(let i=1;i<points.length;i++)if(sq(points[i-1],points[i])>1e-8)
      obstacle(platform?'access':'gallery',[points[i-1],points[i]],z,platform?1.1:2.5,owner);
  }
  // In addition to hard wall and shaft volumes, give a new siding the
  // same design corridor as a through line: 10 m to other operators'
  // rails, 7 m to lifts, 8 m to side-entrance galleries. Only a feed's
  // own terminal may use its existing throat and station-side clearance.
  const corridors=[];
  function reserve(axis,z,owner,r,kind,top=z){
    for(let i=1;i<axis.length;i++){
      const a=axis[i-1],b=axis[i];
      corridors.push({a,b,box:box([a,b]),owner,z,r:r*m,kind,top});
    }
  }
  for(const line of shard.metro.lines){
    for(const axis of [line.track,line.returnTrack])if(axis){
      reserve(axis,line.depthM,line.id,10,'main');
      for(let j=1;j<axis.length;j++)obstacle('rail',[axis[j-1],axis[j]],line.depthM,2.5,line.id);
    }
    for(const s of line.stations){
      for(const e of [s,...s.exits??[]]){
        if(!e.shaft||!Number.isFinite(e.depthM))throw Error('unsurveyed lift '+e.id);
        obstacle('shaft',e.rect?rect(e.rect):[e.shaft],e.depthM,e.rect ? .25 : 2,e.id,true);
        reserve([e.shaft,e.shaft],e.galleryDepthM??e.depthM,s.id,7,'well',0);
        const start=e.access?.findIndex(p=>sq(p,e.shaft)<1e-8);
        if(e.galleryDepthM!=null){
          if(!(start>=0&&start<e.access.length-2))throw Error('unsurveyed gallery '+e.id);
          const lift=e.access.at(-2);
          reserve([lift,lift],e.depthM,s.id,7,'well',e.galleryDepthM);
          reserve(e.access.slice(start,-1),e.galleryDepthM,s.id,8,'side');
          obstacle('landing',[lift],e.depthM,1.2,e.id,true);
          gallery(e.access.slice(start,-1),e.galleryDepthM,e.id);
          gallery(e.access.slice(-2),e.depthM,s.id,true);
        }else if(start>=0&&start<e.access.length-1)gallery(e.access.slice(start),e.depthM,s.id,true);
      }
      for(const t of s.transfers??[])gallery([s.shaft,...t.via??[],t.shaft],t.viaM,s.id);
      for(const p of [s.platform,s.returnPlatform])if(p)obstacle('platform',[p],s.depthM,1.1,s.id);
    }
  }
  for(const p of shard.passages??[]){
    for(const s of p.ends)obstacle('passage shaft',rect(s.rect),p.depthM,.5,s.id,true);
    if(p.ends.length===2)gallery(p.path?.slice(1,-1)??p.ends.map(e=>e.shaft),p.depthM,p.id);
  }

  function check(part,adjoining){
    const p=part.polygon,z=part.depthM,top=part.topM??z,b=box(p),[x,y,u,v]=b;
    if(!district.contains([x-m,y-m,u-x+2*m,v-y+2*m]))return {reason:'boundary'};
    for(let i=0,j=p.length-1;i<p.length;j=i++)if(water(p[i],p[j]))return {reason:'water'};
    for(const q of bank)if(!apart(b,q.box,2*m)&&contact(p,q.p,2*m))return {reason:'river bank'};
    for(const q of barriers){
      if(top-q.z>=q.interval||q.top-z>=q.interval)continue;
      if(apart(b,q.box,q.r))continue;
      if(q.kind==='yard'&&adjoining?.includes(q.owner))continue;
      if((q.kind==='platform'||q.kind==='access')&&q.owner===part.stationId)continue;
      // The lead joins its own running rail at the stopping axis. Only the
      // terminal half-plane behind that exact joint is exempt.
      if(q.kind==='rail'&&q.owner===part.lineId){
        const [a,d]=part.origin,angle=part.outward;
        const c=Math.cos(angle),s=Math.sin(angle);
        const along=([x,y])=>(x-a)*c+(y-d)*s;
        if(!part.inbound&&q.p.every(v=>along(v)<1e-5))continue;
        if(part.inbound&&q.p.some(v=>sq(v,part.origin)<1e-8)){
          const far=q.p.find(v=>along(v)>0),end=(part.leadM+32)*m;
          if(far&&along(far)>end&&Math.abs((far[1]-d)*c-(far[0]-a)*s)<1e-5){
            // Only the physical switch is a shared track. A later return
            // to this centreline still constitutes an obstruction.
            if(!contact(p,[[a+c*end,d+s*end],far],q.r))continue;
          }
        }
      }
      if(contact(p,q.p,q.r))return {reason:q.kind,owner:q.owner};
    }
    if(part.tracks)for(const q of corridors){
      if(q.owner===part.lineId||q.owner===part.stationId)continue;
      if(top-q.z>=(q.kind==='well'?6:10)||q.top-z>=10||apart(b,q.box,q.r))continue;
      for(const {points} of part.tracks)for(let j=1;j<points.length;j++)
        if(overlap(points[j-1],points[j],q.a,q.b,q.r))return {reason:q.kind,owner:q.owner};
    }
    const projected=[];
    for(const block of view.around([x,y,u-x,v-y]))for(const lot of block.lots){
      const [a,c,w,h]=lot.rect;
      if(apart(b,[a,c,a+w,c+h],0)||!contact(p,rect(lot.rect),0))continue;
      if(top-4<foundationM(lot.spec.levels)+2)return {reason:'foundation',owner:lot.id};
      projected.push(lot.id);
    }
    return {projected};
  }
  function occupy(part){
    for(const t of part.tracks??[])reserve(t.points,part.depthM,part.lineId,10,'depot');
    obstacle('yard',part.polygon,part.depthM,1,part.id,false,part.topM);
  }
  return {check,occupy,access};
}
