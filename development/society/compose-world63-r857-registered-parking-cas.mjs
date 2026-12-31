// Exact shared main packed composer; caller must re-pin on any newer main.
// No upload or formal DB work.
import {createHash} from 'node:crypto';
import {createRegisteredParkingRegionCAS} from './fixtures/world63-registered-presence-cas-r860.mjs';
export const r857RegisteredCASParent='72f9770d2bb09602be2e42066f5184b5224bb93112cfab90c756072a2dc5ba75';
const sha=s=>createHash('sha256').update(s).digest('hex');
export function replaceRegisteredParkingCASAnchors(host,edits=[]){
 const one=(s,a,b)=>{if(s.split(a).length!==2)throw Error('nonunique registered parking CAS anchor: '+a.slice(0,120));edits.push([a,b]);return s.replace(a,()=>b)};
 let s=one(host,'async function cc(e,t,n,r=Date.now(),o,i,xileFormalParking=false){','const _xlRegisteredParkingCAS=('+createRegisteredParkingRegionCAS.toString()+')();\nasync function cc(e,t,n,r=Date.now(),o,i,xileFormalParking=false){');
 s=one(s,'if(n.leave===!0)return await e.prepare("UPDATE society_presence SET seen=0 WHERE actor=?").bind(t).run(),{nearby:[]};let{room:s', 'if(n.leave===!0){if(xileFormalParking)await _xlRegisteredParkingCAS.leave(e,t);else await e.prepare("UPDATE society_presence SET seen=0 WHERE actor=?").bind(t).run();return{nearby:[]}}let{room:s');
 const oldSelect="json_extract(e.body,'$.social') AS social,json_extract(e.body,'$.caravan') AS caravan,";
 // Only add new aliases before p.seen, so the existing career/scoped
 // presence guard can be composed without replacing its own fields.
 s=one(s,oldSelect,oldSelect+"p.room AS registeredPriorRoom,p.x AS registeredPriorX,p.y AS registeredPriorY,p.vehicle AS registeredPriorVehicle,o.detail AS registeredPriorOutfit,");
 const oldWrite=`let h=await e.prepare(\`INSERT INTO society_presence VALUES(?,?,?,?,?,?,?)
   ON CONFLICT(actor) DO UPDATE SET room=excluded.room,x=excluded.x,y=excluded.y,
   vehicle=excluded.vehicle,seen=excluded.seen RETURNING alias\`).bind(t,crypto.randomUUID(),s,a,A,Number(d),r).first();await e.prepare(\`INSERT INTO society_outfits VALUES(?,?)
   ON CONFLICT(actor) DO UPDATE SET detail=excluded.detail WHERE detail<>excluded.detail\`).bind(t,JSON.stringify(m)).run();`;
 const newWrite="let h;if(xileFormalParking&&_xlRegisteredParkingCAS.engaged(c)){h=await _xlRegisteredParkingCAS.write(e,t,c,{room:s,x:a,y:A,vehicle:Number(d),seen:r},m,crypto.randomUUID())}else{"+oldWrite.replace('let h=','h=')+"}";
 s=one(s,oldWrite,newWrite);
 s=one(s,'parkingFence,__g10QaFence1147,__g10QaArmorFence;', 'parkingFence,registeredParkingRegion=null,registeredParkingCommit=false,__g10QaFence1147,__g10QaArmorFence;');
 s=one(s,'if(S){S.registeredMotion=JSON.parse(S.motion||"null");delete S.motion;S.serverNow=Date.now();','if(S){const _registeredRawMotion=S.motion;S.registeredMotion=JSON.parse(S.motion||"null");delete S.motion;S.serverNow=Date.now();');
 const ownFence='if(S.parkingContext?.staticMotionFence)parkingFence=_xileParkingRuntime.combineParkingFences(parkingFence,_xileParkingRuntime.parkingContextFence(S.parkingContext));';
 s=one(s,ownFence,ownFence+`\n  if(e[u2]===!0&&["preparePickup","depart","park","startArrivalFoot"].includes(n.op)){
   const scoped=_xlRegisteredParkingCAS.parkingCommit(t,S,h.people[t],n,_registeredRawMotion);
   if(!scoped)throw new d0("实际登记车辆位置或正式世界尚未核对，请重新同步后办理停车");
   parkingFence=_xlRegisteredParkingCAS.combine(parkingFence,scoped.fence);registeredParkingRegion=scoped.plan;registeredParkingCommit=true;
  }`);
 const commit='...B?[l("INSERT INTO society_receipts VALUES(?,?,?,?,?,?)",B.actor,"sale:"+R,"sale",B.amount,R,u)]:[],...F8(A,h,R,f.previous)])';
 s=one(s,commit,commit.replace('...F8(A,h,R,f.previous)','...registeredParkingRegion?_xlRegisteredParkingCAS.regionWrites(A,registeredParkingRegion):[],...F8(A,h,R,f.previous)'));
 const catchAnchor='catch(j){if(/society_conflict|UNIQUE constraint/.test(j.message)){if(__g10QaArmorFence';
 s=one(s,catchAnchor,'catch(j){if(/society_conflict|UNIQUE constraint/.test(j.message)){if(registeredParkingCommit)throw new d0("实际登记车辆位置或正式状态已变化，未保存本次停车，请刷新核对后再办理");if(__g10QaArmorFence');
 return s;
}
export function composeRegisteredParkingCAS(host,expected=r857RegisteredCASParent){
 if(sha(host)!==expected)throw Error('wrong verified formal Worker');
 const edits=[],output=replaceRegisteredParkingCASAnchors(host,edits);let inverse=output;
 for(const [a,b]of edits.slice().reverse()){if(inverse.split(b).length!==2)throw Error('nonunique inverse');inverse=inverse.replace(b,()=>a)}
 if(inverse!==host)throw Error('inverse mismatch');
 return {output,before:expected,after:sha(output),edits:edits.length,inverseExact:true};
}
