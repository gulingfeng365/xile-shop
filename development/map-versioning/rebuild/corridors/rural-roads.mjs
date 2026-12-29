// Geometric survey only. A graph edge grants neither a route nor title to a
// vehicle. Both directions share the same real pair of 3 m road lanes.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {readArtifact,put} from '../artifact.mjs';
import {hydrography,retainedWorld} from '../settlement-audit.mjs';
import {checkedGround} from '../station-reuse.mjs';
import {openDistrict} from '../../../../site/city2d-rebuild-district.js';
import {districtAtKm} from '../../../../site/city2d-district-infill-geography.js';
import {onRoad} from '../../../../site/city2d-streets.js';
import {streetX,streetY,lane} from '../../../../site/city2d-rebuild-block.js';
import {blockKey,across,deep,streetRow,metre,pixelsPerKm,national} from '../../../../site/city2d-grid.js';
import {approved,checked} from './evidence.mjs';

export const odDigest='28c9bc143281286af20c20ba9da6a97f589e0d3917284fa0717ee4c4a8ed73fa';
export function ruralSource(file){
  assert(national&&metre===24&&lane===72,'set CITY_NATIONAL=1');
  const a=readArtifact(join(import.meta.dirname,'..','rail-map'),approved);
  const od=checked(file,odDigest);
  assert.deepEqual(od.pin,approved);
  const rows=od.rows.filter(r=>r.kind==='rural');
  assert.equal(rows.length,3526);
  assert.equal(new Set(rows.map(r=>r.line)).size,3526);
  return {a,rows};
}
export const gridPoint=([x,y])=>[Math.floor(x/840),streetRow(y)];
export const junction=([i,j])=>[streetX(i),streetY(j)];
export const districtAt=([x,y])=>districtAtKm([x/pixelsPerKm,y/pixelsPerKm]);
const distance=([x,y],[u,v])=>Math.abs(x-u)+Math.abs(y-v);
export const orientation=([i,j],[u,v])=>i<u?0:j<v?1:i>u?2:j>v?3:null;
export const axes=[[1,0],[0,1],[-1,0],[0,-1]];

function arm(view,g,i,j,axis,p,q){
  const half=p.map((x,k)=>(x+q[k])/2);
  const x=view.at(half[0]-axis,half[1]+axis-1);
  const y=view.at(half[0]+axis,half[1]+1-axis);
  if(x&&y&&x.i===y.i&&x.j===y.j)return 'superblock';
  if(!(x||y||g.external(i,j,axis)))return 'closed-arm';
  return null;
}

// Use the same superblock/connector predicate as createStreetNetwork.
// There are no private turn rules on the pinned public districts. Check
// both shoulders on retained bent/clipped roads, as well as the complete
// straight lane centre segment against swept circular clearance. Corners,
// full-length hulls, parking and boarding are separate validation stages.
export function roadGrid(view,g,water){
  const edgeCache=new Map(),cells=new Map();
  function cell(p){
    const key=blockKey(...p);
    if(!cells.has(key))cells.set(key,districtAt(junction(p))===view.district);
    return cells.get(key);
  }
  function inspect(i,j,axis){
    const u=i+1-axis,v=j+axis,p=junction([i,j]),q=junction([u,v]);
    const fail=reason=>({width:0,reason});
    if(i<0||j<0||u>=across||v>=deep||!cell([i,j])||!cell([u,v]))return fail('boundary');
    if(water(p,q)&&!g.bridgeDeck(i,j,p,q)&&![g.lookup(i,j),g.lookup(u,v)]
      .some(({tile})=>tile?.avenue?.bridge||tile?.network?.bridge))return fail('unbridged-water');
    const error=arm(view,g,i,j,axis,p,q);
    if(error)return fail(error);
    const parts=[g.lookup(i,j),g.lookup(u,v)];
    const paths=[-1,1].map(d=>[p,q].map(([x,y])=>[x-axis*d*lane/2,y+(1-axis)*d*lane/2]));
    let reason='fixed-obstacle';
    for(const width of [30,26,20,18]){
      if(paths.some(([a,b])=>!g.clear(a,b,width)))continue;
      let paved=true;
      for(const {tile,changed,bounds} of parts){
        if(changed)continue;
        if(!tile||tile.lake||tile.roadWorks||tile.network?.tunnel){paved=false;break}
        if(!tile.avenue&&!tile.place?.bend&&!tile.network&&!tile.place?.promenade&&!tile.fourLane)continue;
        const lo=Math.max(p[axis],bounds[axis]),hi=Math.min(q[axis],bounds[axis]+bounds[axis+2]);
        for(let n=lo;n<hi&&paved;n+=12)for(const dir of [-1,1])for(const side of [-width,0,width]){
          const offset=dir*lane/2+side;
          if(!onRoad(tile,axis?p[0]+offset:n,axis?n:p[1]+offset)){paved=false;break}
        }
      }
      if(paved)return {width,reason:width===30?null:reason};
      reason='narrow-or-bent';
    }
    return fail(reason);
  }
  function edge(a,b){
    assert.equal(distance(a,b),1);
    const i=Math.min(a[0],b[0]),j=Math.min(a[1],b[1]),axis=+(a[0]===b[0]);
    const key=blockKey(i,j)*2+axis;
    if(!edgeCache.has(key))edgeCache.set(key,inspect(i,j,axis));
    return edgeCache.get(key);
  }
  return {edge,cell};
}

