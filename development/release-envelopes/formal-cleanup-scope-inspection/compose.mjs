// Source-only patch composer; exact existing private owner, no new production
// binding, no secret read/export, no write op. Reviewer/release owner decides.
import {createHash} from 'node:crypto';
const expected='5073ce005aa344e14c7133e52f8fa390f913f49e';
const blob=s=>createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('cleanup inspection anchor mismatch');return s.replace(a,b)};
export function composeOriginalCleanupInspection(source){
 if(typeof source!=='string'||blob(source)!==expected)throw Error('exact original owner source pin required');
 let out=once(source,"!['inspect','run','close'].includes(input.op)","!['inspect','run','close','inspect-close'].includes(input.op)");
 out=once(out,"env.WORLD63_NPC_ENTRY_ACTIVE==='owner-cleanup-entry-v1'&&input.op!=='close'","env.WORLD63_NPC_ENTRY_ACTIVE==='owner-cleanup-entry-v1'&&!['close','inspect-close'].includes(input.op)||input.op==='inspect-close'&&env.WORLD63_NPC_ENTRY_ACTIVE!=='owner-cleanup-entry-v1'");
 out=once(out,"first=await permit(env,ordinals[0],input.op==='close')","first=await permit(env,ordinals[0],input.op==='close'||input.op==='inspect-close')");
 out=once(out,"  // First pilot is one NPC, remaining scopes may run bounded groups only.",`  // Read only. This can inspect the exact old signed cleanup scope even
  // while calendar/processed business clocks differ or the world is paused.
  // Do not return scope bytes, signature, owner identity, CID or private row.
  if(input.op==='inspect-close'){
   const j=first.j,x=first.x,exactOriginal=ordinals.length===1&&ordinals[0]===46&&x.epochId==='national-initial-world.formal.v2'&&x.epochAt===1802479753842&&j.firmKey==='402'&&entryRole(j)===0&&j.shiftStart===1804741582031&&j.shiftEnd===1804755982031&&j.budgetMax===12;
   let sourceMatched=false;
   if(exactOriginal){try{
    const r=await get(env.XILE_DB,\`SELECT count(*) n FROM world63_formal_entry_actor_decisions d JOIN world63_formal_job_choice_receipts j ON j.epoch_id=d.epoch_id AND j.epoch_at=d.epoch_at AND j.ordinal=d.ordinal AND j.cid=d.cid AND j.generation=d.generation AND j.post_receipt=d.post_receipt WHERE d.scope_hash=? AND d.epoch_id=? AND d.epoch_at=? AND d.ordinal=46 AND d.generation=1 AND j.firm_key='402' AND j.role_key='base:0' AND j.site_id='district-33-6:1/base-0' AND j.outcome='candidate-selected' AND j.shift_start=? AND j.shift_end=? AND j.wage_quote=12\`,first.scopeHash,x.epochId,x.epochAt,j.shiftStart,j.shiftEnd);
    sourceMatched=r?.n===1;
   }catch{return reply({error:'cleanup-source-unavailable',writes:0},503)}}
   return reply({ok:true,op:'inspect-close',scopeVerified:true,cohortSize:ordinals.length,originalSingleBakeryScope:exactOriginal,originalSourceMatched:sourceMatched,authorizesClose:false,authorizesPay:false,attendanceConfirmed:false,writes:0});
  }
  // First pilot is one NPC, remaining scopes may run bounded groups only.`);
 return Object.freeze({source:out,originalBlob:expected,mayMount:false,writes:0,addsScopeAuthority:false});
}
