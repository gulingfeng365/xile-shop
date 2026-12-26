// The public entry uses an existing session reader and a dedicated D1. No
// formal DB, account, token, clock or map mutation reaches the synthetic owner.
import {openHouseholdDemand} from './world63-household-demand-owner.mjs';
import {approvedHouseholdOwner} from './world63-household-demand-family.mjs';
import {protectedHouseholdExperience,householdExperiencePath} from './world63-household-demand-experience.mjs';
import {admittedWorldClock} from './world-clock-contract.mjs';
export const householdScope=Object.freeze({pilotId:'trial-household-jinghu',epoch:'synthetic.household.trial.1',mode:'isolated-nonplayer-v1'});

export function householdBinding(env){
 const db=env?.POP_HOUSEHOLD_PILOT_DB,uid=env?.WORLD63_POP_HOUSEHOLD_UID;
 if(env?.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env.SOCIETY!=='enabled'||
  env.WORLD63_POP_HOUSEHOLD_ID!==householdScope.pilotId||env.WORLD63_POP_HOUSEHOLD_EPOCH!==householdScope.epoch||
  env.WORLD63_POP_HOUSEHOLD_ACTIVE!==householdScope.mode||typeof uid!=='string'||!uid.trim()||
  !db?.prepare||!db?.batch||!env.XILE_DB?.prepare||Object.keys(env).some(k=>k!=='POP_HOUSEHOLD_PILOT_DB'&&env[k]===db))
  return null;
 return {uid,db};
}
export function householdPage(url,env,uid){
 return url?.pathname==='/open-world'&&url.searchParams.size===1&&url.searchParams.get('pop-household-pilot')==='1'&&
  typeof uid==='string'&&householdBinding(env)?.uid===uid;
}

// The dedicated household sandbox needs the original bank triggers, so it
// must NOT reuse the occupation pilot DB or its incompatible marker. Its
// own schema never includes a sessions table, login or production record.
export const managedHouseholdTable=`(type='table' AND name='_cf_KV' AND replace(replace(sql,char(10),''),' ','')='CREATETABLE_cf_KV(keyTEXTPRIMARYKEY,valueBLOB)WITHOUTROWID')`;
export const householdCatalog=`NOT EXISTS(SELECT 1 FROM sqlite_master WHERE lower(name) NOT GLOB 'sqlite_*'
 AND lower(name)!='_cf_metadata' AND NOT ${managedHouseholdTable} AND NOT (
  type='table' AND name IN('household_trial_meta','users','bank_accounts','society_world','society_entities','society_receipts','anchor')
  OR type='trigger' AND name IN('society_guard','society_post','household_receipt_guard','household_proof_locked','household_proof_kept')
  OR type='index' AND name IN('society_bank_history','society_changes')))
 AND (SELECT count(*) FROM sqlite_master WHERE type='trigger' AND name IN('society_guard','society_post',
   'household_receipt_guard','household_proof_locked','household_proof_kept'))=5`;

const hidden=()=>Response.json({ok:false,code:'unavailable'},{status:404,headers:{
 'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',Vary:'Cookie','Referrer-Policy':'no-referrer'}});
const {pilotId,epoch,mode}=householdScope;
async function admittedTrial(db){
 const row=await db.prepare(`SELECT actor,proof,frames,version FROM household_trial_meta,society_world
  WHERE pilot_id=? AND epoch=? AND mode=? AND (SELECT count(*) FROM household_trial_meta)=1
   AND ${householdCatalog} AND (SELECT count(*) FROM users)=4 AND (SELECT count(*) FROM bank_accounts)=4
   AND NOT EXISTS(SELECT 1 FROM users WHERE id!=username OR password_hash!='' OR password_salt!='' OR created_at!='' OR balance!=0)`)
  .bind(pilotId,epoch,mode).first();
 if(!row)return null;
 const actor=row.actor,proof=JSON.parse(row.proof),frames=JSON.parse(row.frames);
 if(proof.epoch!==epoch||proof.household?.holder!==actor||proof.household?.members?.length!==4||
  !Array.isArray(frames)||frames.length<6||frames.length>32)return null;
 const current=frames.find(f=>f.version===row.version);
 if(!current)return null;
 // These are bounded, previously admitted dual-clock samples taken by the
 // operator during a synthetic rehearsal. No clock increments, position,
 // payroll instruction or account data are received from this client.
 const clock=admittedWorldClock(current.clock,{dual:true});
 const env={SOCIETY:'sandbox',SOCIETY_WORLD_EVENTS:'isolated',SOCIETY_HOME_MARKET:'isolated',
  WORLD63_DUAL_PHASE:'isolated-v1',WORLD63_HOUSEHOLD_DEMAND:'isolated-v1',XILE_DB:db,
  WORLD_CLOCK:{fetch:()=>Response.json(clock)}};
 const readProof=({version,worldMs})=>version===current.version&&worldMs===clock.worldMs?{...proof,version,worldMs}:null;
 const trial=openHouseholdDemand({env,actor,readProof},approvedHouseholdOwner);
 return {trial,authorizedStep:version=>frames.find(f=>f.version===version)?.operation??null};
}

export function createProtectedHouseholdPilot({enabled=false,authorize}={}){
 if(enabled!==true||typeof authorize!=='function')return async()=>hidden();
 return async(request,env)=>{
  const url=new URL(request.url),binding=householdBinding(env);
  if(!binding||url.protocol!=='https:'||url.pathname!==householdExperiencePath||url.search||url.hash||
    request.headers.get('X-Xile-Map-Mode')!=='national-63')return hidden();
  try{
   const uid=await authorize(request,env);
   if(uid!==binding.uid)return hidden();
   const options=await admittedTrial(binding.db);
   if(!options)return hidden();
   return await protectedHouseholdExperience({enabled:true,origin:url.origin,allowedUid:binding.uid,authorize:()=>uid,...options})(request);
  }catch{return hidden()}
 };
}
