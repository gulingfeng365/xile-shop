// Offline controller replay. A per-unit scope is supplied only on the
// isolated visit so a successful walk cannot unlock any real apartment.
import {metre} from '../../../site/city2d-grid.js';
import {toFloor} from '../../../site/city2d-rebuild-block.js';
import {blockClear,floorClear} from '../../../site/city2d-rebuild-physics.js';
import {createFloorVisit} from '../../../site/city2d-rebuild-floor.js';
import {unitId} from '../../../site/city2d-map-contract.js';
import {walk} from './interior-visit-audit.mjs';

const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const equals=(a,b)=>a[0]===b[0]&&a[1]===b[1];

export function walkHome(view,{door,home,flat,members}){
  const lot=view.locate(door),spec=lot?.spec;
  check(spec?.kind==='housing'&&home===(flat.room===null?door:unitId(door,flat.room))&&
    Number.isInteger(members)&&members>0&&members<=flat.beds,'invalid dwelling demand');
  const block=view.at(...lot.point),mid=spec.frontage/2;
  check(blockClear(block,lot.sidewalk,lot.point)&&blockClear(block,lot.point,lot.sidewalk)&&
    equals(toFloor(lot,lot.point),[mid,spec.depth+metre])&&
    equals(toFloor(lot,lot.threshold),[mid,spec.depth]),'misplaced dwelling door');
  const visit=createFloorVisit({lot,visibleUnits:[flat.room??'home']});
  const entrance=visit?.pose().plan;
  check(entrance&&visit.near()?.kind==='exit'&&equals(entrance.entry,[mid,spec.depth-metre])&&
    floorClear(spec,entrance,entrance.entry,[mid,spec.depth-8]),'blocked residential entrance');
  let segments=0,rooms=0,beds=0,changes=0;
  function go(level){
    if(visit.pose().level===level)return;
    segments+=walk(visit,visit.pose().plan.core);
    check(visit.near()?.kind==='stairs'&&visit.change(level),'unreachable dwelling floor');
    changes++;
  }
  const floors=spec.type==='detached'&&spec.levels===2?[1,2]:[flat.floor];
  for(const n of floors){
    go(n);
    const plan=visit.pose().plan;
    if(n===flat.floor){
      const u=plan.units[0];
      check(plan.units.length===1&&u.room===flat.room&&u.floor===n&&u.slot===flat.slot,
        'private address did not resolve');
      segments+=walk(visit,u.entry);
      const guest=createFloorVisit({lot,level:n});
      check(spec.type==='detached'?!guest:guest&&!guest.planTo(...u.entry),'unlocked private home');
    }else check(!plan.units.length,'duplicate upper-storey address');
    for(const q of plan.rooms)if(!q.common){
      check(q.unit===flat.room,'unrelated dwelling visible');
      segments+=walk(visit,q.point);
      rooms++;
    }
    for(const {level,point} of flat.bedside)if(level===n){
      segments+=walk(visit,point);
      beds++;
    }
  }
  go(1);
  segments+=walk(visit,entrance.entry);
  check(visit.near()?.kind==='exit'&&rooms>=4&&beds===flat.beds,'incomplete home visit');
  return {walks:1,segments,rooms,beds,changes};
}