function heap(){
  const h=[];
  function put(item){
    let i=h.length;
    while(i>0){
      const n=(i-1)>>1;
      if(h[n].score<=item.score)break;
      h[i]=h[n];i=n;
    }
    h[i]=item;
  }
  function pop(){
    const q=h[0],last=h.pop();
    if(h.length){
      let i=0;
      for(;;){
        let c=i*2+1;
        if(c>=h.length)break;
        if(c+1<h.length&&h[c+1].score<h[c].score)c++;
        if(last.score<=h[c].score)break;
        h[i]=h[c];i=c;
      }
      h[i]=last;
    }
    return q;
  }
  return {put,pop};
}

// A bounded weighted A* gives feasible corridors, never a claim that
// failing the search proves nonexistence. Cost prefers long tangents.
// Generate the retained terrain lazily only for a popped grid edge.
export function roadPath(grid,from,to,{width=26,limit=512+distance(from,to)*5,allowed=()=>true}={}){
  const blocked={},visits=new Map(),q=heap();
  q.put({p:from,cost:0,score:0,dir:-1});
  let count=0,first;
  const failed=reason=>({reason,examined:count,blocked,...first&&{first}});
  for(let u=q.pop();u;u=q.pop()){
    const k=blockKey(...u.p);
    if(visits.has(k))continue;
    if(++count>limit)return failed('search-limit');
    if(u.prev){
      const e=grid.edge(u.prev.p,u.p);
      const reason=e.width<width?e.reason:!allowed(u.prev,u)?'excluded':null;
      if(reason){
        blocked[reason]=(blocked[reason]??0)+1;
        first??={from:u.prev.p,to:u.p,reason};
        continue;
      }
    }
    visits.set(k,u.cost);
    if(!distance(u.p,to)){
      let clearance=Infinity;
      for(let v=u;v;v=v.prev){
        if(v.prev)clearance=Math.min(clearance,grid.edge(v.prev.p,v.p).width);
      }
      const path=[];
      for(let v=u;v;v=v.prev)path.push(v.p);
      path.reverse();
      const turns=path.filter((p,k)=>k===0||k===path.length-1||
        orientation(path[k-1],p)!==orientation(p,path[k+1]));
      const length=turns.reduce((n,p,k)=>k?n+distance(junction(p),junction(turns[k-1])):0,0);
      return {turns,clearance,metres:length/metre,examined:count,blocked};
    }
    for(let d=0;d<4;d++){
      if(u.prev&&Math.abs(u.dir-d)===2)continue;
      const [dx,dy]=axes[d],p=[u.p[0]+dx,u.p[1]+dy];
      if(visits.has(blockKey(...p)))continue;
      const cost=u.cost+(d%2?30:35)+(u.prev&&u.dir!==d?42:0);
      const bound=35*Math.abs(p[0]-to[0])+30*Math.abs(p[1]-to[1]);
      q.put({p,cost,score:cost+1.4*bound,dir:d,prev:u});
    }
  }
  return failed('no-continuation');
}
export function surveyRow(grid,row){
  const [a,b]=row.stops.map(e=>gridPoint(e.point));
  const wide=roadPath(grid,a,b);
  const van=wide.reason?roadPath(grid,a,b,{width:18}):null;
  return {line:row.line,district:row.district,protected:!!row.protect.length,wide,...van&&{van}};
}
export function roadSummary(rows){
  const wide=rows.filter(r=>!r.wide.reason);
  const narrow=rows.filter(r=>r.van&&!r.van.reason);
  const failed=rows.filter(r=>r.van?.reason);
  const histogram={};
  for(const r of failed)for(const [k,v] of Object.entries(r.van.blocked))histogram[k]=(histogram[k]??0)+v;
  return {lines:rows.length,wide:wide.length,wideUnprotected:wide.filter(q=>!q.protected).length,
    narrow:narrow.length,unresolved:failed.length,interrupted:histogram,
    wideKm:Math.round(wide.reduce((n,r)=>n+r.wide.metres,0))/1000};
}
export function roadSurvey(src,{take=Infinity,skip=0,progress=()=>{}}={}){
  const {a,rows}=src,water=hydrography(),world=retainedWorld(a),out=[];
  for(const [district,list] of Map.groupBy(rows.slice(skip,skip+take),r=>r.district)){
    const view=openDistrict(a.district(district)),g=checkedGround(view,world,water);
    const grid=roadGrid(view,g,water);
    for(const row of list)out.push(surveyRow(grid,row));
    progress(out,district);
  }
  return {mode:'rural-road-connectivity',odDigest,pin:approved,rows:out,summary:roadSummary(out)};
}
if(import.meta.main){
  const [od,out,n,offset]=process.argv.slice(2);
  assert(out,'CITY_NATIONAL=1 node corridors/rural-roads.mjs OD OUT [LIMIT] [SKIP]');
  let next=0;
  const result=roadSurvey(ruralSource(od),{take:n?+n:Infinity,skip:offset?+offset:0,
    progress:(rows,district)=>{if(rows.length>=next){
      console.error(new Date().toISOString(),district,JSON.stringify(roadSummary(rows)));next=rows.length+100;
    }}});
  console.log(put(out,result),result.summary);
}
