// Reapply the exact v925 reviewed parked-map owner seam to the independently
// rebuilt #1722 raw retail/long-path runtime. Worker, native parking runtime,
// and the shared module already present in v925 MUST be retained as-is.
export const basis=Object.freeze({sourceHead:'e083b355fb865799b161d8c93a9a28918c021bef',raw:'cd08e6932c035eb9a55b4b7449a0d331bb160519785c98c24de25165e57a23b0',priorParkingMap:'6c580f60f917a1d60bbf939e81c6ee76b0cdf6025d49607da49b52c530cfd799',shared:'eeb1885d6b26540036ba44c00021549d28c08047948cc46538d7446248c52fd0',worker:'aeeb05d9fbe212edc20d4f9c77113386408de4a71f95a21f77cf6fb60e727981',nativeParking:'c85ec3b425b0186bc4fef6b1c5f23ccc12faf806ac52c5111e9798f8a7470b56'});
const line='import * as __xlMapPark from "./world63-reviewed-park-handoff.mjs";\n';
const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),n=>n.toString(16).padStart(2,'0')).join('');
// The #1722 minifier renamed the underlying source aliases: Pk=liveActor,
// Zl=journeyRevision, Fk=atFoot, fk=createOwnerScene, Aa=runtime provider.
// Actor subject is b (NOT x as in v925 packed); pin u (NOT f); bindings V,z.
// Host transit flags B/O/N/F preserve the ground/legacy/air/rail owner gates.
export const edits=[
[" AS commerce,\n json_extract(p.body,'$.cid') cid"," AS commerce,\n json_extract(p.body,'$.caravan.vehicleParking.footHead.mapArrival.receiptId') AS mapParkReceipt,\n json_extract(p.body,'$.caravan.vehicleParking.footHead.mapArrival.groundSeq') AS mapParkSeq,\n json_extract(p.body,'$.cid') cid"],
['function Pk({view:t,original:e,readClock:n,activeRelease:o,redirects:i,onJourneyHold:r}){let s=Zl(t,v9,r,e),a=s&&Zl(t,Fk,r,e);','function Pk({view:t,original:e,readClock:n,activeRelease:o,redirects:i,onJourneyHold:r}){let s=Zl(t,v9,r,e),a=s&&Zl(t,Fk,r,e);const __parkGuard=v9+__xlMapPark.originalParkStillCurrent,__parked=s&&Zl(t,__parkGuard,r,e);'],
['z=[...V,Y,u.revision];return{verified:!0,user:d,scope:k,pin:u,bundleDigest:f,releaseDigest:p,subject:b,version:I,record:S,clock:g,worldVersion:m.worldVersion,visibleUnits:O,...F,','z=[...V,Y,u.revision];let __currentPark=null;const __canCheckPark=!!(m.mapParkReceipt&&S?.ground?.pose?.scene==="street"&&m.mapParkSeq===S.ground.pose.seq&&!m.occupied&&!S?.transit?.saved&&!S?.air?.trip&&!S?.link?.trip);return{canCheckPark:__canCheckPark,parkingCheckpoint(){return !S||C?.migrate||m.occupied||M.active?null:{key:C?.key??Y,scope:k,subject:b,version:I,pin:u,record:S}},async readArrival(ground){if(!__canCheckPark||!D0(ground,S.ground.pose))return null;__currentPark=await __xlMapPark.readParkMapArrival(h,{user:d,scope:k,...b,revision:m.revision},ground,g);return __currentPark},verified:!0,user:d,scope:k,pin:u,bundleDigest:f,releaseDigest:p,subject:b,version:I,record:S,clock:g,worldVersion:m.worldVersion,visibleUnits:O,...F,'],
['async finish(_){if(_.scope!==k||_.context!==A||_.version!==I||_.context.releaseDigest!==o()||_.arrival!=null)return!1;let n0=_.record','async finish(_){if(_.scope!==k||_.context!==A||_.version!==I||_.context.releaseDigest!==o())return!1;const __consume=_.arrival!=null;if(__consume&&(!__currentPark||__currentPark.receiptId!==_.arrival||_.record?.ground?.pose?.seq!==__currentPark.fromSeq+1||_.record.ground.pose.scene!=="street"||!D0(_.record.ground.pose.point,__currentPark.position)))return!1;let n0=_.record'],
['let J=L?.attach(Q);if(C)return C.finish(V,Q,J);let $=JSON.stringify({...Q,scope:Y});t6($.length<=65536);let T=q=>h.prepare(G?q.replace(v9,Fk):q),','let J=L?.attach(Q);if(C){if(!__consume)return C.finish(V,Q,J);const exact=await __parked({db:h,key:Y,subject:b,vehicle:m.vehicle});if(exact.migrate||exact.version!==I||!D0(exact.data,C.data))return!1;return exact.finish(V,Q,J)}let $=JSON.stringify({...Q,scope:Y});t6($.length<=65536);let T=q=>h.prepare(__consume?q.replace(v9,__parkGuard):G?q.replace(v9,Fk):q),'],
['l||(v.journey=b.read(u),w1(v.journey.ok&&(!v.journey.pose||!Q)),','l||((d.canCheckPark&&!B&&!O&&!N&&!F&&(await d.readArrival(M))?.verified===!0)&&(v.parkArrivalPending=!0),v.journey=b.read(u),w1(v.journey.ok&&(!v.journey.pose||!Q)),'],
['L={host:fk({view:v,original:H,index:I,openActor:E,read:G}),original:H,view:v};','L={host:fk({view:v,original:H,index:I,openActor:E,read:G}),original:H,view:v,openActor:E};'],
['let S=()=>D({XL_MAP_296_ASSETS:C});Aa(C,S),Aa(j.XILE_DB,S)','let S=()=>D({XL_MAP_296_ASSETS:C});if(j.XILE_DB&&v.pathname==="/api/world/world63/society")__xlMapPark.installRegisteredParkMap(j.XILE_DB,async(nativeEnv,user)=>{if(p()!==o)return null;const {openActor}=await S();const owner=await openActor(nativeEnv,{user,pin:A,action:"pose",bundleDigest:n,releaseDigest:o});return owner.parkingCheckpoint()});Aa(C,S),Aa(j.XILE_DB,S)']
];
function one(text,old,replacement){if(text.split(old).length!==2)throw Error('map parking anchor nonunique '+old.slice(0,90));return text.replace(old,replacement)}
export async function composeV925RetailParking(raw){
 if(typeof raw!=='string'||await digest(raw)!==basis.raw||raw.includes('__xlMapPark'))throw Error('unexpected raw #1722 map runtime');
 let candidate=raw;for(const [old,replacement] of edits)candidate=one(candidate,old,replacement);
 candidate=line+candidate;
 let restored=candidate.slice(line.length);
 for(const [old,replacement] of [...edits].reverse())restored=one(restored,replacement,old);
 if(restored!==raw)throw Error('map parking inverse mismatch');
 return {runtime:candidate,digest:await digest(candidate),sourceHash:basis.raw,anchorCount:edits.length,sharedImport:line,inverse:true};
}
