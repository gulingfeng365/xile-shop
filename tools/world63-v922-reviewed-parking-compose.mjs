// Target the exact v923 staged entry (a1deef1d-b472-43bd-8bf9-f948e0db380a) and v922 owner modules, not generic
// packed source. All edits are unique, local and reversible. Shared helper
// is imported by SAME module specifier by both old owners, not bundled twice.
const W='worker.js',V='vehicle-parking-runtime.mjs',M='world63-map296-runtime.mjs',E='world63-map296-entry.mjs';
const importLine='import * as __xlMapPark from "./world63-reviewed-park-handoff.mjs";\n';
export const sourceHashes=Object.freeze({[W]:'3ad3aefd2662e2cb2199e56ff3e7fab7523fc9163de3aad16bc43c8e3d400ba2',[V]:'44eea4d22f30aa21095c68c49263f409ef3dd3e88541313b459ef1996bf524c9',[M]:'1a6383f07f080e99c0062b7c7fa76da4ae001489c25b9988cb799ac5eb5b222c',[E]:'54735e07d236587e801565396006cdba16b6ad2eb6d27798d97cda0798cbb035'});
const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),n=>n.toString(16).padStart(2,'0')).join('');
const edits=[];
const add=(module,old,replacement)=>edits.push({module,old,replacement});
const readOriginal='  if(S.parkingContext?.staticMotionFence)parkingFence=_xileParkingRuntime.combineParkingFences(parkingFence,_xileParkingRuntime.parkingContextFence(S.parkingContext));';
add(W,readOriginal,`  // Use only the original reviewed map foot as a separately identified source.
  if(["preparePickup","depart"].includes(n.op)){
   const me=h.people[t],permitSource=me?.caravan?.vehicleParking?.pickup?.proof?.source;
   const native=n.op==="depart"&&permitSource!==__xlMapPark.reviewedMapFootSource?null:
    (!S.footAuthority||permitSource===__xlMapPark.reviewedMapFootSource)?await _xileParkingRuntime.readParkingCurrentMap(e,t,me,f.version):null;
   if(native){const mapped=await __xlMapPark.readReviewedMapParkingFoot(e,t,n,me,d,native,_xileParkingRuntime);
    if(mapped){S.footAuthority=mapped.proof;S.parkingMap=native.map;S.parkingContext=native;parkingFence=mapped.fence}}
   if(n.op==="depart"&&permitSource===__xlMapPark.reviewedMapFootSource&&S.footAuthority?.source!==__xlMapPark.reviewedMapFootSource)S.footAuthority=null;
  }
`+readOriginal);
add(W,'if(pursuitBefore&&["dispatch","pursuit"].includes(pursuitBefore.stage)&&S&&S.room===pursuitBefore.room&&u>=pursuitBefore.arrival&&!h.people[t].incident&&!h.people[t].armory?.case||(G=pt(',
 'const __xlParkBefore=e[u2]===!0&&n.type==="vehicleParking"&&["depart","park"].includes(n.op)?h.people[t]?.caravan?.vehicleParking:null;\nif(pursuitBefore&&["dispatch","pursuit"].includes(pursuitBefore.stage)&&S&&S.room===pursuitBefore.room&&u>=pursuitBefore.arrival&&!h.people[t].incident&&!h.people[t].armory?.case||(G=pt(');
add(W,':null)),__g10QaProof1147&&(G!==0||B)',':null)),__xlParkBefore&&G===0&&(parkingFence=_xlRegisteredParkingCAS.combine(parkingFence,await __xlMapPark.stagedParkingMapWitness(e,t,h.people[t],__xlParkBefore,n,d))),__g10QaProof1147&&(G!==0||B)');
add(V,'function A8(t,e,n,o,A,r,s=!1){let i=f9(e,n,o,r),a=i??r?.footAuthority,f=V[M4(e)];if(!a||!i&&a.source!==(s?"server-owned-motion-preview":"server-owned-motion-receipt")',
 'function A8(t,e,n,o,A,r,s=!1){let mapped=r?.footAuthority?.source==="server-owned-reviewed-map-foot",i=mapped?null:f9(e,n,o,r),a=i??r?.footAuthority,f=V[M4(e)];if(!a||!i&&!mapped&&a.source!==(s?"server-owned-motion-preview":"server-owned-motion-receipt")');
add(V,'!a.position.every(Number.isSafeInteger)||!f||!A)return null;let[c,h]=a.position;',
 '!a.position.every(mapped?Number.isFinite:Number.isSafeInteger)||!f||!A)return null;let[c,h]=a.position;');
add(V,'source:i?"server-owned-parking-foot":"server-owned-motion-receipt",uid:a.uid,actorCid:a.actorCid,actorGeneration:a.actorGeneration',
 'source:i?"server-owned-parking-foot":mapped?"server-owned-reviewed-map-foot":"server-owned-motion-receipt",uid:a.uid,actorCid:a.actorCid,actorGeneration:a.actorGeneration');
add(M," AS commerce,\n json_extract(p.body,'$.cid') cid"," AS commerce,\n json_extract(p.body,'$.caravan.vehicleParking.footHead.mapArrival.receiptId') AS mapParkReceipt,\n json_extract(p.body,'$.caravan.vehicleParking.footHead.mapArrival.groundSeq') AS mapParkSeq,\n json_extract(p.body,'$.cid') cid");
add(M,'function Tk({view:t,original:e,readClock:n,activeRelease:o,redirects:i,onJourneyHold:r}){let s=Ul(t,v9,r,e),a=s&&Ul(t,Bk,r,e);',
 'function Tk({view:t,original:e,readClock:n,activeRelease:o,redirects:i,onJourneyHold:r}){let s=Ul(t,v9,r,e),a=s&&Ul(t,Bk,r,e);const __parkGuard=v9+__xlMapPark.originalParkStillCurrent,__parked=s&&Ul(t,__parkGuard,r,e);');
