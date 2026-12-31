// Geometry-only historic sidecar. Trust is the already verified child-map
// manifest; a request body, a nearest address, and a local browser record
// cannot nominate a historic doorway or an original room plan.
import {expectRevision,requirePin,sameRevision,rectangle} from './city2d-map-contract.js';
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isSafeInteger)&&p.every(v=>v>=0);
const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){for(const v of Object.values(x))freeze(v);Object.freeze(x)}return x};
const verify=(ok,msg)=>{if(!ok)throw Error(msg)};
const basePin=freeze({world:'YD',major:1,minor:0,frame:'XL-KM-SE-1',unitsPerMetre:24,
 revision:'xl-map-02-05f56dbbb7a3b6f9ac5af2f9',manifestDigest:'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'});
const sourceProofs=freeze([
 {commit:'918d6cdfb2022e49ba353864b1c444e00fde1989',path:'development/society/world63-road-preserved-housing-proof-R538.json',
   gitBlob:'fa0e0f22267c3a5154e2464bc4dcd7e6beb1e0cf',digest:'7b78ee0e0d8a2c35e96a85fcbb9822f49a3f0b4f6f593d2fa824306d4188f47c'},
 {commit:'918d6cdfb2022e49ba353864b1c444e00fde1989',path:'development/society/world63-next-housing-tranche-20-proof.json',
   gitBlob:'0d8886bed76bb5234fdb1baf2dd158b199f173c6',digest:'867fefa8233983da9b1bf8517f58e17489933c1b6b7326d2fc451424fd3f8161'}
]);
const rosterDigest='e3df89e22e35ff71229b0fa66359ded2a7ddbe3b008a9bd2f79ce783a6f9c0f3';
const path='historic-native-doors-v1.json',rosterPath='historic-native-door-original-proof-v1.json';
export const historicNativeGeometryContract=freeze({format:'historic-native-door-v1',basePin,sourceProofs,rosterDigest,path,rosterPath});
const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
async function bytes(read,ref,pin,max=4*1024*1024) {
 verify(hex(ref?.digest)&&Number.isSafeInteger(ref.bytes)&&ref.bytes>0&&ref.bytes<=max,'invalid historic descriptor');
 const b=await read(ref.path,pin);
 verify((b instanceof Uint8Array||b instanceof ArrayBuffer)&&b.byteLength===ref.bytes,'historic bytes mismatch');
 const copy=new Uint8Array(b instanceof ArrayBuffer?b.slice(0):b);
 verify(await hash(copy)===ref.digest,'historic digest mismatch');
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(copy));
}
const verified=new WeakSet();
export const verifiedHistoricNativeSidecar=index=>verified.has(index);
// `view` is the existing host-opened immutable signed map snapshot. The
// current map's own verified manifest supplies the digest, not an argument
// chosen by the client. The body names the parent geometry pin and child
// revision *without* the child manifest digest (avoids a hash cycle).
export async function openHistoricNativeSidecar({view,read,readPin=()=>view.pin,verifyNativeGeometry}={}) {
 const pin=freeze(structuredClone(requirePin(view?.pin))),ref=structuredClone(view.manifest?.historicNativeDoors);
 if(!ref)return null; // existing signed production maps do not invent a sidecar
 expectRevision(readPin(),pin);
 verify(typeof read==='function'&&typeof verifyNativeGeometry==='function'&&
   ref.format===historicNativeGeometryContract.format&&ref.path===path&&ref.targetRevision===pin.revision&&
   sameRevision(ref.basePin,basePin)&&!sameRevision(pin,basePin)&&ref.roster?.path===rosterPath&&ref.roster?.digest===rosterDigest,
   'historic descriptor not bound to signed child');
 const roster=await bytes(read,ref.roster,pin,128*1024),body=await bytes(read,ref,pin);
 verify(Array.isArray(roster)&&roster.length===520&&body?.format===historicNativeGeometryContract.format&&
   sameRevision(body.basePin,basePin)&&body.targetRevision===pin.revision&&same(body.sourceProofs,sourceProofs)&&
   Array.isArray(body.rows)&&body.rows.length===520,'invalid historic source coverage');
 const original=new Map(roster.map(r=>[r.id,r])),rows=new Map();
 verify(original.size===520,'duplicate original door');
 for(const row of body.rows){
  const old=original.get(row?.id);
  verify(old&&!rows.has(row.id)&&/^road-\d+$/.test(row.id)&&same(row.point,old.p)&&point(row.point)&&
   row.district===old.d&&view.districtAt(...row.point)===old.d&&!view.districtFor(row.id)&&
   row.levels===old.levels&&row.originalUse===(old.use??'residential')&&
   rectangle(row.collisionHull)&&row.collisionHull.every(Number.isSafeInteger)&&
   Number.isSafeInteger(row.tileKey)&&row.tileKey>0&&row.formalArchiveRightsAssigned===0&&
   row.originalRegisteredUnits===(row.originalUse==='residential'?0:null)&&
   Array.isArray(row.originalPlans)&&row.originalPlans.length<=row.levels,
   'historic row/identity conflict');
  const planKeys=new Set();
  for(const plan of row.originalPlans){
   verify(Number.isSafeInteger(plan.floor)&&plan.floor>=1&&plan.floor<=row.levels&&
     typeof plan.room==='string'&&new RegExp('^'+row.id+'(?::'+plan.floor+'|#'+plan.floor+'0[1-4])$').test(plan.room)&&
     !planKeys.has(plan.room)&&typeof plan.path==='string'&&plan.path==='historic-native-plans/'+encodeURIComponent(plan.room)+'.json'&&
     hex(plan.digest)&&Number.isSafeInteger(plan.bytes)&&plan.bytes>0&&plan.bytes<=1024*1024&&
     hex(plan.originalSourceDigest),'unverified historical floor plan reference');
   planKeys.add(plan.room);
  }
  if(row.state==='preserved-native'){
   verify(row.facing==='S'&&Array.isArray(row.approach)&&row.approach.length>=2&&row.approach.length<=128&&
     row.approach.every(q=>Array.isArray(q)&&q.length===2&&q.every(Number.isFinite))&&
     same(row.approach[0],row.point)&&await verifyNativeGeometry(freeze(row),view)===true,'historic geometry no longer verified');
  }else verify(row.state==='measured-replaced'&&row.approach===null&&row.originalPlans.length===0,'unresolved historic geometry');
  rows.set(row.id,freeze(structuredClone(row)));
 }
 verify([...rows.values()].filter(r=>r.state==='preserved-native').length===240,'historic coverage changed');
 expectRevision(readPin(),pin);
 const index=Object.freeze({pin,basePin,read(id){expectRevision(readPin(),pin);return rows.get(id)??null},
   count:rows.size,geometryOnly:true,authorizesWrite:false});
 verified.add(index);
 return index;
}
