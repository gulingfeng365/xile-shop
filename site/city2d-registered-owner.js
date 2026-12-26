import {fleet,parseFleetPlate} from './city2d-fleet.js';
import {towns,address} from './city2d-jobs.js';

// Scope this projection to the signed-in player's own title or one dealer lot.
// Don't copy an account key into a vehicle, change a title or infer access.
export function registeredOwner(car,lotCity=null){
 if(!car||!Number.isSafeInteger(car.model)||!fleet[car.model])return null;
 const lot=lotCity!==null,city=lot?lotCity:car.city;
 if(!Number.isSafeInteger(city)||!towns[city]||parseFleetPlate(car.plate)?.city!==city)return null;
 if(car.legacyPlateUnknown||car.owner!=null||car.ownerId!=null)return null;
 const rental=car.rentedUntil!==undefined;
 if(rental&&(!Number.isSafeInteger(car.rentedUntil)||car.rentedUntil<=0||car.insuredUntil!==undefined))return null;
 if(lot&&(rental||!Number.isSafeInteger(car.listing)||car.listing<1||car.city!=null&&car.city!==city))return null;
 if(!lot&&car.listing!=null)return null;
 if(!rental&&(!Number.isSafeInteger(car.insuredUntil)||car.insuredUntil<=0))return null;
 if(lot)return {kind:'enterprise',dealerCity:city,city,role:'stock'};
 if(rental)return {kind:'enterprise',firm:city*12+8,city,role:'rental'};
 return {kind:'household',role:'own',city}
}

export function titleLabel(car,lotCity=null){
 const owner=registeredOwner(car,lotCity);
 if(!owner)return '车主待核验';
 if(owner.role==='own')return '车主 · 本人家庭';
 const company=owner.role==='stock'?towns[owner.city]+'汽车交易中心':address(owner.city,8).name;
 return '车主 · 企业 · '+company+(owner.role==='stock'?'（车行库存）':'（租用不转移所有权）')
}

// The actual renderer may request only incremental checkpoints. Arrival,
// connection, completion and unloading remain explicit authenticated actions.
export function rescueMotionPlan(board,style,pose,failedRevision){
 if(style!=='v-tow'||!Array.isArray(board)||![pose?.x,pose?.y].every(Number.isFinite))return null;
 const q=board.find(row=>row?.dispatch&&['claimed','enroute','pulling','hauling'].includes(row.stage));
 if(!q||!Number.isSafeInteger(q.revision)||![q.dispatch.last?.x,q.dispatch.last?.y].every(Number.isFinite))return null;
 const distance=Math.hypot(pose.x-q.dispatch.last.x,pose.y-q.dispatch.last.y);
 const pulling=q.stage==='pulling',hauling=q.stage==='hauling',threshold=pulling?20:hauling?200:400,limit=pulling?60:hauling?480:1200;
 const blocked=distance>limit||failedRevision===q.revision&&distance>8;
 const turn=!pulling&&Number.isFinite(pose.angle)&&Number.isFinite(q.dispatch.last.angle)&&Math.abs(Math.atan2(Math.sin(pose.angle-q.dispatch.last.angle),Math.cos(pose.angle-q.dispatch.last.angle)))>.12;
 return {q,distance,speedCap:pulling?45:hauling?150:Infinity,blocked,clearFailure:failedRevision===q.revision&&distance<=8,
  ...((distance>=threshold||turn&&distance>=20)&&distance<=limit&&!blocked?{op:q.stage==='pulling'?'pullRescue':q.stage==='hauling'?'haulCheckpoint':'rescueCheckpoint'}:{})}
}
