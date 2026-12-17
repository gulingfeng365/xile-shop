import {national} from './city2d-grid.js';

// Existing 63-city prefab field and its verified walkable interaction patch.
// This is a game-only demo, not a land, construction or production entitlement.
export const outdoorFarmTrial=Object.freeze({
 id:'plot-ginkgo-1440',name:'室外小麦示范田',city:0,room:'street',x:7893290,y:8350986,
 minX:7893185,maxX:7893395,minY:8350937,maxY:8351048
});
export const indoorFarmTrialId='xile-demo-wheat-1';
export const indoorFarmTrialRoom='district-0-10:1';
const walk=spot=>spot&&!spot.vehicle&&Number.isFinite(spot.x)&&Number.isFinite(spot.y);
export function inOutdoorFarmTrial(spot){
 const f=outdoorFarmTrial;
 return national&&walk(spot)&&spot.room===f.room&&spot.x>=f.minX&&spot.x<=f.maxX&&spot.y>=f.minY&&spot.y<=f.maxY;
}
export function farmPresenceSite(spot){
 const f=outdoorFarmTrial;
 if(!walk(spot))return null;
 if(spot.room===indoorFarmTrialRoom)return indoorFarmTrialId;
 return national&&spot.room===f.room&&Math.abs(spot.x-f.x)<=720&&Math.abs(spot.y-f.y)<=720?f.id:null;
}
