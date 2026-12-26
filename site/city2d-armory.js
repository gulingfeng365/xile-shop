// Original fictional models. All lengths, timing and hit values are game units.
import {firearms,throwables,melee} from './city2d-gear-catalog.js';
const legacyModels = {
 comet: {name:'彗星', family:'制式', cost:320, parts:2, range:192, delay:.75, impact:8},
 flare: {name:'晚霞', family:'制式', cost:460, parts:3, range:178, delay:.75, impact:12},
 shuttle: {name:'银梭', family:'制式', cost:520, parts:4, range:214, delay:.61, impact:8},
 osprey: {name:'海隼', family:'制式', cost:690, parts:5, range:235, delay:.78, impact:11},
 owl: {name:'雪鸮', family:'制式', cost:760, parts:6, range:235, delay:1.05, impact:13},
 meteor: {name:'坠星', family:'制式', cost:880, parts:7, range:185, delay:1.15, impact:15},
 rivet: {name:'铆钉', family:'土制', cost:110, parts:1, range:134, delay:.82, impact:6},
 elm: {name:'榆木', family:'土制', cost:190, parts:2, range:149, delay:1.02, impact:9},
 copper: {name:'赤铜', family:'土制', cost:245, parts:3, range:165, delay:.88, impact:9},
 ferry: {name:'旧渡', family:'土制', cost:305, parts:4, range:181, delay:1.12, impact:11}
};
const catalogModels=Object.fromEntries(Object.values({...firearms,...throwables,...melee}).filter(item=>item.id!=='fists').map(item=>[
 item.id,{name:item.name,family:item.category,cost:item.cost??0,parts:item.parts??1,range:item.range,delay:item.delay,impact:item.impact,ammo:item.ammo,class:item.class,kind:item.kind}
]));
export const models={...legacyModels,...catalogModels};
export const legacyModelIds=Object.freeze(Object.keys(legacyModels));
export const finishes = ['原色','青瓷','莓果','金杏'];
export const market = {room:'street',x:160,y:200};
export const seconds = 50000;
export function nearMarket(spot){
 return spot?.room===market.room && Math.hypot(spot.x-market.x,spot.y-market.y)<=85;
}
// Outdoor units are 24 per metre. Jog a bit slower than a healthy player run.
export const POLICE_PURSUIT_SPEED=72;
export const POLICE_HOLD_STANDOFF=28;
export const POLICE_ARMED_STANDOFF=92;
export const SURRENDER_RANGE=96;
export function policeStandoff(caseFile){
 return (caseFile?.level||1)>=2?POLICE_ARMED_STANDOFF:POLICE_HOLD_STANDOFF;
}
export function policeChaseDest(caseFile,from=caseFile?.chaseFrom||caseFile?.origin){
 const target=caseFile?.target;
 if(!target||!from)return target||from||{x:0,y:0};
 const standoff=policeStandoff(caseFile);
 const dx=from.x-target.x,dy=from.y-target.y,distance=Math.hypot(dx,dy);
 if(distance<1)return {x:target.x+standoff,y:target.y};
 return {x:target.x+dx/distance*standoff,y:target.y+dy/distance*standoff};
}
export function officerAt(caseFile,now){
 const from=caseFile?.chaseFrom||caseFile?.origin;
 const fromAt=Number.isFinite(caseFile?.chaseAt)?caseFile.chaseAt:caseFile?.arrival;
 if(!from||!caseFile?.target)return {x:from?.x??caseFile?.origin?.x??0,y:from?.y??caseFile?.origin?.y??0};
 const dest=policeChaseDest(caseFile,from);
 const elapsed=Math.max(0,(now-(fromAt??now))/seconds);
 const dx=dest.x-from.x,dy=dest.y-from.y,distance=Math.hypot(dx,dy);
 const travel=Math.min(distance,elapsed*POLICE_PURSUIT_SPEED);
 const approach=distance>0?travel/distance:0;
 return {x:from.x+dx*approach,y:from.y+dy*approach};
}
export function nearestPoliceDistance(caseFile,now,spot,units=[]){
 const poses=[officerAt(caseFile,now),caseFile?.leadOfficer,...(units||caseFile?.units||[])]
  .filter(pose=>pose&&Number.isFinite(pose.x)&&Number.isFinite(pose.y)&&!pose.cruiser);
 if(!spot||!poses.length)return Infinity;
 return Math.min(...poses.map(pose=>Math.hypot(pose.x-spot.x,pose.y-spot.y)));
}
export function throwRange(fitness=50){
 return 35+Math.min(100,Math.max(0,fitness))*1.7;
}
