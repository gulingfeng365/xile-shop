// R1264 historical own registered motion correlation only, source draft.
import{createHash}from'node:crypto';
const H=s=>createHash('sha256').update(s).digest('hex');
export const originalPin='ca0dc36a1d9e82dd0dfe91647dcce3eb75b30ebf6f8475d986ef6a784e134392';
export const edits=Object.freeze([
  {
    "before": " async function write(db,actor,c,next,detail,alias){",
    "after": " async function write(db,actor,c,next,detail,alias,receiptFrameSeq=null,receiptMotion=null,receiptObservedAt=null){"
  },
  {
    "before": "if(result?.length!==(plan?4:2)||result.some(r=>r.success!==true)||!txt(out?.alias))throw Error('registered-vehicle-paired-result-unavailable');return out;",
    "after": "if(result?.length!==(plan?4:2)||result.some(r=>r.success!==true)||!txt(out?.alias))throw Error('registered-vehicle-paired-result-unavailable');\n  // A new historical capture requires an actual changed original outfit and\n  // paired presence. Missing result metadata never changes the original save.\n  if(receiptFrameSeq!==null&&receiptMotion!==null&&detail.registeredMotion===receiptMotion&&plan&&result[0]?.meta?.changes===1&&result[1]?.meta?.changes===1){try{recordAcceptedRegisteredObservation(db,actor,c,next,detail,out,receiptFrameSeq,receiptObservedAt)}catch{}}\n  return out;"
  },
  {
    "before": " return {engaged,write,leave,leaveReceipt,parkingCommit,regionWrites,combine,snapshotSelect};",
    "after": " // Historical own accepted observation only. Reuse the exact successful\n // paired result branding principle of #2641 and historical-only #2776.\n // No new storage, path/phase authority, lease, stationary or current claim.\n const acceptedRegisteredObservations=new WeakMap();\n function recordAcceptedRegisteredObservation(db,actor,c,next,detail,result,frameSeq,observedAt){\n  const m=detail?.registeredMotion,car=parse(c?.caravan),ep=epoch(c?.deskEpoch);\n  if(!N(frameSeq)||frameSeq<1||!N(next?.seen)||next.seen<1||next.room!=='street'||next.vehicle!==1||\n    !txt(actor)||!txt(c?.cid)||!N(c.generation)||c.generation<1||!txt(c.caravan)||!ep||\n    car?.vehicleParking?.status!=='driving'||!N(car.vehicleParking.revision)||car.vehicleParking.revision<1||\n    !txt(car.vehicleInstanceId)||!txt(car.plate)||!N(car.purchased)||!N(car.model)||!N(car.city)||\n    !m||m.seen!==next.seen||!txt(m.key)||!pose(m.pose)||m.pose.x!==next.x||m.pose.y!==next.y||\n    !Number.isFinite(detail.angle)||Math.abs(Math.atan2(Math.sin(m.pose.angle-detail.angle),Math.cos(m.pose.angle-detail.angle)))>1e-9||\n    !txt(result?.alias)||!motionChanged(c.registeredMotion,m))return;\n  // Exact actual original U4/c8 key: require the same life and own title and\n  // revision, not merely the same legacy plate or local endpoint.\n  if(m.key!==JSON.stringify([c.cid,c.generation,car.vehicleInstanceId,car.plate,car.purchased,car.model,car.city,car.vehicleParking.revision]))return;\n  const at=performance.now();if(!Number.isFinite(observedAt)||!Number.isFinite(at)||at<observedAt||at-observedAt>2000)return;\n  acceptedRegisteredObservations.set(result,Object.freeze({db,actor,cid:c.cid,generation:c.generation,\n    caravan:c.caravan,deskEpoch:c.deskEpoch,alias:result.alias,seen:m.seen,motionKey:m.key,frameSeq,at:observedAt,\n    pose:Object.freeze({x:m.pose.x,y:m.pose.y,angle:m.pose.angle})}));\n }\n async function takeOriginalAcceptedRegisteredObservation(db,actor,result){\n  if(!result||typeof result!=='object')return null;\n  const p=acceptedRegisteredObservations.get(result);acceptedRegisteredObservations.delete(result);\n  const fresh=()=>{const now=performance.now();return !!p&&Number.isFinite(now)&&now>=p.at&&now-p.at<=2000};\n  if(!p||p.db!==db||p.actor!==actor||!fresh())return null;\n  try{\n   const bytes=new TextEncoder().encode(JSON.stringify(['registered-motion-historical-v1',p.actor,p.cid,p.generation,\n     p.caravan,p.deskEpoch,p.alias,p.seen,p.motionKey,p.frameSeq,p.pose]));\n   const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');\n   if(!fresh())return null;\n   return {format:'original-accepted-registered-motion-historical-v1',frameSeq:p.frameSeq,seen:p.seen,\n    pose:{...p.pose},receiptDigest:digest,historicalOnly:true,currentVerified:false,mayConsumeAsCurrent:false,\n    stationaryVerified:false,dynamicCoverageVerified:false,committable:false};\n  }catch{return null}\n }\n return {engaged,write,leave,leaveReceipt,parkingCommit,regionWrites,combine,snapshotSelect,takeOriginalAcceptedRegisteredObservation};"
  },
  {
    "before": "if(xileFormalParking){\n const title=JSON.parse(c?.caravan||\"null\");",
    "after": "let acceptedRegisteredDriveFrameSeq=null,acceptedRegisteredDriveMotion=null,acceptedRegisteredDriveObservedAt=null;if(xileFormalParking){\n const title=JSON.parse(c?.caravan||\"null\");"
  },
  {
    "before": "const parking=await _xilePrepareParking(),motion=parking.registeredParkingMotion(title,{cid:c?.cid,generation:c?.generation??1},JSON.parse(c?.registeredMotion||\"null\"),{room:s,x:a,y:A,angle:m.angle,style:m.style,vehicle:d,driving:n.parkingDriving===!0,seen:r,worldMs:o},Yd());\n  if(d&&n.parkingDriving===!0&&!_xileVehicleWater.permittedWaterPose(title,m.style,{x:a,y:A,angle:m.angle})&&",
    "after": "const parking=await _xilePrepareParking(),prior=JSON.parse(c?.registeredMotion||\"null\"),motion=parking.registeredParkingMotion(title,{cid:c?.cid,generation:c?.generation??1},prior,{room:s,x:a,y:A,angle:m.angle,style:m.style,vehicle:d,driving:n.parkingDriving===!0,seen:r,worldMs:o},Yd());\n  const ordinaryAcceptedRequest=d&&n.parkingDriving===!0&&!_xileVehicleWater.permittedWaterPose(title,m.style,{x:a,y:A,angle:m.angle});\n  if(ordinaryAcceptedRequest&&"
  },
  {
    "before": "  if(motion)m.registeredMotion=motion;\n }\n}\nlet p=m.drive",
    "after": "  if(motion)m.registeredMotion=motion;\n  // The input sequence is correlation only. Fo returning its prior object,\n  // water-exception path, or unknown/rejected motion cannot issue a capture.\n  if(ordinaryAcceptedRequest&&motion&&motion!==prior&&Number.isSafeInteger(n.registeredDriveFrameSeq)&&n.registeredDriveFrameSeq>0)\n   {acceptedRegisteredDriveFrameSeq=n.registeredDriveFrameSeq;acceptedRegisteredDriveMotion=motion;acceptedRegisteredDriveObservedAt=performance.now();}\n }\n}\nlet p=m.drive"
  },
  {
    "before": "_xlRegisteredParkingCAS.write(e,t,c,{room:s,x:a,y:A,vehicle:Number(d),seen:r},m,crypto.randomUUID())",
    "after": "_xlRegisteredParkingCAS.write(e,t,c,{room:s,x:a,y:A,vehicle:Number(d),seen:r},m,crypto.randomUUID(),acceptedRegisteredDriveFrameSeq,acceptedRegisteredDriveMotion,acceptedRegisteredDriveObservedAt)"
  },
  {
    "before": "return{ticket:g,trafficOrders:I,alias:h.alias,...(xileFormalParking?{leaveIf:",
    "after": "const ownRegisteredMotionObservation=acceptedRegisteredDriveFrameSeq!==null?await _xlRegisteredParkingCAS.takeOriginalAcceptedRegisteredObservation(e,t,h):null;return{ticket:g,trafficOrders:I,alias:h.alias,...(ownRegisteredMotionObservation?{ownRegisteredMotionObservation}:{}),...(xileFormalParking?{leaveIf:"
  }
].map(Object.freeze));
export function stageR1264AcceptedRegisteredMotionObservation(raw){
 if(typeof raw!=='string'||H(raw)!==originalPin)throw Error('exact actual R1264 worker required');
 let next=raw;for(const e of edits){if(next.split(e.before).length!==2)throw Error('exact unique original observation span');next=next.replace(e.before,()=>e.after)}
 let inverse=next;for(const e of [...edits].reverse()){if(inverse.split(e.after).length!==2)throw Error('exact candidate inverse span');inverse=inverse.replace(e.after,()=>e.before)}
 if(inverse!==raw)throw Error('complete original inverse');
 return{source:next,originalSHA:originalPin,candidateSHA:H(next),bytes:Buffer.byteLength(next),edits:edits.length,exactInverse:true,sourceOnly:true,officialAcceptance:false,mayDeploy:false};
}
