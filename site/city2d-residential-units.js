// Matches city-lab-engine.mjs. Keep street entrance, floor and unit distinct.
import {floorLabel} from './city2d-towers.js';
export function dwellingFloors(lot){
 if(lot?.measuredUnits)return [...new Set(lot.measuredUnits.map(u=>u.floor))];
 const levels=lot.tower?.floors??lot.residentialFloors??lot.levels;
 if(!Number.isSafeInteger(levels)||levels<1||levels>999)return [];
 const floors=Array.from({length:levels},(_,i)=>i+1);
 if(!lot.tower)return floors;
 return floors.filter(n=>n>2&&n<levels&&floorLabel(lot,n)!=='空中花园')
}
export function residentialCapacity(lot,floors=dwellingFloors(lot??{})){
 if(lot?.use!=='residential'||lot.site||lot.closed||lot.firm!=null||
    lot.branch!=null||!lot.plotId||/民宿|旅馆|酒店/.test(lot.name))return 0;
 const levels=floors.length;
 const count=(lot.tower?lot.tower.units:lot.units)??levels*4;
 return Number.isSafeInteger(count)&&count>=0&&count<=levels*4?count:0
}
export function residence(door,floor,slot){
 if(typeof door!=='string'||!door||!Number.isSafeInteger(floor)||floor<1||
    !Number.isInteger(slot)||slot<1||slot>4)throw Error('住宅门牌无效');
 const room=String(floor)+'0'+slot;
 return {door,floor,room,home:door+'#'+room}
}
export function* residentialUnits(lot,seed=0){
 const floors=dwellingFloors(lot);
 const capacity=residentialCapacity(lot,floors);
 for(let n=0;n<capacity;n++){
  const k=(seed%capacity+n)%capacity;
  const measured=lot.measuredUnits?.[k];
  if(measured){
   const {floor,room}=measured;
   yield {door:lot.plotId,floor,room,home:room==null?lot.plotId:lot.plotId+'#'+room,capacity};
  }else yield {...residence(lot.plotId,floors[Math.floor(k/4)],1+k%4),capacity}
 }
}
