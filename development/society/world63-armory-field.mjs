// Terrain comes from the host's authenticated position and pinned files.
// Keep the prepared surface off the serializable spot, signal and save.
import {streetRow} from '../../site/city2d-grid.js';
import {contains,overlaps} from '../../site/city2d-rebuild-block.js';
import {crossesWater,settlementStreets} from '../../site/city2d-rebuild-links.js';
import {projectileBlocker} from '../../site/city2d-geometry.js';
import {districtWindow} from '../../site/city2d-rebuild-world.js';
import {activeDamage,maxSurfaceDamage,maxShotMarks,surfaceConsequence,surfaceTrace} from '../../site/city2d-rebuild-damage.js';

export const mountedQuery=`SELECT p.room,p.x,p.y,p.alias,p.vehicle,json_extract(o.detail,'$.drive.style') AS driverStyle
 FROM society_presence p JOIN society_outfits o ON o.actor=p.actor
 WHERE p.actor=? AND p.seen>? AND p.vehicle=1 AND p.room='street'
   AND json_extract(o.detail,'$.style')=json_extract(o.detail,'$.drive.style')
   AND json_extract(o.detail,'$.drive.x')=p.x AND json_extract(o.detail,'$.drive.y')=p.y`;
const readers=new WeakMap(),surfaces=new WeakMap();
export function installArmoryMap(binding,get){
 if(binding&&typeof binding==='object'&&typeof get==='function')readers.set(binding,get);
}
const bridges=new WeakMap();
function roadsOf(district){
 if(!bridges.has(district))bridges.set(district,settlementStreets(district.footways));
 return bridges.get(district);
}
export function surveyField(original,districts,x,y){
 const box=[x-620,y-620,1240,1240];
 const blocks=districts.flatMap(d=>d.around(box));
 const lots=blocks.flatMap(b=>b.lots.filter(l=>overlaps(l.rect,box)));
 const roads=districts.map(roadsOf);
 const covered=(u,v)=>blocks.some(b=>contains(b.envelope,u,v));
 const footbridge=(u,v)=>{
  for(const path of roads){
   const deck=path.surface(Math.floor(u/840),streetRow(v));
   if(deck?.decks.some(d=>contains(d,u,v)))return 'bridge';
   if(deck?.wet.some(d=>contains(d,u,v)))return 'water';
  }
 };
 function material(u,v){
  const bridge=footbridge(u,v);
  if(bridge)return bridge;
  if(covered(u,v))return 'ground';
  const tile=original.at(u,v);
  if(tile?.avenue?.bridge&&tile.avenue.bridge.some?.(b=>Array.isArray(b)&&contains(b,u-tile.x,v-tile.y)))return 'bridge';
  if(tile?.water){
   const [a,b,w,h]=tile.water;
   if(w>0&&h>0&&((u-tile.x-a)/w)**2+((v-tile.y-b)/h)**2<=1)return 'water';
  }
  return crossesWater([u,v],[u,v])?'water':'ground';
 }
 function trace(dx,dy){
  if(![dx,dy].every(n=>Number.isFinite(n)&&Math.abs(n)<=512))throw Error('invalid game vector');
  const exact=surfaceTrace(lots,[x,y],[dx,dy]);
  const steps=Math.ceil(Math.hypot(dx,dy)/3);
  for(let j=1;j<=steps;j++){
   const along=j/steps;
   if(exact&&along>=exact.along)break;
   const u=x+dx*along,v=y+dy*along;
   if(covered(u,v)||footbridge(u,v))continue;
   const kind=projectileBlocker('street',u,v,original);
   if(kind)return {along,kind};
  }
  return exact??{along:1,kind:null};
 }
 return {lots,trace,material};
}
export async function prepareArmoryField(env,command,spot,required=false){
 if(!spot||spot.room!=='street'||command?.type!=='armory'||!['fire','throw','strike'].includes(command.op))return;
 const binding=env?.XL_MAP_296_ASSETS,get=readers.get(binding??env?.XILE_DB);
 if(!binding&&!get&&!required)return;
 if(!get||![spot.x,spot.y].every(n=>Number.isFinite(n)&&Math.abs(n)<1e8))throw Error('no signed game position');
 const {view,original}=await get();
 const ids=districtWindow(spot.x,spot.y);
 const districts=await Promise.all(ids.map(id=>view.district(id,view.pin)));
 surfaces.set(spot,surveyField(original,districts,spot.x,spot.y));
}
export const fieldWall=(spot,dx,dy)=>surfaces.get(spot)?.trace(dx,dy);
export function stopThrow(spot,landing){
 if(!landing)return landing;
 const dx=landing.x-spot.x,dy=landing.y-spot.y,hit=fieldWall(spot,dx,dy);
 if(!hit?.kind)return landing;
 return {...landing,x:spot.x+dx*hit.along,y:spot.y+dy*hit.along,blocked:hit.kind};
}
export function publicSurface(s){
 return activeDamage(s.combatSurface,s.now);
}
function record(s,p){
 const rows=publicSurface(s);
 if(rows.some(r=>r.id===p.id))return;
 const chip=p.kind==='chip',limit=chip?maxShotMarks:maxSurfaceDamage;
 // Frequent paint chips must not force larger persistent craters to expire.
 const same=rows.filter(q=>(q.kind==='chip')===chip);
 if(same.length>=limit){
  const drop=new Set(same.slice(0,same.length-limit+1).map(q=>q.id));
  s.combatSurface=rows.filter(q=>!drop.has(q.id));
 }else s.combatSurface=rows;
 s.combatSurface.push(p);
}
export function commitField(s,spot,event){
 if(!event||!['shot','throw','wreck'].includes(event.kind))return;
 // A hot magazine and a vehicle record are mutable. Only their immutable
 // artwork identity belongs in a public historic event.
 const item=event.item;
 if(item)event.item={model:item.model,finish:item.finish,trim:item.trim};
 const source=surfaces.get(spot);
 const u=event.x+event.dx,v=event.y+event.dy;
 const terrain=source?.material(u,v)??'ground';
 const surface=surfaceConsequence(event,{lots:source?.lots,terrain});
 if(!surface)return;
 record(s,surface);
 event.surface=surface;
}
