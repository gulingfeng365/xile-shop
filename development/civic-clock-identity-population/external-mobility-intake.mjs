
const hex=/^[a-f0-9]+$/;
const token=/^[A-Za-z0-9._:-]{1,120}$/;
const bytes=x=>Uint8Array.from(x.match(/../g),v=>parseInt(v,16));
const toHex=x=>Array.from(new Uint8Array(x),v=>v.toString(16).padStart(2,'0')).join('');
const need=(ok,s)=>{if(!ok)throw Error(s);};
export function prepareSignedExternalMigration({db,keys}){
 need(db?.prepare&&Array.isArray(keys),'missing private mobility authority');
 const trusted=new Map(keys.filter(k=>k?.role==='fictional-mobility-source'&&k.active===true&&token.test(k.id)&&k.publicKey?.length===64&&hex.test(k.publicKey)).map(k=>[k.id,k]));
 return async event=>{
  const {eventId,subject,kind,worldMs,clockRevision,keyId,signature}=event??{};
  need(token.test(eventId??'')&&/^external:[A-Za-z0-9._:-]{3,120}$/.test(subject??'')&&['arrival','departure','death'].includes(kind)
    &&Number.isSafeInteger(worldMs)&&worldMs>=0&&Number.isSafeInteger(clockRevision)&&clockRevision>=1
    &&typeof signature==='string'&&signature.length===128&&hex.test(signature),'invalid mobility event');
  const ref=trusted.get(keyId);need(ref,'untrusted mobility signer');
  const body=new TextEncoder().encode(JSON.stringify(['xile-external-mobility/1',eventId,subject,kind,worldMs,clockRevision,keyId]));
  const key=await crypto.subtle.importKey('raw',bytes(ref.publicKey),{name:'Ed25519'},false,['verify']);
  need(await crypto.subtle.verify('Ed25519',key,bytes(signature),body),'invalid mobility receipt signature');
  const digest=toHex(await crypto.subtle.digest('SHA-256',body));
  const prior=await db.prepare('SELECT source_digest,signature FROM xile_civic_external_mobility WHERE event_id=?').bind(eventId).first();
  if(prior){need(prior.source_digest===digest&&prior.signature===signature,'conflicting mobility replay');return {replayed:true};}
  await db.prepare(`INSERT INTO xile_civic_external_mobility(event_id,subject,kind,world_ms,clock_revision,source_digest,key_id,signature)
    VALUES(?,?,?,?,?,?,?,?)`).bind(eventId,subject,kind,worldMs,clockRevision,digest,keyId,signature).run();
  return {replayed:false};
 };
}
