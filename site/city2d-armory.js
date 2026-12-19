// Original fictional models. All lengths, timing and hit values are game units.
import {firearms,throwables,melee,armoredVehicles} from './city2d-gear-catalog.js';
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
const tankCannons=Object.fromEntries(Object.values(armoredVehicles).filter(item=>item.cannon).map(item=>[item.id,item]));
const catalogModels=Object.fromEntries(Object.values({...firearms,...throwables,...melee,...tankCannons}).filter(item=>item.id!=='fists').map(item=>[
 item.id,{name:item.name,family:item.category,cost:item.cost??0,parts:item.parts??1,range:item.range,delay:item.delay,impact:item.impact,ammo:item.ammo,class:item.class,kind:item.cannon?'firearm':item.kind}
]));
export const models={...legacyModels,...catalogModels};
export const legacyModelIds=Object.freeze(Object.keys(legacyModels));
export const finishes = ['原色','青瓷','莓果','金杏'];
export const market = {room:'street',x:160,y:200};
export const seconds = 50000;
export function nearMarket(spot){
 return spot?.room===market.room && Math.hypot(spot.x-market.x,spot.y-market.y)<=85;
}
export function officerAt(caseFile,now){
 const elapsed = Math.max(0,(now-caseFile.arrival)/seconds);
 const fraction = Math.min(1,elapsed/5);
 const dx=caseFile.target.x-caseFile.origin.x;
 const dy=caseFile.target.y-caseFile.origin.y;
 const distance=Math.hypot(dx,dy);
 const approach=fraction*Math.max(0,distance-23)/Math.max(1,distance);
 return {x:caseFile.origin.x+dx*approach,y:caseFile.origin.y+dy*approach};
}
export function throwRange(fitness=50){
 return 35+Math.min(100,Math.max(0,fitness))*1.7;
}
