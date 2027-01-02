// R1264 dormant own historical request correlation client; never a motion authority.
import {createHash} from 'node:crypto';
const H=x=>createHash('sha256').update(x).digest('hex');
export const originalEntry='dfa339fb54e5470c8299847f7c9c83d8f8979fd8208315a1a3db263e686d71aa',pins=Object.freeze({
  "city2d.js": [
    "2238264fb4dcf09b27de2778c92b4022edaa3f172628b0ace668364ac77ba35b",
    "8479b0b3839ede831086f3f5018de0837b5d5e04bd89b5b5066612cc8b0e4606",
    972863,
    2
  ],
  "city2d-online.js": [
    "c824c7fcd3946997b5424687713b3acb1aee2dab9e010d27f8018ebc3cb0cabd",
    "5e67f387b8702579c6ca144160f02487ddd6284f8d4bcdb7cf5cdec878532b95",
    18311,
    8
  ]
});
export const onlineEdits=Object.freeze([
  [
    "export function neighborhood(position,enabled,onSocial,onTraffic,observeCrop,currentScope=()=>null,reverseMoving=()=>false,gunPlatform=()=>null){\n const registeredVehicleTransport=createRegisteredVehicleTransport();",
    "// Per-document historical request correlation only. No transport authority,\n// retained trajectory, persistent storage or position recovery.\nexport function createRegisteredMotionHistory(now=()=>performance.now()){\n let nextSeq=0,pending=null,accepted=null,lastDigest=null,lastCtx=null;\n const validCtx=c=>!!c&&typeof c.scope==='string'&&/^[a-f0-9]{64}$/.test(c.scope)&&\n  c.session&&typeof c.session==='object'&&typeof c.stamp==='string'&&c.stamp.length>0;\n const sameCtx=(a,b)=>validCtx(a)&&validCtx(b)&&a.session===b.session&&a.scope===b.scope&&a.stamp===b.stamp;\n const within=sent=>{const t=now();return Number.isFinite(t)&&Number.isFinite(sent)&&t>=sent&&t-sent<=2000};\n const keys=['format','frameSeq','seen','pose','receiptDigest','historicalOnly','currentVerified','mayConsumeAsCurrent','stationaryVerified','dynamicCoverageVerified','committable'].sort().join(',');\n const validSample=s=>s?.vehicle===true&&s.parkingDriving===true&&s.room==='street'&&Number.isSafeInteger(s.x)&&Number.isSafeInteger(s.y)&&Number.isFinite(s.angle);\n const pose=s=>({x:s.x,y:s.y,angle:Math.round(s.angle%(2*Math.PI)*100)/100});\n const context=c=>Object.freeze({scope:c.scope,session:c.session,stamp:c.stamp});\n const retire=()=>{pending=null;accepted=null;lastDigest=null;lastCtx=null};\n return {\n  begin(c,s,sent,ticket,epoch){\n   pending=null;accepted=null;\n   if(!sameCtx(lastCtx,c)){lastDigest=null;lastCtx=validCtx(c)?context(c):null}\n   if(!validCtx(c)||!validSample(s)||!within(sent)||!Number.isSafeInteger(ticket)||!Number.isSafeInteger(epoch)||nextSeq>=Number.MAX_SAFE_INTEGER)return null;\n   return pending=Object.freeze({frameSeq:++nextSeq,ctx:context(c),sent,ticket,epoch,pose:Object.freeze(pose(s))});\n  },\n  accept(ref,reply,c,ticket,epoch){\n   if(!ref||ref!==pending)return false;\n   pending=null;\n   if(!within(ref.sent)||!sameCtx(ref.ctx,c)||ref.ticket!==ticket||ref.epoch!==epoch||\n     !reply||typeof reply!=='object'||Object.keys(reply).sort().join(',')!==keys||\n     reply.format!=='original-accepted-registered-motion-historical-v1'||reply.frameSeq!==ref.frameSeq||\n     !Number.isSafeInteger(reply.seen)||reply.seen<1||!reply.pose||Object.keys(reply.pose).sort().join(',')!=='angle,x,y'||\n     reply.pose.x!==ref.pose.x||reply.pose.y!==ref.pose.y||!Number.isFinite(reply.pose.angle)||\n     reply.pose.angle!==ref.pose.angle||\n     typeof reply.receiptDigest!=='string'||!/^[a-f0-9]{64}$/.test(reply.receiptDigest)||reply.receiptDigest===lastDigest||\n     reply.historicalOnly!==true||reply.currentVerified!==false||reply.mayConsumeAsCurrent!==false||\n     reply.stationaryVerified!==false||reply.dynamicCoverageVerified!==false||reply.committable!==false)return false;\n   lastDigest=reply.receiptDigest;\n   accepted=Object.freeze({ref,record:Object.freeze({...reply,pose:Object.freeze({...reply.pose})})});\n   return true;\n  },\n  cancel(ref){if(ref&&pending===ref)pending=null},\n  retire,\n  take(c,ticket,epoch){\n   const q=accepted;accepted=null;\n   return q&&within(q.ref.sent)&&sameCtx(q.ref.ctx,c)&&q.ref.ticket===ticket&&q.ref.epoch===epoch?q.record:null;\n  }\n };\n}\nexport function neighborhood(position,enabled,onSocial,onTraffic,observeCrop,currentScope=()=>null,reverseMoving=()=>false,gunPlatform=()=>null,registeredMotionContext=()=>null){\n const registeredVehicleTransport=createRegisteredVehicleTransport();\n const ownMotionHistory=createRegisteredMotionHistory();\n const motionContext=()=>{try{return registeredMotionContext()}catch{return null}};"
  ],
  [
    "   discardPeers();peerContext={scope,room:sample.room,visible};",
    "   discardPeers();ownMotionHistory.retire();peerContext={scope,room:sample.room,visible};"
  ],
  [
    "  return peerContext;\n }\n // A vehicle response can save an extra position round trip only on",
    "  return peerContext;\n }\n // Re-read exactly the original peer visibility/room predicate before\n // every eligible historical boundary. A cached accepted record cannot\n // cross a newly hidden/disabled scene before the next ordinary peer tick.\n function historyContext(){\n  const c=motionContext();if(!c){ownMotionHistory.retire();return null}\n  const scope=currentScope(),sample=position();\n  if(document.hidden||!scope||c.scope!==scope||sample.room!=='street'){ownMotionHistory.retire();return null}\n  const peer=observePeerContext(sample,scope);\n  const checked=motionContext();\n  if(!peer.visible||peer.room!=='street'||peer.scope!==scope||document.hidden||\n     currentScope()!==scope||position().room!=='street'||!checked||checked.scope!==scope||checked.session!==c.session||checked.stamp!==c.stamp){\n   ownMotionHistory.retire();return null\n  }\n  return checked;\n }\n // A vehicle response can save an extra position round trip only on"
  ],
  [
    " function clearFresh(){driveAck=null;acknowledged=null;lastWalkingSync=0;lastWalkingVehicle=true;}",
    " function clearFresh(){driveAck=null;acknowledged=null;lastWalkingSync=0;lastWalkingVehicle=true;ownMotionHistory.retire();}"
  ],
  [
    "  const ticket=sequence;\n  try{\n   const response=await request(sample);",
    "  const ticket=sequence;let historyRef=null;\n  try{\n   const historyOwner=historyContext();\n   historyRef=ownMotionHistory.begin(frameEpoch===peerEpoch?historyOwner:null,sample,sent,ticket,frameEpoch);\n   const response=await request(historyRef?{...sample,registeredDriveFrameSeq:historyRef.frameSeq}:sample);"
  ],
  [
    "   diagnostic(!active?'paused':sample.vehicle?'vehicle-ack':current?'foot-current':'foot-changed');\n   return active;",
    "   diagnostic(!active?'paused':sample.vehicle?'vehicle-ack':current?'foot-current':'foot-changed');\n   if(historyRef&&active)ownMotionHistory.accept(historyRef,result.ownRegisteredMotionObservation,historyContext(),sequence,peerEpoch);\n   return active;"
  ],
  [
    "}finally{pending=false}\n }",
    "}finally{ownMotionHistory.cancel(historyRef);pending=false}\n }"
  ],
  [
    "  refresh,walkingFresh,confirmedFooting,confirmedMount,confirmCurrentPosition,registeredVehicleTransportInterrupted:",
    "  refresh,walkingFresh,confirmedFooting,confirmedMount,confirmCurrentPosition,\n  takeOwnRegisteredMotionObservation:()=>ownMotionHistory.take(historyContext(),sequence,peerEpoch),registeredVehicleTransportInterrupted:"
  ]
]),cityEdits=Object.freeze([
  [
    "./city2d-online.js?v=w63owner2-r149-pr71-presenceAck-r591v1-xlrt-http-scope-v1-registered-drive-gap-v1'",
    "./city2d-online.js?v=w63owner2-r149-pr71-presenceAck-r591v1-xlrt-http-scope-v1-registered-drive-gap-v1-own-motion-history-r1264-v1'"
  ],
  [
    " ()=>car&&!reverse&&!roadTrip&&!parking&&drivingCannonId()?combatParkedVehicles.get(drivingCannonId()):null);",
    " ()=>car&&!reverse&&!roadTrip&&!parking&&drivingCannonId()?combatParkedVehicles.get(drivingCannonId()):null,\n // This is the existing visible own title/life/scene comparison, not the\n // private vehicle-instance owner (deliberately redacted by original uh).\n // A matching returned observation stays historical and request-local.\n ()=>{const session=rebuilt?.session,scope=society?.visualReturnScope(),snapshot=society?.tradeSnapshot(),me=snapshot?.me,title=parkingTitle(),park=title?.vehicleParking,key=registeredTitle()?.key;\n  const ground=session?.saved(),pin=session?.pin,scopeEpoch=society?.mapScopeReadEpoch?.();\n  if(!world63OwnerPlay||!mapEntryPainted||!session||rebuilt.managed||document.hidden||!car||\n    !scope||snapshot?.visualReturnScope!==scope||session.scope!==scope||!reviewedMapIdentityReady()||\n    society?.visualReturnPending?.()||society?.mapScopeReadState?.()!=='confirmed'||\n    registeredDriveGap||registeredExternalRelease||waterCommandPending||registeredParkAwaitingCurrent()||\n    registeredDepartureAwaitingCurrent()||registeredPickupPending||!title||!key||key!==drivingRegistered||\n    registeredParkingReady!==key||park?.status!=='driving'||!Number.isSafeInteger(park.revision)||park.revision<1||\n    typeof me?.cid!=='string'||!me.cid||!Number.isSafeInteger(me.generation)||me.generation<1||\n    snapshot.life?.generation!=null&&snapshot.life.generation!==me.generation||\n    session.scene()!=='street'||ground?.scene!=='street'||!Number.isSafeInteger(ground.seq)||ground.seq<1||\n    typeof pin?.revision!=='string'||!pin.revision||!/^[a-f0-9]{64}$/.test(pin.manifestDigest??'')||\n    ground.pin?.revision!==pin.revision||ground.pin?.manifestDigest!==pin.manifestDigest||\n    !Number.isSafeInteger(scopeEpoch)||scopeEpoch<0)return null;\n  return {scope,session,stamp:JSON.stringify([me.cid,me.generation,key,park.revision,ground.seq,pin.revision,pin.manifestDigest,scopeEpoch])};\n });"
  ]
]);
export function stageR1264RegisteredMotionHistory(name,raw){
 const pin=pins[name],edits=name==='city2d.js'?cityEdits:name==='city2d-online.js'?onlineEdits:null;
 if(!pin||!edits||typeof raw!=='string'||H(raw)!==pin[0])throw Error('exact original R1264 history source required');
 let next=raw;for(const [a,b]of edits){if(next.split(a).length!==2)throw Error('unique original history span');next=next.replace(a,()=>b)}
 let inv=next;for(const [a,b]of [...edits].reverse()){if(inv.split(b).length!==2)throw Error('unique inverse history span');inv=inv.replace(b,()=>a)}
 if(inv!==raw||H(next)!==pin[1]||Buffer.byteLength(next)!==pin[2]||edits.length!==pin[3])throw Error('exact history inverse/pin');
 return{source:next,originalSHA:pin[0],candidateSHA:pin[1],bytes:pin[2],spans:pin[3],exactInverse:true,sourceOnly:true,officialAcceptance:false,mayDeploy:false};
}
