// CITY_NATIONAL=1 node development/map-versioning/rebuild/settlement-gates.mjs PRIOR CANDIDATE
// For an access-only revision, every original building, bay and entrance
// must stay fixed. Test all neighbouring doors, not just a line's anchor.
import {isDeepStrictEqual as same} from 'node:util';
import {readBlock,openDistrict} from '../../../site/city2d-rebuild-district.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {blockClear} from '../../../site/city2d-rebuild-physics.js';
import {routeMetres,unitId} from '../../../site/city2d-map-contract.js';
import {readArtifact} from './artifact.mjs';
import {inspectDwelling} from './housing-spaces.mjs';
import {walkHome} from './housing-walk.mjs';

const check=(ok,message)=>{if(!ok)throw Error(message)};

export function verifyGateBlock(old,block,view,ground,proofs=new Map()){
  const stats={lifts:0,lots:0,bays:0,housing:0,changes:0,walks:0,maxM:0};
  check(same(old.lots,block.lots)&&same(old.envelope,block.envelope),'moved building or parking space');
  const retained=old.stations??[],all=block.stations??[];
  check(retained.every(t=>all.some(k=>same(k,t))),'removed or moved prior gate');
  const extra=all.filter(t=>!retained.some(k=>same(k,t)));
  stats.lifts=extra.length;
  for(const gate of extra)
    check(ground.clear(gate.point)&&!ground.clear(gate.shaft),'invalid lift entrance');
  for(const lot of block.lots){
    stats.lots++;stats.bays+=lot.bays.length;
    check(blockClear(block,lot.point,lot.sidewalk)&&ground.clear(lot.sidewalk,lot.point),'blocked approach');
    if(lot.spec.kind==='housing'){
      const key=JSON.stringify(lot.spec);
      if(!proofs.has(key))proofs.set(key,inspectDwelling(lot.spec));
      const flat=proofs.get(key).units.at(-1);
      const home=flat.room===null?lot.id:unitId(lot.id,flat.room);
      const path=walkHome(view,{door:lot.id,home,flat,members:flat.beds});
      stats.housing++;stats.changes+=path.changes;
    }
    for(const gate of extra){
      for(const [from,to] of [[lot.point,gate.point],[gate.point,lot.point]]){
        const path=ground.walk(from,to,{limit:5000});
        check(path&&path.distanceM===routeMetres(path.points)&&
          path.points.every((p,i)=>!i||ground.clear(path.points[i-1],p)),
          'blocked street access '+lot.id+' '+gate.id);
        stats.walks++;stats.maxM=Math.max(stats.maxM,path.distanceM);
      }
    }
  }
  return stats;
}

export function verifyAddedGates(previous,candidate){
  const a=readArtifact(previous),b=readArtifact(candidate),proofs=new Map();
  const result={previous:a.pin.revision,candidate:b.pin.revision,districts:0,blocks:0};
  check(same(a.manifest.directory,b.manifest.directory),'changed address directory');
  for(const source of a.manifest.districts){
    const id=source.id,target=b.manifest.districts.find(r=>r.id===id);
    if(source.digest===target.digest)continue;
    const before=a.district(id),after=b.district(id);
    const view=openDistrict(after),ground=streetGround(view);
    check(['specs','legacy','footways','passages'].every(k=>same(before[k],after[k]))&&
      before.places.length===after.places.length,'changes outside access revision '+id);
    result.districts++;
    for(const [i,place] of after.places.entries()){
      const prev=before.places[i];
      check(prev.id===place.id&&prev.blocks.length===place.blocks.length,'changed settlement '+place.id);
      for(const [j,r] of place.blocks.entries()){
        const p=prev.blocks[j];
        check(same(r.slice(0,8),p.slice(0,8))&&(r[8]??0)===(p[8]??0),'changed block '+place.id);
        if(same(r[9],p[9]))continue;
        const stats=verifyGateBlock(readBlock(before,prev,p),readBlock(after,place,r),view,ground,proofs);
        result.blocks++;
        for(const [key,n] of Object.entries(stats))
          result[key]=key==='maxM'?Math.max(n,result[key]??0):n+(result[key]??0);
      }
    }
  }
  return result;
}

if(import.meta.main)console.log(JSON.stringify(verifyAddedGates(process.argv[2],process.argv[3])));
