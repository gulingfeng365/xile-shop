import {blockCoords,streetTop} from './city2d-grid.js';
import {residentialUnits} from './city2d-residential-units.js';
import {wards,apartment} from './city2d-atlas.js';
import {homeLeaseTiming,homeLeaseTimingText} from './city2d-world-calendar.js';

// The pre-market lease only named a building. Listings issued since then
// identify one particular door, floor and room, including in high rises.
export function matchesHomeAddress(address,record,floor){
 if(!address?.id||!Number.isSafeInteger(record?.city)||record.city!==address.city||
    !Number.isSafeInteger(floor)||floor<1)return false;
 if(!['door','home','floor','room'].some(k=>Object.hasOwn(record,k)))
  return floor===1&&Number.isSafeInteger(record.until);
 return record.door===address.id&&record.floor===floor&&record.room===floor+'01'&&
  record.home===address.id+'#'+record.room
}

// Keep the UI's address test in step with home-market.housingAccess. A
// mismatched title cannot be replaced with a stale lease from this snapshot.
export function activeHousing(data){
 const title=data?.me?.homeTitle;
 if(!title)return data?.me?.lease;
 if(!Number.isSafeInteger(title.serial)||title.serial<1||title.serial!==data.me.homeRevision)return null;
 return {...title,until:'owner-'+title.serial}
}

// Only direct players to the existing market. Quotes, availability and
// confirmation always come from the society panel, never from this sign.
export function housingNotice(lot,floor,data){
 if(lot?.use!=='residential'||lot.closed||lot.site||!data?.me)return null;
 const unit=wards.findIndex((_,i)=>apartment(i).id===lot.plotId);
 if(unit<0)return null;
 const address=apartment(unit),record=activeHousing(data),level=record?.floor??1;
 const notice={city:address.city,line:address.name+' · 在市集的公寓交易栏查看本市租售。'};
 if(record?.unit!==unit||!matchesHomeAddress(address,record,level))return notice;
 const timing=data.me.homeTitle?null:homeLeaseTiming(data);
 const live=!!data.me.homeTitle||timing?.active;
 notice.line=address.name+' · '+(record.room?level+' 楼 '+record.room+' 室':'原租约一楼入口')+
  '\n'+(data.me.homeTitle?'自有住房':homeLeaseTimingText(timing));
 if(live&&level>floor)notice.up=level;
 return notice
}

// Only ordinary residential corridors. Neither a train nor a private room
// can be restored from a browser-supplied place identifier.
export function restoreResidentialLot(world,pose){
 if(typeof pose?.locationId!=='string')return null;
 const m=/^road-(0|[1-9]\d*)$/.exec(pose.locationId);
 if(!m||pose.scene!=='indoor'||!Number.isSafeInteger(pose.floor)||pose.floor<1)return null;
 const id=Number(m[1]);
 if(!Number.isSafeInteger(id))return null;
 const cell=blockCoords(Math.floor(id/4));
 if(!cell)return null;
 const tile=world.at(cell.i*840+420,streetTop(cell.j)+280);
 if(tile?.key!==Math.floor(id/4))return null;
 const lot=tile.lots?.find(l=>l.plotId===pose.locationId),door=tile.stops?.[pose.locationId];
 if(!lot||lot.closed||lot.site||lot.use!=='residential'||!Number.isFinite(door?.[0])||!Number.isFinite(door[1]))return null;
 if(world.venues.get(lot.plotId)!==lot)return null;
 const limit=lot.tower?.floors??lot.levels;
 return Number.isSafeInteger(limit)&&pose.floor<=limit?lot:null
}

// A valid foot position in a separately confirmed layout can collide with
// a public lobby counter. Restore it only at the unchanged arrival point.
export function homeReturnFeet(saved,view,x,y){
 if(saved?.scene!=='indoor'||!Number.isSafeInteger(saved.floor)||!view?.snapshot?.canEdit||
    saved.locationId+':'+saved.floor!==view.snapshot.unit||
    x!==view.stops.exit[0]||y!==view.stops.exit[1]||
    !Number.isFinite(saved.x)||!Number.isFinite(saved.y)||!view.canWalk(saved.x,saved.y))return null;
 return [saved.x,saved.y]
}
export function corridorLabel(lot,floor){
 if(!lot||lot.use!=='residential')return '';
 const units=[...residentialUnits(lot)].filter(r=>r.floor===floor);
 if(!units.length)return '';
 return floor+'楼 · '+units.map(u=>u.room).join('、')+'室'
}
