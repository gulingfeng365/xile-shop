// The old generator owns roads, landmarks and unmodified operations. It
// must not recreate a relocated house or emit unallocated procedural units
// as the player visits old cells. Never mutate source tiles: migration and
// rollback still need the original boxes, doors and room keys.
import {streetFixtureBoxes,streetStops} from './city2d-geometry.js';

export const originalStation=id=>/^metro-\d+$/.test(id);
export const hallId=id=>originalStation(id)?'hall/'+id:id;
export const stationId=id=>'station/'+id;
export const stationDoor=id=>typeof id==='string'&&/^station\/metro-\d+$/.test(id)?id.slice(8):null;
export const hallName=lot=>lot.name+(lot.spec?.type==='airport'||lot.type==='airport'?'城市候机厅':'城市候车厅');
export const oldMarker=id=>'former/'+id;
export async function guideDestination(view,id,pin) {
  const key=stationDoor(id);
  if(!key)return view.locate(id,pin);
  const d=view.districtFor(key);
  if(!d)return null;
  const station=(await view.district(d,pin)).metro?.terminals?.find(t=>t.id===key);
  if(!station)return null;
  return {id,name:station.name,district:d,point:station.point,station:key};
}
const core=new Set(['home','school','bank','shop']);
const procedural=id=>/^road-\d+$/.test(id);
const sameBox=(b,tile,r)=>r&&Math.abs(b[0]+tile.x-r[0])<1e-6&&Math.abs(b[1]+tile.y-r[1])<1e-6&&
  Math.abs(b[2]-r[2])<1e-6&&Math.abs(b[3]-r[3])<1e-6;
export function nativeProjection(directory){
  let cache=new WeakMap();
  function retired(id,lot) {
    if(!id||originalStation(id)||lot?.terminal||lot?.site||lot?.firm!=null||lot?.rebuilt||lot?.closed)return false;
    if(directory.isLegacy(id))return true;
    // A developer-generated filler is not an allocated or leased home.
    // Actual holdings must have been included in the signed input first.
    return !!lot?.use&&procedural(id)&&!lot.officeCode&&lot.sector==null&&
      lot.schoolIndex==null&&lot.branch==null;
  }
  function project(tile){
    if(!tile||tile.rebuild)return tile;
    const prev=cache.get(tile);
    if(prev&&prev.stops===tile.stops&&prev.boxes===tile.boxes&&prev.lots===tile.lots)return prev.result;
    const removed=new Set(),stops={...tile.stops},footprints=[];
    let result=tile;
    if(!tile.key){
      // The historic four facades are part of the hand-drawn core and
      // still have physical walls. Their plaques point to their new doors.
      for(const id of core)if(directory.isLegacy(id)){
        const p=stops[id]??streetStops[id];
        delete stops[id];
        stops[oldMarker(id)]=[p[0],p[1],p[2]+'旧址','查找新址',p[4]];
      }
      result={...tile,stops,boxes:streetFixtureBoxes(tile)};
    }else{
      const lots=tile.lots.map(lot=>{
        const id=lot.plotId;
        if(!retired(id,lot))return lot;
        removed.add(id);
        if(stops[id]?.[4])footprints.push(stops[id][4]);
        // Some earlier source revisions omitted the marker after grading.
        if(lot.w>0&&lot.footprint>0)footprints.push([tile.x+lot.u-lot.w/2-9,tile.y+lot.v-lot.footprint,lot.w+18,lot.footprint+7]);
        delete stops[id];
        // Keep the slot for transit, road works and the original parcel
        // owner. A retired plot has no door, floors, roof or market units.
        const {u,v,w,h,footprint,terrain,variant,zone}=lot;
        return {u,v,w,h,footprint,terrain,variant,zone,id:lot.id,plotId:'retired/'+id,retired:true};
      });
      if(removed.size){
        const boxes=tile.boxes.filter(b=>!footprints.some(r=>sameBox(b,tile,r)));
        const towers=tile.towers?.filter(l=>!removed.has(l.plotId));
        const center=!!tile.center&&!lots[0]?.retired;
        result={...tile,center,stops,lots,boxes,towers};
      }
    }
    // Graded streets expose their taper and painted widths as hidden
    // descriptors. A spread alone silently turns a four-lane approach
    // into a constant-width road and can swallow the sidewalk.
    if(result!==tile)for(const key of Reflect.ownKeys(tile)){
      if(!Object.hasOwn(result,key))Object.defineProperty(result,key,Object.getOwnPropertyDescriptor(tile,key));
    }
    cache.set(tile,{stops:tile.stops,boxes:tile.boxes,lots:tile.lots,result});
    return result;
  }
  function streets(original) {
    return Object.assign(Object.create(original),{at:(x,y)=>project(original.at(x,y))});
  }
  function venues(source){
    // The roaming LRU writes to the source map. Its evictions may never
    // unmount an independent measured venue with the same permanent ID.
    return new class extends Map {
      get(id) {
        if(super.has(id))return super.get(id);
        const row=source.get(id);
        return retired(id,row)?undefined:row;
      }
      has(id){return this.get(id)!==undefined}
    }();
  }
  return Object.freeze({project,streets,venues,retired,invalidate(){cache=new WeakMap()}});
}
