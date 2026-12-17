import {makeEffectVerifier,verifyAuthorizedTransitEffect} from './effect.mjs';
const columns='execution_id,execution_digest,adoption_digest,motion_digest,scope,kind,multiplier_bp,effective_ms,ends_ms,confirmed_ms,funding_mode,budget_minor,budget_record_digest';
const find='SELECT '+columns+' FROM xile_verified_site_effect_v1 WHERE execution_id=?';
const time=n=>Number.isSafeInteger(n)&&n>=0;
export function makeD1PolicyStore(db){
 return {
  read:id=>db.prepare(find).bind(id).first(),
  async insert(p){
   const args=[p.id,p.executionDigest,p.adoptionDigest,p.motionDigest,p.scope,p.kind,p.multiplierBp,p.effectiveAt,p.endsAt,p.confirmedAt,p.fundingMode,p.budgetMinor,p.budgetRecordDigest];
   const binds=args.map((_,i)=>'?'+(i+1)).join(',');
   // Check trusted World time again in the same SQL statement that makes the rule visible.
   const cmd='INSERT INTO xile_verified_site_effect_v1 ('+columns+') SELECT '+binds+
     ' FROM xile_world_now w WHERE w.world_ms>=?10 AND w.world_ms<?8';
   return (await db.prepare(cmd).bind(...args).run()).meta.changes===1;
  },
  async status(scope){
   return (await db.prepare('SELECT kind,multiplier_bp,effective_ms,ends_ms,CASE WHEN w.world_ms<effective_ms THEN \'scheduled\' WHEN w.world_ms<ends_ms THEN \'active\' ELSE \'expired\' END AS phase FROM xile_verified_site_effect_v1 CROSS JOIN xile_world_now w WHERE scope=? ORDER BY effective_ms DESC LIMIT 20').bind(scope).all()).results;
  }
 };
}
export function makePolicyExecutor({pins,store,readWorldTime}){
 const verify=makeEffectVerifier(pins);
 return Object.freeze({
  async execute(bundle){
   // Verify evidence even on replays; never treat a known ID as authorization.
   const now=await readWorldTime();
   const confirmed=bundle?.execution?.body?.confirmedAt;
   if(!time(now)||!time(confirmed)||now<confirmed)throw Error('INVALID_WORLD_TIME');
   const verified=await verifyAuthorizedTransitEffect(verify,bundle,confirmed);
   const prior=await store.read(verified.id);
   if(prior){
    if(prior.execution_digest!==verified.executionDigest)throw Error('EXECUTION_ID_CONFLICT');
    return {status:'already-recorded'};
   }
   if(now>=verified.effectiveAt)throw Error('EXECUTION_WINDOW_CLOSED');
   let written;
   try{written=await store.insert(verified)}catch(e){
    const rival=await store.read(verified.id);
    if(rival?.execution_digest===verified.executionDigest)return {status:'already-recorded'};
    throw e;
   }
   if(!written)throw Error('EXECUTION_WINDOW_CLOSED');
   return {status:'recorded'};
  },
  async publicStatus(){
   return {scope:'xile-local',effects:await store.status('xile-local')};
  }
 });
}