add(M,'_=[...Z,Y,f.revision];return{verified:!0,user:d,scope:k,pin:f,bundleDigest:u,releaseDigest:p,subject:x,version:I,record:S,clock:g,worldVersion:m.worldVersion,visibleUnits:O,...J,',
 '_=[...Z,Y,f.revision];let __currentPark=null;const __canCheckPark=!!(m.mapParkReceipt&&S?.ground?.pose?.scene==="street"&&m.mapParkSeq===S.ground.pose.seq&&!m.occupied&&!S?.transit?.saved&&!S?.air?.trip&&!S?.link?.trip);return{canCheckPark:__canCheckPark,parkingCheckpoint(){return !S||C?.migrate||m.occupied||M.active?null:{key:C?.key??Y,scope:k,subject:x,version:I,pin:f,record:S}},async readArrival(ground){if(!__canCheckPark||!D0(ground,S.ground.pose))return null;__currentPark=await __xlMapPark.readParkMapArrival(h,{user:d,scope:k,...x,revision:m.revision},ground,g);return __currentPark},verified:!0,user:d,scope:k,pin:f,bundleDigest:u,releaseDigest:p,subject:x,version:I,record:S,clock:g,worldVersion:m.worldVersion,visibleUnits:O,...J,');
add(M,'async finish(U){if(U.scope!==k||U.context!==A||U.version!==I||U.context.releaseDigest!==o()||U.arrival!=null)return!1;let $=U.record',
 'async finish(U){if(U.scope!==k||U.context!==A||U.version!==I||U.context.releaseDigest!==o())return!1;const __consume=U.arrival!=null;if(__consume&&(!__currentPark||__currentPark.receiptId!==U.arrival||U.record?.ground?.pose?.seq!==__currentPark.fromSeq+1||U.record.ground.pose.scene!=="street"||!D0(U.record.ground.pose.point,__currentPark.position)))return!1;let $=U.record');
add(M,'let F=L?.attach(R);if(C)return C.finish(Z,R,F);let n0=JSON.stringify({...R,scope:Y});$8(n0.length<=65536);let Q=q=>h.prepare(G?q.replace(v9,Bk):q),',
 'let F=L?.attach(R);if(C){if(!__consume)return C.finish(Z,R,F);const exact=await __parked({db:h,key:Y,subject:x,vehicle:m.vehicle});if(exact.migrate||exact.version!==I||!D0(exact.data,C.data))return!1;return exact.finish(Z,R,F)}let n0=JSON.stringify({...R,scope:Y});$8(n0.length<=65536);let Q=q=>h.prepare(__consume?q.replace(v9,__parkGuard):G?q.replace(v9,Bk):q),');
add(M,'l||(v.journey=x.read(f),w1(v.journey.ok&&(!v.journey.pose||!R)),',
 'l||((d.canCheckPark&&!B&&!O&&!N&&!J&&(await d.readArrival(M))?.verified===!0)&&(v.parkArrivalPending=!0),v.journey=x.read(f),w1(v.journey.ok&&(!v.journey.pose||!R)),');
add(M,'L={host:rk({view:v,original:H,index:I,openActor:E,read:G}),original:H,view:v};',
 'L={host:rk({view:v,original:H,index:I,openActor:E,read:G}),original:H,view:v,openActor:E};');
add(M,'let S=()=>D({XL_MAP_296_ASSETS:C});ca(C,S),ca(j.XILE_DB,S)',
 'let S=()=>D({XL_MAP_296_ASSETS:C});if(j.XILE_DB&&v.pathname==="/api/world/world63/society")__xlMapPark.installRegisteredParkMap(j.XILE_DB,async(nativeEnv,user)=>{if(p()!==o)return null;const {openActor}=await S();const owner=await openActor(nativeEnv,{user,pin:A,action:"pose",bundleDigest:n,releaseDigest:o});return owner.parkingCheckpoint()});ca(C,S),ca(j.XILE_DB,S)');
function one(s,old,newText){if(s.split(old).length!==2)throw Error('packed parking anchor not unique: '+old.slice(0,95));return s.replace(old,newText)}
export async function composePackedReviewedParking(modules,shared){
 for(const [name,hash] of Object.entries(sourceHashes)){
  if(typeof modules[name]!=='string'||await digest(modules[name])!==hash)throw Error('wrong deployed module '+name);
 }
 if(typeof shared!=='string'||!shared.includes('const owners=new WeakMap()')||shared.includes('world63-map296-runtime.mjs'))throw Error('missing dedicated shared provider');
 const out={...modules};
 for(const x of edits)out[x.module]=one(out[x.module],x.old,x.replacement);
 for(const name of [W,M]){if(out[name].includes(importLine))throw Error('provider already installed');out[name]=importLine+out[name];}
 const restored={...out};
 for(const name of [W,M]){if(!restored[name].startsWith(importLine))throw Error('missing imported provider');restored[name]=restored[name].slice(importLine.length)}
 for(const x of [...edits].reverse())restored[x.module]=one(restored[x.module],x.replacement,x.old);
 for(const name of Object.keys(modules))if(restored[name]!==modules[name])throw Error('inverse mismatch '+name);
 out['world63-reviewed-park-handoff.mjs']=shared;
 const hashes={};for(const name of [...new Set(edits.map(x=>x.module)),'world63-reviewed-park-handoff.mjs',E])hashes[name]=await digest(out[name]);
 return {modules:out,hashes,edits:edits.length,originalModules:Object.keys(modules).length,unchanged:Object.keys(modules).filter(n=>out[n]===modules[n]).length};
}
