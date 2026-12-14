/** Immutable private projection choice for one target; late source prewarming
 * or key rotation must not silently mix two checkpoint provenance formats. */
const H=/^[a-f0-9]{64}$/,I=/^c38-ref-[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/,F=Object.freeze;
const fields=['id','planDigest','npcManifest','crosswalkRoot','directoryRoot'];
const is=(r,s)=>typeof s==='string'&&r.test(s);
const need=(x,m)=>{if(!x)throw Error('v3-projection-source-mode:'+m);};
const own=(x,keys)=>Object.fromEntries(keys.map(k=>[k,x[k]]));
const same=(x,y,keys)=>keys.every(k=>x?.[k]===y?.[k]);

export function createV3ProjectionSourceChoiceStore(db){
 need(typeof db?.prepare==='function','private-d1');
 const q=(sql,...x)=>(typeof db.withSession==='function'?db.withSession('first-primary'):db).prepare(sql).bind(...x);
 const tuple=p=>{
  need(is(I,p?.id)&&fields.slice(1).every(k=>is(H,p[k])),'target');
  return fields.map(k=>p[k]);
 };
 const where='election_id=? AND plan_digest=? AND npc_manifest=? AND crosswalk_root=? AND directory_root=?';
 const read=async p=>{
  const x=await q(`SELECT mode,seal_root FROM xile_ref_v3_source_station_projection_choice WHERE ${where}`,...tuple(p)).first();
  if(!x)return null;
  need(x.mode==='legacy'?x.seal_root===null:x.mode==='sealed'&&is(H,x.seal_root),'invalid-projection-choice');
  return F({...own(p,fields),mode:x.mode,sealRoot:x.seal_root});
 };
 return F({read,async firstCheckpoint(p){
   const x=await q(`SELECT json_extract(body,'$.sourceSealRoot') AS seal_root FROM xile_ref_station_v3_projection_checkpoint
    WHERE ${where} ORDER BY part LIMIT 1`,...tuple(p)).first();
   return x?F({sourceSealRoot:x.seal_root}):null;
  },async choose(p,sealRoot){
   need(sealRoot===null||is(H,sealRoot),'expected-seal');
   await q(`INSERT INTO xile_ref_v3_source_station_projection_choice(election_id,plan_digest,npc_manifest,crosswalk_root,directory_root,mode,seal_root)
    VALUES(?,?,?,?,?,?,?) ON CONFLICT(election_id) DO NOTHING`,...tuple(p),sealRoot?'sealed':'legacy',sealRoot).run();
   const x=await read(p);need(x,'target-evidence-changed');return x;
  }});
}
export function createPinnedV3SourceProjectionPolicy({reader,choices}={}){
 need([reader?.readSeal,reader?.readPart,reader?.verifySeal,reader?.verifyPacked,choices?.read,choices?.firstCheckpoint,choices?.choose]
  .every(f=>typeof f==='function'),'private-read-mode');
 return async function reusableSourceFor(pin,{select}={}) {
  // Only bound original-roster aliases use the new station source seal.
  if(!pin?.rosterBinding)return undefined;
  let choice=await choices.read(pin),seal;
  if(!choice&&select===true){
   const prior=await choices.firstCheckpoint(pin);
   if(prior){
    need(prior.sourceSealRoot===null,'preexisting-unpinned-sealed-history');
   }else{
    seal=await reader.readSeal(pin.npcManifest);
   }
   choice=await choices.choose(pin,seal?.sealRoot??null);
  }
  if(!choice)return undefined;
  need(same(choice,pin,fields),'wrong-target');
  if(choice.mode==='legacy')return undefined;
  // If the original selected seal was later revoked or replaced, do not
  // mix old checkpoint membership roots with the new signing epoch.
  if(!seal)seal=await reader.readSeal(pin.npcManifest);
  need(seal?.sealRoot===choice.sealRoot,'chosen-seal-is-no-longer-current');
  return F({...reader,readSeal:async manifest=>{
   need(manifest===pin.npcManifest,'different-source');await reader.verifySeal(seal);return seal;
  }});
 };
}
