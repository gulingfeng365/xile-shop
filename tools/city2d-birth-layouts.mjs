import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {wards,apartment} from '../site/city2d-atlas.js';
import {seats} from '../site/city2d-nation-data.js';
import {streetTop,national} from '../site/city2d-grid.js';
import {driveSurface} from '../site/city2d-drive-ground.js';
import {blocker} from '../site/city2d-geometry.js';

import {residentialUnits,residentialCapacity} from '../site/city2d-residential-units.js';
// The existing market lists unit one, not the entire building.
const marketHomes=new Set(wards.map((_,i)=>apartment(i).id));

function* originSites(world,index,seed=0){
 const area=wards[index];
 if(!area||!national)throw Error('出生点需要全国街区');
 for(let k=0;k<144;k++){
  const slot=(seed%144+k*37)%144;
  const i=area.i-6+slot%12,j=area.j-6+Math.floor(slot/12);
  const tile=world.at(i*840+420,streetTop(j)+280);
  if(!tile||tile.lake||tile.water||tile.avenue||tile.place?.area?.city!==area.city||
     tile.place?.area?.n!==area.n||tile.network?.tunnel)continue;
  for(const [door,point] of Object.entries(tile.stops||{})){
   const lot=tile.lots?.find(l=>l.plotId===door);
   if(!residentialCapacity(lot))continue;
   const reserved=marketHomes.has(door)?residentialUnits(lot).next().value?.home:null;
   const [u,v]=point;
   if(!Number.isFinite(u)||!Number.isFinite(v))continue;
   for(const distance of [24,40,56,72])for(const sign of [-1,1]){
    const x=Math.round(u)+sign*distance,y=Math.round(v);
    const safe=(a,b)=>world.at(a,b)===tile&&driveSurface(tile,a,b)==='sidewalk'&&!blocker('street',a,b,world,true);
    if(!safe(x,y)||!safe(x-8,y)||!safe(x+8,y)||!safe(x,y-6)||!safe(x,y+6))continue;
    let clear=true;
    for(let n=0;n<=distance;n+=2){
     const a=x+(u-x)*n/distance,b=y+(v-y)*n/distance;
     if(world.at(a,b)!==tile||blocker('street',a,b,world,true)||driveSurface(tile,a,b)==='paved'){clear=false;break}
    }
    if(clear)for(const unit of residentialUnits(lot,seed)){
     if(unit.home===reserved)continue;
     yield {x,y,city:area.city,ward:index,...unit,homeName:lot.name,i,j}
    }
   }
  }
 }
}
const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
const states=[...new Set(seats.map(s=>s.state))];
const plans=[],byShape=new Map();
const addresses=wards.map(({city},index)=>{
 const sites=originSites(w,index,index*97);
 const p=sites.next().value;
 if(!p||!/^road-\d+$/.test(p.door)||p.ward!==index)throw Error('bad ward '+index);
 const rooms=new Set([Number(p.room)]),offsets=new Set([0]);
 for(const q of sites){
  if(q.door!==p.door)break;
  if(q.y!==p.y)throw Error('inconsistent entrance');
  rooms.add(Number(q.room));offsets.add(q.x-p.x)
 }
 const key=JSON.stringify([[...rooms],[...offsets]]);
 if(!byShape.has(key)){byShape.set(key,plans.length);plans.push(JSON.parse(key))}
 return [states.indexOf(seats[city].state),city,Number(p.door.slice(5)),Number(p.room),p.x,p.y,byShape.get(key)]
});
console.log(JSON.stringify({addresses,plans}))
