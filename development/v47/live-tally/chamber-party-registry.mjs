// The game party directory does not create candidates, sign a slate or enter a ballot.
export const partyIdPattern=/^(?:democratic-alliance|social-democratic|conservative|party-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/u;
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const publicText=/[\p{Cc}\p{Cf}\p{Cs}]/u;
const primary=db=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
const bad=(status,code)=>({ok:false,status,code});
const view='xile_chamber_active_party_registry';
const format=({id,name,manifesto})=>({id,name,manifesto});
export function parsePartyRegistration(input){
 if(!input||Array.isArray(input)||Object.keys(input).sort().join(',')!=='action,manifesto,name,requestId'||input.action!=='register-party'||
  typeof input.name!=='string'||typeof input.manifesto!=='string'||typeof input.requestId!=='string'||!uuid.test(input.requestId)||
  input.name.length>120||input.manifesto.length>1200)return null;
 const name=input.name.normalize('NFKC').trim().replace(/ +/gu,' ');
 const manifesto=input.manifesto.normalize('NFC').trim();
 if(!/^[\p{L}\p{N}][\p{L}\p{N} ·.()\-]{1,39}$/u.test(name)||!/[\p{L}]/u.test(name)||
  [...manifesto].length>600||publicText.test(manifesto))return null;
 return {id:'party-'+input.requestId,requestId:input.requestId,name,nameKey:name.toLowerCase(),manifesto};
}
export async function listRegisteredParties(db,{frozenWorldMs=null}={}){
 if(frozenWorldMs!==null&&(!Number.isSafeInteger(frozenWorldMs)||frozenWorldMs<0))throw Error('party-freeze-required');
 const cx=primary(db);const q=await cx.prepare(`SELECT party_id id,display_name name,manifesto FROM ${view}
  WHERE registered_world_ms IS NULL OR ?1 IS NULL OR registered_world_ms<?1
  ORDER BY registered_world_ms IS NOT NULL,registered_world_ms,party_id LIMIT 10001`).bind(frozenWorldMs).all();
 if(!q.success||!Array.isArray(q.results)||q.results.length>10000)throw Error('party-directory-unavailable');
 return q.results.map(format);
}
export async function assertRegisteredPartySlates(db, frozenWorldMs, slates){
 if(!Array.isArray(slates)||slates.length>2048||slates.some(x=>!partyIdPattern.test(x?.id??'')||typeof x.label!=='string'))
  throw Error('party-slate-shape');
 const labels=new Map((await listRegisteredParties(db,{frozenWorldMs})).map(x=>[x.id,x.name]));
 if(slates.some(x=>labels.get(x.id)!==x.label))throw Error('party-slate-not-registered-before-freeze');
}
export function createPartyRegistrar({db,readPlayerSession}={}){
 if(!db?.prepare||typeof readPlayerSession!=='function')throw Error('party-registrar-unbound');
 return async function register(input,uid){
  if(typeof uid!=='string'||!uid||uid.length>128||!await readPlayerSession(uid))return bad(401,'AUTHENTICATION_REQUIRED');
  const p=parsePartyRegistration(input);if(!p)return bad(400,'INVALID_PARTY_DETAILS');
  const cx=primary(db);
  const lookup=()=>cx.prepare('SELECT party_id id,display_name name,manifesto FROM xile_chamber_party_registration WHERE founder_uid=? AND request_id=?').bind(uid,p.requestId).first();
  const replay=row=>row.name===p.name&&row.manifesto===p.manifesto?{ok:true,party:format(row),replayed:true}:bad(409,'PARTY_REQUEST_MISMATCH');
  const prior=await lookup();if(prior)return replay(prior);
  try{
   const out=await cx.prepare(`INSERT INTO xile_chamber_party_registration
    (party_id,display_name,name_key,manifesto,founder_uid,request_id,registered_world_ms)
    SELECT ?,?,?,?,?,?,w.world_ms FROM xile_world_now w
    WHERE NOT EXISTS(SELECT 1 FROM ${view} p WHERE lower(p.display_name)=?)
    RETURNING party_id id,display_name name,manifesto`).bind(p.id,p.name,p.nameKey,p.manifesto,uid,p.requestId,p.nameKey).first();
   if(out)return {ok:true,party:format(out),replayed:false};
  }catch(error){
   const row=await lookup();if(row)return replay(row);
   if(!/party_name_in_use|UNIQUE constraint failed|party_registration_immutable/i.test(String(error)))throw error;
  }
  const row=await lookup();if(row)return replay(row);
  return bad(409,'PARTY_NAME_IN_USE');
 };
}
