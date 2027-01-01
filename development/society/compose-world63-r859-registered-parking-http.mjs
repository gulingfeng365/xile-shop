// R859 exact original registered parking and movement candidate. Source only.
import {createHash} from 'node:crypto';
import {replaceRegisteredParkingCASAnchors} from './compose-world63-r857-registered-parking-cas.mjs';
export const R859_PARENT='bd3349ee61b6cfdf0a561644d71c8aa9a5a808c6ebb9712708ad405555d8ea04';
const sha=s=>createHash('sha256').update(s).digest('hex');
export function composeRegisteredParkingHTTP(host,expected=R859_PARENT){
 if(sha(host)!==expected)throw Error('wrong verified formal Worker');
 const edits=[],one=(s,a,b)=>{if(s.split(a).length!==2)throw Error('nonunique registered HTTP anchor');edits.push([a,b]);return s.replace(a,()=>b)};
 let s=replaceRegisteredParkingCASAnchors(host,edits);
 const raw='  if(motion)m.registeredMotion=motion;';
 s=one(s,raw,'  if(d&&n.parkingDriving===!0&&!_xileVehicleWater.permittedWaterPose(title,m.style,{x:a,y:A,angle:m.angle})&&(!motion||motion.seen!==r||motion.pose?.x!==a||motion.pose?.y!==A||motion.pose?.angle!==m.angle))throw new d0("登记车辆移动未通过实际道路与位置校验，未保存本次位置");\n'+raw);
 s=one(s,'if(xileFormalParking)await _xlRegisteredParkingCAS.leave(e,t);','if(xileFormalParking){try{await _xlRegisteredParkingCAS.leave(e,t)}catch(err){if(/NOT NULL constraint failed: society_presence\\.seen/.test(String(err?.message)))throw new d0("登记车辆状态或区域同步已变化，请稍后重试");throw err}}');
 s=one(s,'h=await _xlRegisteredParkingCAS.write(e,t,c,{room:s,x:a,y:A,vehicle:Number(d),seen:r},m,crypto.randomUUID())','try{h=await _xlRegisteredParkingCAS.write(e,t,c,{room:s,x:a,y:A,vehicle:Number(d),seen:r},m,crypto.randomUUID())}catch(err){if(/NOT NULL constraint failed: society_presence\\.room/.test(String(err?.message)))throw new d0("登记车辆状态或区域同步已变化，请稍后重试");throw err}');
 let inverse=s;for(const [a,b]of edits.slice().reverse()){if(inverse.split(b).length!==2)throw Error('inverse drift');inverse=inverse.replace(b,()=>a)}
 if(inverse!==host)throw Error('inverse mismatch');return {output:s,before:expected,after:sha(s),edits:edits.length,inverseExact:true};
}
