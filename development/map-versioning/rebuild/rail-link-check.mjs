// Inspect the actual signed geometry without invoking the optimizer or
// trusting its costs. Include every bent segment, including the historic
// doglegs used by the two village entrances.
import assert from 'node:assert/strict';
import {metre as m} from '../../../site/city2d-grid.js';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {clip} from '../../../site/city2d-rebuild-physics.js';
import {surface} from './land.mjs';
import {foundationM} from './rail-yard-site.mjs';
import {near,clash,rings} from './regional-clearance.mjs';

const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])/m;
const same=(p,q)=>gap(p,q)<1e-8;
const segments=path=>path.slice(1).map((p,i)=>[path[i],p]);
const point=p=>p?.length===2&&p.every(Number.isFinite);
const validPath=(path,id)=>{
  assert.ok(path.length<=18&&path.every(point),'invalid gallery path '+id);
  for(const [i,p] of path.entries()){
    assert.ok(!path.slice(i+1).some(q=>same(p,q)),'duplicate gallery corner '+id);
    if(!i||i===path.length-1)continue;
    const a=path[i-1],b=path[i+1];
    assert.ok(Math.abs((p[0]-a[0])*(b[1]-p[1])-(p[1]-a[1])*(b[0]-p[0]))>1e-8,
      'redundant or reversed gallery segment '+id);
  }
  const parts=segments(path);
  for(const [i,[a,b]] of parts.entries())assert.ok(
    !parts.slice(i+2).some(([c,d])=>clash(a,b,c,d,0)),'self-intersecting gallery '+id);
  const total=parts.reduce((n,[a,b])=>n+gap(a,b),0);
  assert.ok(total<=300&&gap(path[0],path.at(-1))>=8,'gallery length '+id);
  return {parts,total};
};

export function auditRailClearance(shard,{boundary,water},links){
  const area=surface(boundary),edges=rings(boundary).flatMap(segments),view=openDistrict(shard);
  const stations=new Map(),shafts=[],rail=[],built=[],exits=[],planned=[];
  const stats={hubs:0,secondary:0,corridors:0,bent:0,corners:0,metres:0,projectedBuildings:0};
  for(const l of shard.metro.lines){
    assert.equal(l.district,shard.district);
    if(l.depthM<22)for(const track of [l.track,l.returnTrack])if(track){
      for(const [a,b] of segments(track))rail.push({id:l.id,a,b});
    }
    for(const s of l.stations){
      assert.ok(!stations.has(s.id)&&point(s.shaft)&&s.depthM===l.depthM&&l.depthM>=18,
        'invalid interchange platform '+s.id);
      stations.set(s.id,{s,l});
      for(const g of [s,...s.exits??[]]){
        shafts.push({id:g.id,p:g.shaft,hub:g===s?s.hub:null});
        if(g.galleryDepthM==null||g.galleryDepthM>=18)continue;
        const start=g.access.findIndex(q=>same(q,g.shaft));
        assert.ok(start>=0,'missing second entrance shaft '+g.id);
        const path=g.access.slice(start,-1);
        shafts.push({id:s.id,p:path.at(-1),hub:s.hub});
        if(l.id.startsWith('xlr-through-')){
          assert.ok(g!==s&&g.galleryDepthM===12&&g.depthM===s.depthM&&
            same(path.at(-1),s.shaft)&&same(g.platform,s.platform),'misaligned second entrance '+g.id);
          exits.push({id:g.id,path,owners:[l.id],ends:[g,s]});
        }else{
          // Previously surveyed galleries may cross water on an approved
          // alignment. Reserve their real bends rather than their chord.
          built.push(...segments(path));
        }
      }
    }
  }
  for(const t of shard.passages??[]){
    for(const g of t.ends)shafts.push({id:g.id,p:g.shaft});
    if(Math.abs(t.depthM-12)<6)built.push(...segments(t.path.slice(1,-1)));
  }
  const visited=new Set();
  for(const {a,b,viaM,via=[]} of links){
    const x=stations.get(a),y=stations.get(b),id=a+' → '+b;
    assert.ok(x&&y&&x.l.id!==y.l.id&&viaM===12&&Array.isArray(via),'invalid transfer '+id);
    const key=JSON.stringify([a,b].sort());
    assert.ok(!visited.has(key),'duplicate transfer '+id);
    visited.add(key);
    if(x.s.hub&&x.s.hub===y.s.hub){
      assert.ok(!via.length&&same(x.s.shaft,y.s.shaft),'misaligned hub '+id);
      stats.hubs++;continue;
    }
    const path=[x.s.shaft,...via,y.s.shaft];
    planned.push({id,path,owners:[x.l.id,y.l.id],ends:[x.s,y.s]});
  }
  const parcels=new Set();
  function check({id,path,owners,ends},secondary){
    const {total,parts}=validPath(path,id);
    if(secondary)stats.secondary++;
    else{
      stats.corridors++;stats.metres+=total;
      if(path.length>2){stats.bent++;stats.corners+=path.length-2}
    }
    for(const [a,b] of parts){
      const [x,y]=a,[u,v]=b,r=2.5*m;
      const box=[Math.min(x,u)-r,Math.min(y,v)-r,Math.abs(u-x)+r*2,Math.abs(v-y)+r*2];
      for(const block of view.around(box))for(const lot of block.lots)if(clip(lot.rect,a,b,r)){
        assert.ok(foundationM(lot.spec.levels)+2+3<=12,'foundation '+lot.id+' enters '+id);
        parcels.add(lot.id);
      }
      assert.ok(area.contains([x-7*m,y-7*m,14*m,14*m])&&area.contains([u-7*m,v-7*m,14*m,14*m])&&
        !edges.some(([c,d])=>clash(a,b,c,d,7*m)),'district boundary '+id);
      const norm=Math.hypot(x-u,y-v),offset=k=>[k*(y-v)/norm*7*m,k*(u-x)/norm*7*m];
      const shift=(p,k)=>p.map((n,i)=>n+offset(k)[i]);
      assert.ok(!water(a,b)&&!water(shift(a,1),shift(b,1))&&!water(shift(a,-1),shift(b,-1))&&
        !water(shift(a,-1),shift(a,1))&&!water(shift(b,-1),shift(b,1)),'water crosses '+id);
      for(const well of shafts){
        if(ends.some(e=>(e.id===well.id||e.hub&&e.hub===well.hub)&&same(e.shaft,well.p)))continue;
        assert.ok(!near(well.p,a,b,7*m),'shaft '+well.id+' enters '+id);
      }
      assert.ok(!rail.some(t=>!owners.includes(t.id)&&clash(a,b,t.a,t.b,8*m)),'shallow rail enters '+id);
      assert.ok(!built.some(([p,q])=>clash(a,b,p,q,8*m)),'same-level passage enters '+id);
    }
    built.push(...parts);
  }
  for(const exit of exits)check(exit,true);
  for(const link of planned)check(link,false);
  stats.metres=Math.round(stats.metres*1000)/1000;
  stats.projectedBuildings=parcels.size;
  return stats;
}
