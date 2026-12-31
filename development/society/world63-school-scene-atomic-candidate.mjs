// Isolated candidate ONLY. No HTTP source, production config, or automatic
// installation. A future separately reviewed release must connect the very
// same provider instance to the original authenticated school owner.
const providers=new WeakMap(),locations=new WeakSet();
const hash=v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
const positive=n=>Number.isSafeInteger(n)&&n>0;
const text=s=>typeof s==='string'&&s.length>0&&s.length<=256;
export const schoolSceneCommand=a=>a?.type==='school'&&['attend','practice'].includes(a.op)&&Object.hasOwn(a,'schoolScene');
export function installIsolatedSchoolSceneProvider(db,owner){
 if(!db?.prepare||typeof owner!=='function'||providers.has(db))throw Error('isolated school scene provider unavailable');
 providers.set(db,owner);
 return ()=>{if(providers.get(db)===owner)providers.delete(db)};
}
// These are only narrowing fields from the original opening receipt; never
// a client-supplied proof of authorization, room coordinate or storage key.
export function validSchoolOpening(a,p,scope){
 if(!schoolSceneCommand(a))return false;
 const q=a.schoolScene;
 return !!q&&typeof q==='object'&&!Array.isArray(q)&&Object.keys(q).every(k=>['scope','cid','generation','pin','seq','door','level','room'].includes(k))&&
  hash(scope)&&q.scope===scope&&text(q.cid)&&q.cid===p?.cid&&positive(q.generation)&&q.generation===(p.generation??1)&&
  positive(q.seq)&&text(q.door)&&positive(q.level)&&q.pin&&typeof q.pin==='object';
}
export async function readSchoolSceneCandidate(env,user,command,person,scope,worldVersion,clock){
 if(!validSchoolOpening(command,person,scope))return null;
 const db=env.XILE_DB,provider=providers.get(db);if(!provider)return null;
 const current=()=>env.XILE_DB===db&&providers.get(db)===provider;
 try{
  const q=await provider(env,user,command.schoolScene,command);
  if(!current()||q?.verified!==true||q.sourceKind!=='committed-signed-map-scene-v1'||q.schoolLocationEquivalent!==true||q.kind!=='school'||q.sourceWorldVersion!==worldVersion||q.request!==command.request||q.operation!==command.op||
     q.scope!==scope||q.subject?.cid!==person.cid||q.subject.generation!==(person.generation??1)||q.source?.person!==command.person||q.source.school!==person.students?.[command.person]?.school||
     q.door!==command.schoolScene.door||q.level!==command.schoolScene.level||q.seq!==command.schoolScene.seq||typeof q.atomicSchoolFence!=='function')return null;
  const location=Object.freeze({scope,cid:person.cid,generation:person.generation??1,person:command.person,
   school:q.source.school,door:q.door,level:q.level,operation:command.op,request:command.request});
  locations.add(location);
  return {location,finish:async()=>{
   if(!current())return null;
   const fence=await q.atomicSchoolFence({user,worldVersion,clock,command});
   return current()?fence:null;
  }};
 }catch{return null}
}
export function schoolLocationEquivalent(location,person,command,school,level){
 return locations.has(location)&&location.cid===person?.cid&&location.generation===(person.generation??1)&&
  command.request===location.request&&command.op===location.operation&&command.person===location.person&&
  school?.index===location.school&&school.id===location.door&&level===location.level;
}

// Candidate only. No national entry registration. A future live integration
// must carry request-specific authority independently of database identity.
const reviewed=new WeakMap();
export function installReviewedSchoolSceneProvider(db,options,provider){
 const {asset,pin,bundleDigest,releaseDigest,activeRelease}=options??{};
 const previous=reviewed.get(db);
 // A failed renewal must not retain the former authorization. An isolated
 // fixture's explicit provider, if present, is never replaced or removed.
 if(previous){
  reviewed.delete(db);
  if(providers.get(db)===previous)providers.delete(db);
 }
 if(!db?.prepare||providers.has(db)||!asset||typeof asset!=='object'||!pin||!hash(pin.manifestDigest)||!hash(bundleDigest)||!hash(releaseDigest)||
    typeof activeRelease!=='function'||activeRelease()!==releaseDigest||typeof provider!=='function')return false;
 const guarded=async(...args)=>activeRelease()===releaseDigest?provider(...args):null;
 reviewed.set(db,guarded);
 providers.set(db,guarded);
 return true;
}
