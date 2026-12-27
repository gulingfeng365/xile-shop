import {ruralInteriorPlan} from './city2d-rural-interior.js?v=rural-layout-ruralIndependent572v1-ruralFeederTyped595v1';
// Read-only rural physical housing candidate. No ownership, tenancy or allocation writes.
import {blockKey,national} from './city2d-grid.js';
import {project,inland,roadTier} from './city2d-nation.js';
import {blocker} from './city2d-geometry.js';
import {onRoad,pedestrianRoadPlace} from './city2d-streets.js';
import {driveSurface} from './city2d-drive-ground.js';
import {residentialUnits} from './city2d-residential-units.js';
const kinds=new Set(['village','hamlet','dispersed']);
export const ruralHousingProfiles=Object.freeze({compact:Object.freeze({w:144,depth:132,h:85,levels:1}),family:Object.freeze({w:192,depth:160,h:94,levels:1}),spacious:Object.freeze({w:192,depth:160,h:148,levels:2})});
const overlap=(a,b)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const points=([x,y,w,h])=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
const axes={N:[0,-1],S:[0,1],E:[1,0],W:[-1,0]};
const portal=(l,f)=>f==='N'?[l.u,l.v-l.footprint-30]:f==='S'?[l.u,l.v+30]:f==='E'?[l.u+l.w/2+30,l.v-l.footprint/2]:[l.u-l.w/2-30,l.v-l.footprint/2];
const permitted=(t,s)=>national&&t?.key===blockKey(s.i,s.j)&&t.wilderness&&t.rural&&t.roadTier===0&&!t.water&&!t.lake&&!t.harbor&&!t.portBasin&&!t.terminal&&!t.avenue&&!t.network&&!t.roadWorks&&!t.busCourt&&!t.districtSettlement&&t.lots?.length===4&&t.lots.every(l=>!l.use&&!l.site&&!l.rebuilt&&!l.firm&&!l.officeCode);
export function candidateRuralHouseTile(original,spec,base,pointWithin){
 if(!spec||!kinds.has(spec.kind)||typeof spec.source!=='string'||typeof spec.district!=='string'||!Number.isSafeInteger(spec.i)||!Number.isSafeInteger(spec.j)||!permitted(original,spec)||typeof pointWithin!=='function')return null;
 const exact=(u,v)=>inland(...project(u,v))&&pointWithin(project(u,v),spec)===true;
 const t=Object.create(Object.getPrototypeOf(original),Object.getOwnPropertyDescriptors(original));
 t.lots=original.lots.map(l=>({...l}));t.boxes=original.boxes.map(b=>[...b]);t.trees=original.trees.map(p=>[...p]);t.stops={...original.stops};
 const localPoint=([u,v])=>[t.x+u,t.y+v],forward=([u,v],[a,b],d)=>[u+a*d,v+b*d];
 const view={w:base.w,h:base.h,top:base.top,at:(x,y)=>x>=t.x&&x<t.x+840&&y>=t.y&&y<t.y+560+t.dy?t:base.at(x,y)};
 const safe=p=>view.at(...p)===t&&exact(...p)&&pedestrianRoadPlace(t,...p)===null&&!onRoad(t,...p)&&!blocker('street',...p,view,true);
 const segment=(a,b)=>{const n=Math.max(1,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/2));for(let j=0;j<=n;j++)if(!safe([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n]))return false;return true};
 const receipts=[];
 const profile=spec.profile==null?null:ruralHousingProfiles[spec.profile];if(spec.profile!=null&&!profile)return null;
 for(const [slot,old] of original.lots.entries()){
  if(!/^road-\d+$/.test(old.plotId)||old.plotId!=='road-'+(original.key*4+slot)||base.venues.has(old.plotId))continue;
  const l={...old,w:profile?.w??112,footprint:profile?.depth??104,h:profile?.h??85,levels:profile?.levels??1,units:1,use:'residential',name:spec.name+'·地籍'+original.key+'-'+(slot+1)+'号民居',terrain:old.terrain};
  const box=[l.u-l.w/2-9,l.v-l.footprint,l.w+18,l.footprint+7];
  if(box[0]<18||box[1]<18||box[0]+box[2]>822||box[1]+box[3]>542+t.dy||!points(box).every(p=>exact(...localPoint(p)))||t.boxes.some(b=>overlap(box,b))||t.streetLights?.some(q=>overlap(box,q.base)))continue;
  let valid=true;for(let u=box[0];u<=box[0]+box[2];u+=6)for(let v=box[1];v<=box[1]+box[3];v+=6)if(onRoad(t,t.x+u,t.y+v))valid=false;
  if(!valid||!points(box).every(p=>!onRoad(t,...localPoint(p))))continue;
  t.boxes.push(box);let result;
  for(const f of ['N','S','E','W']){
   const a=localPoint(portal(l,f)),axis=axes[f];if(!safe(a)||!safe(forward(a,axis,24)))continue;
   // A real dry shoulder reached on foot without crossing traffic or fixture.
   const candidates=[];for(let d=24;d<=216;d+=8)for(const off of [0,-16,16,-32,32]){const q=forward(forward(a,axis,d),[-axis[1],axis[0]],off);if(driveSurface(t,...q)==='sidewalk'&&safe(q))candidates.push(q)}
   const b=candidates.find(q=>segment(a,q));if(!b)continue;
   result={f,a,b};break
  }
  if(!result){t.boxes.pop();continue}
  l.facing=result.f;l.ruralSettlement=spec.source;l.verifiedApproach=result.b;l.residentialRegistrationPending=true;l.ruralSleepingCapacity=Number(l.plotId.slice(5))%2?2:1;l.ruralRoomCount=2;if(profile){l.ruralHousingProfile=spec.profile;l.ruralFootprintM2=l.w*l.footprint/576;l.ruralGrossAreaM2=l.ruralFootprintM2*l.levels;l.ruralHouseholdFloors=Array.from({length:l.levels},(_,i)=>i+1);const plans=l.ruralHouseholdFloors.map(f=>ruralInteriorPlan(l,f));if(plans.some(p=>!p)){t.boxes.pop();continue}l.ruralSleepingCapacity=plans.reduce((n,p)=>n+p.sleepingCapacity,0);l.ruralRoomCount=plans.reduce((n,p)=>n+p.roomCount,0);l.ruralCapacityPendingInteriorVerification=false;}
  t.lots[slot]=l;t.stops[l.plotId]=[...result.a,l.name,'进入'+l.name,[t.x+box[0],t.y+box[1],box[2],box[3]]];
  const units=[...residentialUnits(l)];if(units.length!==1||units[0].room!=='101')throw Error('invalid independent rural house');
  receipts.push({door:l.plotId,home:units[0].home,floor:1,room:'101',doorPoint:result.a,landing:result.b,footprint:points(box).map(localPoint),kind:spec.kind,settlement:spec.source,district:spec.district,name:l.name,...(profile?{profile:spec.profile,footprintM2:l.ruralFootprintM2,grossAreaM2:l.ruralGrossAreaM2,storeys:l.levels,oneHouseholdAllFloors:true,actualBedPlaces:l.ruralSleepingCapacity,actualRooms:l.ruralRoomCount}: {})});
 }
 if(!receipts.length)return null;
 // Keep country road shape/rules and old stops intact, no magic paved roads.
 if(!original.lots.every((l,i)=>!l.use||eq(l,t.lots[i]))||!Object.entries(original.stops).every(([k,v])=>eq(v,t.stops[k])))throw Error('existing map modified');
 t.ruralHousingCandidate={source:spec.source,kind:spec.kind,district:spec.district,rightsAssigned:false,receipts};
 return t
}
