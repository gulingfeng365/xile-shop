// Exact actual R1260 source-only legacy native occupied transfer fence.
import{createHash}from'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex'),check=(v,m)=>{if(!v)throw Error(m)};
export const pins=Object.freeze({
  "worker": {
    "source": "d44dccdb13a77e8f47fb080a5bd90cb1a19df4393688ff5ca225027bf1d1ba7b",
    "candidate": "84c41453bc576357b936ab59320f5302e9a74b416f2ac5f22e87eaf8f577062c",
    "sourceLen": 5813319,
    "candidateLen": 5814395,
    "start": 2378614,
    "end": 2378721,
    "beforeSHA": "d75378887937e7e73dcacbb159bc49a3394aa882faea5c1afda430bab4ea25f6",
    "afterSHA": "c5403e0553cdbb91aba5361832587b427eef5b7583582d54ddec276b46d9cf3b",
    "inverse": true,
    "wholeSyntax": 0
  },
  "owner": {
    "source": "3b82db957b13af72142a01cddef290fd0bbb06b8f74fae9804123d894fd47510",
    "candidate": "2f4239e978649cd2da78f91fba126624d878125ca2032806fbb7fbb455d2ca8a",
    "sourceLen": 30190,
    "candidateLen": 35286,
    "start": 8648,
    "end": 8737,
    "beforeSHA": "7bf77a250a81b3a7258e0a894f325b09349b30305f137ab40c7583dff8817d7e",
    "afterSHA": "41364133f1a41f04f947f1c77c40ba92edaf1fa977f5c3d762c66f28cde5af68",
    "inverse": true
  },
  "activeVersion": "8403e42f-dbdc-4eb3-81d8-2af93ff4113c"
});
export const workerEdit=Object.freeze({
  "start": 2378614,
  "end": 2378721,
  "before": "if([\"returnCar\",\"serviceCar\"].includes(n.type)&&h.people[t]?.caravan?.waterIncident?.depotRecoveredAt!=null",
  "after": "if(e[u2]===!0&&[\"returnCar\",\"sellCar\"].includes(n.type)){\n const originalNativePerson=h.people[t],originalNativeCar=originalNativePerson?.caravan;\n if(originalNativeCar&&n.plate===originalNativeCar.plate&&!originalNativePerson.ride&&(n.type==='returnCar'?!!originalNativeCar.rentedUntil:!originalNativeCar.rentedUntil)&&originalNativeCar.vehicleParking==null&&originalNativeCar.condition>0&&!_xileVehicleWater.wetVehicle(originalNativeCar)&&(originalNativeCar.rentedUntil??originalNativeCar.insuredUntil)>u){\n  const nativeOwnerFence=await __xlMapPark.nativeOccupiedTransferFence(e,t,originalNativePerson,u);\n  if(nativeOwnerFence){\n   let currentNativeTransfer=null;\n   try{currentNativeTransfer=await l(\"SELECT CASE WHEN \"+nativeOwnerFence.sql+\" THEN 1 ELSE 0 END AS noActiveNativeDriver\",...nativeOwnerFence.bind).first()}catch{}\n   if(currentNativeTransfer?.noActiveNativeDriver===0)throw new d0(\"本人仍在实际驾驶或占用此原登记车辆，请正常下车后再办理还车或转让\");\n   if(currentNativeTransfer?.noActiveNativeDriver===1)parkingFence=_xlRegisteredParkingCAS.combine(parkingFence,nativeOwnerFence);\n  }\n }\n}if([\"returnCar\",\"serviceCar\"].includes(n.type)&&h.people[t]?.caravan?.waterIncident?.depotRecoveredAt!=null"
});
export const ownerEdit=Object.freeze({
  "start": 8648,
  "end": 8737,
  "before": "export async function nativePositionObservation(env,user,own,a,detail,stamp,worldMs,geo){",
  "after": "// Ordinary legacy asset transfer: only a currently paired original private\n// native drive may prevent destroying the actor's own still-occupied car.\n// No new title, position, authority or public proof is created.\nexport async function nativeOccupiedTransferFence(env,user,person,worldMs){\n try{\n  const db=env?.XILE_DB,read=db&&owners.get(db),car=person?.caravan;\n  if(!read||typeof user!=='string'||!user||typeof person?.cid!=='string'||!person.cid||!ok(person.generation)||person.generation<1||!ok(worldMs)||\n    !car||car.vehicleParking!=null||(car.vehicleInstanceId!=null&&typeof car.vehicleInstanceId!=='string')||typeof car.plate!=='string'||!car.plate||\n    !ok(car.purchased)||car.purchased>worldMs||!ok(car.model)||!ok(car.city)||!ok(car.condition)||car.condition<=0||\n    ['wading','stalled','rescue-requested'].includes(car.waterIncident?.stage)||car.waterIncident?.recoveryDeparturePending||\n    !(car.rentedUntil!==undefined?ok(car.rentedUntil)&&car.rentedUntil>worldMs:ok(car.insuredUntil)&&car.insuredUntil>worldMs))return null;\n  const ctx=await read(env,user),g=ctx?.record?.ground?.pose,subject=ctx?.subject,pin=ctx?.pin;\n  if(!ctx||!digest(ctx.key)||!digest(ctx.scope)||!ok(ctx.version)||ctx.version<1||!digest(pin?.manifestDigest)||\n    typeof pin.revision!=='string'||!pin.revision||subject?.cid!==person.cid||subject.generation!==person.generation||\n    !['national-initial-world.formal.v1','national-initial-world.formal.v2'].includes(subject.epochId)||!ok(subject.epochAt)||subject.epochAt>worldMs||\n    g?.scene!=='street'||!nativePoint(g.point)||!ok(g.seq)||!same(g.pin,pin)||ctx.record.transit?.saved||ctx.record.air?.trip||ctx.record.link?.trip)return null;\n  const title=JSON.stringify([car.vehicleInstanceId??null,car.plate,car.purchased,car.model,car.city,car.rentedUntil??null]);\n  // Bind the actual authenticated owner and currently signed map key/pin.\n  // The exact observed pose/seen and map cursor are read again at commit,\n  // so a real later native occupant is not erased by an older transfer.\n  const sql=`NOT EXISTS(SELECT 1 FROM society_presence p\n   JOIN society_outfits o ON o.actor=p.actor\n   JOIN society_entities r ON r.kind='people' AND r.entity_id=p.actor\n   JOIN world63_map_journeys_v1 j ON j.scope=json_extract(o.detail,'$.nativePositionDrive.key')\n   WHERE p.actor=? AND p.room='street' AND p.vehicle=1\n   AND CAST(unixepoch('subsec')*1000 AS INTEGER) BETWEEN p.seen AND p.seen+5000\n   AND json_extract(r.body,'$.cid') IS ? AND json_extract(r.body,'$.generation') IS ?\n   AND json_array(json_extract(r.body,'$.caravan.vehicleInstanceId'),json_extract(r.body,'$.caravan.plate'),\n     json_extract(r.body,'$.caravan.purchased'),json_extract(r.body,'$.caravan.model'),\n     json_extract(r.body,'$.caravan.city'),json_extract(r.body,'$.caravan.rentedUntil'))=?\n   AND json_extract(o.detail,'$.nativePositionDrive.v')=1\n   AND json_extract(o.detail,'$.nativePositionDrive.cid') IS ? AND json_extract(o.detail,'$.nativePositionDrive.generation') IS ?\n   AND json_extract(o.detail,'$.nativePositionDrive.title') IS ?\n   AND json_extract(o.detail,'$.nativePositionDrive.epochId') IS ? AND json_extract(o.detail,'$.nativePositionDrive.epochAt') IS ?\n   AND json_extract(o.detail,'$.nativePositionDrive.key') IS ? AND json_extract(o.detail,'$.nativePositionDrive.pin') IS ?\n   AND json_extract(o.detail,'$.nativePositionDrive.seen') IS p.seen\n   AND json_extract(o.detail,'$.nativePositionDrive.pose[0]') IS p.x AND json_extract(o.detail,'$.nativePositionDrive.pose[1]') IS p.y\n   AND json_type(o.detail,'$.nativePositionDrive.angle') IN ('integer','real')\n   AND json_extract(o.detail,'$.nativePositionDrive.angle') IS json_extract(o.detail,'$.angle')\n   AND j.revision=? AND json_extract(j.state_json,'$.pin.manifestDigest') IS ?\n   AND j.seq IS json_extract(o.detail,'$.nativePositionDrive.version')\n   AND json_extract(j.state_json,'$.ground.pose.scene')='street'\n   AND json_extract(j.state_json,'$.ground.pose.pin.manifestDigest') IS ? AND json_extract(j.state_json,'$.ground.pose.pin.revision') IS ?\n   AND json_extract(j.state_json,'$.ground.pose.seq') IS json_extract(o.detail,'$.nativePositionDrive.seq')\n   AND json_extract(j.state_json,'$.ground.pose.point[0]') IS json_extract(o.detail,'$.nativePositionDrive.origin[0]')\n   AND json_extract(j.state_json,'$.ground.pose.point[1]') IS json_extract(o.detail,'$.nativePositionDrive.origin[1]')\n   AND EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND delta=0 AND command='initial-national-world'\n    AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2))\n    ORDER BY version DESC LIMIT 1) epoch WHERE epoch.request_id=? AND epoch.world_ms=?))`;\n  const bind=[user,person.cid,person.generation,title,person.cid,person.generation,title,subject.epochId,subject.epochAt,ctx.key,pin.manifestDigest,pin.revision,pin.manifestDigest,pin.manifestDigest,pin.revision,subject.epochId,subject.epochAt];\n  return Object.freeze({sql,bind:Object.freeze(bind)});\n }catch{return null}\n}\nexport async function nativePositionObservation(env,user,own,a,detail,stamp,worldMs,geo){"
});
function compose(s,e,p){
 check(typeof s==='string'&&s.length===p.sourceLen&&sha(s)===p.source,'actual exact original R1260 source');
 check(e.start===p.start&&e.end===p.end&&sha(e.before)===p.beforeSHA&&sha(e.after)===p.afterSHA&&s.slice(e.start,e.end)===e.before&&s.indexOf(e.before)===e.start&&s.lastIndexOf(e.before)===e.start,'exact unique original source interval');
 const c=s.slice(0,e.start)+e.after+s.slice(e.end);
 check(c.length===p.candidateLen&&sha(c)===p.candidate&&c.slice(0,e.start)+e.before+c.slice(e.start+e.after.length)===s,'exact candidate inverse');return c;
}
export const composeR1260NativeOccupiedTransferWorker=worker=>compose(worker,workerEdit,pins.worker);
export const composeR1260NativeOccupiedTransferOwner=owner=>compose(owner,ownerEdit,pins.owner);
