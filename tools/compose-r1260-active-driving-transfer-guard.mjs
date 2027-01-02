// Source-only exact active R1260 Worker composer. No deployment, no data writes.
import{createHash}from'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex'),check=(v,m)=>{if(!v)throw Error(m)};
export const pins=Object.freeze({
  "base": "d44dccdb13a77e8f47fb080a5bd90cb1a19df4393688ff5ca225027bf1d1ba7b",
  "candidate": "f9c1b8e34c2e203545c4815d5282063f4a2cea57a72d749e29c8a848861ed352",
  "baseLen": 5813319,
  "candidateLen": 5813533,
  "start": 2116495,
  "end": 2116724,
  "before": "1311d80cd3309a9527b2e10fb920b9ff1281d8917469ee01bf4760fa7397abef",
  "after": "252c17ade073e8874aa2326d51c1c0fb81c8b646f0b6e59699f3032218216ef2",
  "inverse": true
});
export const edit=Object.freeze({
  "start": 2116495,
  "end": 2116724,
  "before": "let A=!!i.rentedUntil;if(i.vehicleParking?.status===\"stopped\"&&[\"returnCar\",\"sellCar\"].includes(n.type)&&i.condition>0&&!_xileVehicleWater.wetVehicle(i)&&(i.rentedUntil??i.insuredUntil)>e.now)r(false,\"车辆仍在路边临停，请先驶入正式车位再办理还车或转让\");",
  "after": "let A=!!i.rentedUntil;if(i.vehicleParking?.status===\"driving\"&&[\"returnCar\",\"sellCar\"].includes(n.type)&&i.condition>0&&!_xileVehicleWater.wetVehicle(i)&&(i.rentedUntil??i.insuredUntil)>e.now)r(false,\"车辆仍处于正式登记驾驶状态，请按原停车流程完成后再办理还车或转让\");if(i.vehicleParking?.status===\"stopped\"&&[\"returnCar\",\"sellCar\"].includes(n.type)&&i.condition>0&&!_xileVehicleWater.wetVehicle(i)&&(i.rentedUntil??i.insuredUntil)>e.now)r(false,\"车辆仍在路边临停，请先驶入正式车位再办理还车或转让\");"
});
export function composeR1260BlockActiveDrivingTransfer(worker){
 check(typeof worker==='string'&&worker.length===pins.baseLen&&sha(worker)===pins.base,'actual R1260 Worker only');
 check(edit.start===pins.start&&edit.end===pins.end&&sha(edit.before)===pins.before&&sha(edit.after)===pins.after&&worker.slice(edit.start,edit.end)===edit.before&&worker.indexOf(edit.before)===edit.start&&worker.lastIndexOf(edit.before)===edit.start,'original exact unique source');
 const candidate=worker.slice(0,edit.start)+edit.after+worker.slice(edit.end);
 check(candidate.length===pins.candidateLen&&sha(candidate)===pins.candidate&&candidate.slice(0,edit.start)+edit.before+candidate.slice(edit.start+edit.after.length)===worker,'exact candidate inverse');
 return candidate;
}
