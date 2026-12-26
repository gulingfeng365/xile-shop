import {blockCoords,streetTop} from './city2d-grid.js';
import {residentialUnits} from './city2d-residential-units.js';

// 旧租约只标楼栋。市集新挂牌的每户都要核对入口、楼层和房号。
export function matchesHomeAddress(address,record,floor){
 if(!address?.id||!Number.isSafeInteger(record?.city)||record.city!==address.city||
    !Number.isSafeInteger(floor)||floor<1)return false;
 if(!['door','home','floor','room'].some(k=>Object.hasOwn(record,k)))
  return floor===1&&Number.isSafeInteger(record.until);
 return record.door===address.id&&record.floor===floor&&record.room===floor+'01'&&
  record.home===address.id+'#'+record.room
}

// 与 home-market.housingAccess 一致，产权序号失配时不得回退到旧租约。
export function activeHousing(data){
 const title=data?.me?.homeTitle;
 if(!title)return data?.me?.lease;
 if(!Number.isSafeInteger(title.unit)||title.unit<0||!Number.isSafeInteger(title.serial)||title.serial<1||title.serial!==data.me.homeRevision)return null;
 return {...title,until:'owner-'+title.serial}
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

// 私人布局的落脚点可能与公共大厅柜台重合。确认布局后只在原入口恢复。
export function homeReturnFeet(saved,view,x,y){
 if(saved?.scene!=='indoor'||typeof saved.locationId!=='string'||!Number.isSafeInteger(saved.floor)||saved.floor<1||view?.snapshot?.canEdit!==true||
    saved.locationId+':'+saved.floor!==view.snapshot.unit||
    x!==view.stops?.exit?.[0]||y!==view.stops?.exit?.[1]||
    !Number.isFinite(saved.x)||!Number.isFinite(saved.y)||typeof view.canWalk!=='function'||!view.canWalk(saved.x,saved.y))return null;
 return [saved.x,saved.y]
}
export function corridorLabel(lot,floor){
 if(!lot||lot.use!=='residential')return '';
 const units=[...residentialUnits(lot)].filter(r=>r.floor===floor);
 if(!units.length)return '';
 return floor+'楼 · '+units.map(u=>u.room).join('、')+'室'
}
