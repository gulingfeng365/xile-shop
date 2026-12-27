import {delayAt,gatheringSite,identity,routinePhase} from '../../site/city2d-routine.js';
import {localDay} from '../../site/city2d-leisure.js';
import {pilotMap} from './world63-city-scene.mjs';
import {offer,recordSale} from './world63-city-business.mjs';

// Only preview.mjs can mark its in-memory SQLite environment. Never infer
// authority from an HTTP field, a public roster or a client's coordinates.
export const memoryCityLife=Symbol('city-life-memory-preview');

export function reservedSeats(s,d,v,at){
 const seats=new Set();
 for(const pass of v.passes??[])if(pass.until>at)seats.add(pass.seat);
 for(let index=d.city*60;index<d.city*60+60;index++){
  const n=s.npcs[index],m=n.plan?.meeting,b=n.phone?.booking;
  if(m?.plot!==v.plot||!(b?.expires>at)||!['accepted','visited'].includes(b.status))continue;
  const p=identity('civic-'+index);
  if(p&&routinePhase(p,at,delayAt(s.routines?.[p.id],at)).index<6)seats.add(m.seat);
 }
 return seats;
}

// Presence is an additional proximity check for this trial. Its location
// never selects the payer, amount, shop operator, entitlement or ticket.
export function atDoor(map,d,v,spot){
 if(!spot||spot.vehicle||![spot.x,spot.y].every(Number.isSafeInteger))return false;
 const site=gatheringSite(map,d.city,v.block);
 if(site?.plot!==v.plot)return false;
 if(spot.room===v.plot+':1')return true;
 if(spot.room!=='street')return false;
 const door=map.at(spot.x,spot.y)?.stops?.[v.plot];
 return !!door&&Math.hypot(door[0]-spot.x,door[1]-spot.y)<=95;
}

export function visitToday(p,plot,at){
 return p?.cityVisits?.find(q=>q.plot===plot&&localDay(q.at)===localDay(at));
}

export function visitVenue(s,p,a,spot,quote,check){
 check(Number.isInteger(a.city)&&a.op==='visit'&&a.firm===undefined,'请选择本市门面');
 const d=s.cityLife.districts[a.city];
 const v=d?.venues.find(q=>q.plot===a.plot);
 check(v,'请选择本市门面');
 check(!p.tram&&atDoor(pilotMap(s),d,v,spot),'请步行到门口，等位置同步后再试');
 check(!visitToday(p,v.plot,s.now),'今天已经来过这里了');
 const sale=offer(s,v,s.now,quote,1);
 check(sale&&a.licence===v.contract.licence&&a.price===sale.price,'营业状态或报价已变化，请刷新');
 const seats=reservedSeats(s,d,v,s.now);
 let seat=0;
 while(seats.has(seat))seat++;
 check(seat<v.capacity,'暂时满座，等街坊离开后再来');
 check(recordSale(s,d,v,s.now,sale,1),'金额异常，未办理');
 const until=s.now+30*60000;
 v.passes=[...(v.passes??[]).filter(q=>q.until>s.now),{seat,until}];
 const receipt={plot:v.plot,place:v.name,licence:v.contract.licence,at:s.now,price:sale.price};
 p.cityVisits=[receipt,...(p.cityVisits??[]).filter(q=>localDay(q.at)===localDay(s.now))];
 p.energy=Math.min(100,p.energy+(v.kind==='餐厅'?16:5));
 return [-sale.price,v.name+' · '+(sale.price?'已付 '+sale.price+' 元':'免费入场')];
}
