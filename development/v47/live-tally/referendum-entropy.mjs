// Server-only commitment and audit reveal for the fictional NPC model. No routes.
const REVEAL='xile-referendum-entropy-reveal/1';
const ID=/^[A-Za-z0-9_-]{1,64}$/, HASH=/^[a-f0-9]{64}$/;
const ENVELOPE=/^[a-f0-9]{24}\.(?:[a-f0-9]{2}){17,16000}$/;
const encoder=new TextEncoder(),decoder=new TextDecoder('utf8',{fatal:true});
const requestKeys=['id','text','worldMs','registry'];
const publicKeys=[...requestKeys,'model','revision','parser','scores','commitment'];
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const valid=(r,x)=>typeof x==='string'&&r.test(x);
const hex=x=>Array.from(new Uint8Array(x),b=>b.toString(16).padStart(2,'0')).join('');
const unhex=x=>Uint8Array.from(x.match(/../g),b=>parseInt(b,16));
const sha=async data=>hex(await crypto.subtle.digest('SHA-256',encoder.encode(JSON.stringify(data))));
const project=(obj,keys)=>Object.fromEntries(keys.map(k=>[k,obj[k]]));
const need=(ok,code)=>{if(!ok)throw new Error('referendum-entropy:'+code);};
const primary=db=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
const sql=(db,q,...args)=>db.prepare(q).bind(...args);
const read=(db,id)=>sql(db,'SELECT request_digest,commitment,public_lock_json,sealed_lock FROM xile_ref_entropy_lock WHERE contest_id=?',id).first();

function frozenRequest(x){
  need(exact(x,requestKeys)&&valid(ID,x.id)&&typeof x.text==='string'&&x.text.length<=750&&x.text.trim()!==''
    &&Number.isSafeInteger(x.worldMs)&&x.worldMs>=1767225600000&&x.worldMs<=253402271999999&&valid(HASH,x.registry),'invalid-frozen-input');
  return project(x,requestKeys);
}
const requestDigest=input=>sha(['xile-referendum-entropy-request/1',...requestKeys.map(k=>input[k])]);
const vaultContext=(id,req,commitment)=>JSON.stringify(['xile-referendum-entropy-vault/1',id,req,commitment]);

export function newReferendumEntropyVault(key){
  need(key?.type==='secret'&&key.algorithm?.name==='AES-GCM'&&key.algorithm?.length===256
    &&key.usages.includes('encrypt')&&key.usages.includes('decrypt'),'vault-key-required');
  return Object.freeze({async seal(plain,context){
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(context)},key,encoder.encode(plain));
    return hex(iv)+'.'+hex(cipher);
  },async open(envelope,context){
    need(valid(ENVELOPE,envelope),'invalid-vault-envelope');
    const [iv,cipher]=envelope.split('.');
    try{return decoder.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unhex(iv),additionalData:encoder.encode(context)},key,unhex(cipher)));}
    catch{throw new Error('referendum-entropy:vault-open-failed');}
  }});
}

export async function verifyReferendumEntropyReveal(model,reveal,expected){
  need(typeof model?.prepare==='function'&&exact(reveal,['format','id','commitment','certificateDigest','lock','seed','auditDigest'])
    &&reveal.format===REVEAL&&valid(ID,reveal.id)&&reveal.id===expected?.id
    &&valid(HASH,reveal.seed)&&valid(HASH,reveal.commitment)&&reveal.commitment===expected.commitment
    &&valid(HASH,reveal.certificateDigest)&&reveal.certificateDigest===expected.certificateDigest
    &&exact(reveal.lock,publicKeys)&&reveal.lock.id===reveal.id&&reveal.lock.commitment===reveal.commitment,'invalid-audit-reveal');
  frozenRequest(project(reveal.lock,requestKeys));
  const {format,id,commitment,certificateDigest,lock,seed}=reveal;
  const digest=await sha([format,id,commitment,certificateDigest,project(lock,publicKeys),seed]);
  need(digest===reveal.auditDigest,'audit-reveal-digest-mismatch');
  await model.prepare({...project(lock,publicKeys),seed}); // checks canonical model commitment against the seed
  return true;
}

export function newReferendumEntropy({db,model,vault,readCertified}={}){
  need(typeof db?.prepare==='function'&&typeof model?.lock==='function'&&typeof model?.prepare==='function'
    &&typeof model?.publicLock==='function'&&typeof vault?.seal==='function'&&typeof vault?.open==='function'
    &&typeof readCertified==='function','trusted-entropy-services-required');
  function publicRecord(row,id){
    need(row&&valid(HASH,row.request_digest)&&valid(HASH,row.commitment),'missing-entropy-commitment');
    let value;
    try{value=JSON.parse(row.public_lock_json);}catch{need(false,'invalid-stored-public-lock');}
    need(exact(value,publicKeys)&&value.id===id&&value.commitment===row.commitment,'invalid-stored-public-lock');
    return value;
  }
  async function openRecord(row,id){
    const pub=publicRecord(row,id);
    const context=vaultContext(id,row.request_digest,row.commitment);
    let lock;
    try{lock=JSON.parse(await vault.open(row.sealed_lock,context));}catch{need(false,'stored-private-lock-unreadable');}
    need(exact(lock,[...publicKeys,'seed'])&&valid(HASH,lock.seed)
      &&lock.id===id&&lock.commitment===row.commitment&&await requestDigest(frozenRequest(project(lock,requestKeys)))===row.request_digest
      &&JSON.stringify(model.publicLock(lock))===JSON.stringify(pub),'stored-private-lock-mismatch');
    await model.prepare(lock);
    return lock;
  }
  async function reserve(input){
    const frozen=frozenRequest(input),id=frozen.id,req=await requestDigest(frozen),session=primary(db);
    const existing=await read(session,id);
    if(existing){
      need(existing.request_digest===req,'contest-already-bound-to-different-input');
      const lock=publicRecord(existing,id);
      need(await requestDigest(frozenRequest(project(lock,requestKeys)))===req,'stored-contest-input-mismatch');
      return {lock,replayed:true};
    }
    // Pinned model.lock consumes 256 bits from the runtime CSPRNG. Under a race,
    // only the first durable insert wins and only that seed's commitment leaves.
    const raw=await model.lock(frozen),pub=model.publicLock(raw);
    need(exact(raw,[...publicKeys,'seed'])&&valid(HASH,raw.seed)&&exact(pub,publicKeys)&&valid(HASH,pub.commitment)
      &&raw.commitment===pub.commitment&&JSON.stringify(project(pub,requestKeys))===JSON.stringify(frozen),'model-lock-invalid');
    await model.prepare(raw);
    const sealed=await vault.seal(JSON.stringify(raw),vaultContext(id,req,pub.commitment));
    need(valid(ENVELOPE,sealed),'invalid-vault-envelope');
    let write;
    try{
      write=await sql(session,`INSERT INTO xile_ref_entropy_lock(contest_id,request_digest,commitment,public_lock_json,sealed_lock)
        VALUES(?,?,?,?,?)`,id,req,pub.commitment,JSON.stringify(pub),sealed).run();
    }catch{
      // Even if a write response is lost, do not expose or choose any candidate
      // commitment until an authoritative primary read confirms the winner.
    }
    const winner=await read(session,id);
    need(winner&&winner.request_digest===req,'entropy-reservation-not-confirmed-or-conflicting');
    const locked=publicRecord(winner,id);
    need(await requestDigest(frozenRequest(project(locked,requestKeys)))===req,'stored-contest-input-mismatch');
    return {lock:locked,replayed:write?.success!==true||write?.meta?.changes!==1||locked.commitment!==pub.commitment};
  }
  async function loadForCount(id,expectedCommitment){
    // Private internal workflow only: never call from a browser or public route.
    need(valid(ID,id)&&valid(HASH,expectedCommitment),'invalid-count-context');
    const session=primary(db),row=await read(session,id);
    need(row?.commitment===expectedCommitment,'count-commitment-mismatch');
    return openRecord(row,id);
  }
  async function reveal(id){
    // This is an authorized auditor operation, not a public route. In particular,
    // publishing seeds can reveal fictional NPC ballots; this module does not.
    need(valid(ID,id),'invalid-id');
    const proof=await readCertified(id);
    need(proof?.id===id&&proof.state==='certified'&&valid(HASH,proof.digest),'certification-required');
    const session=primary(db),row=await read(session,id);
    const joined=await sql(session,`SELECT e.commitment,e.closed_by_ms,c.evidence_digest,c.certified_at_game_ms
      FROM xile_new_referendum e JOIN xile_ref_certificate c ON c.election_id=e.id WHERE e.id=?`,id).first();
    need(joined&&joined.commitment===row?.commitment&&joined.evidence_digest===proof.digest
      &&Number.isSafeInteger(joined.closed_by_ms)&&joined.closed_by_ms===proof.closedAt
      &&joined.certified_at_game_ms===proof.certifiedAt,'certification-commitment-mismatch');
    const {seed}=await openRecord(row,id),lock=publicRecord(row,id),commitment=row.commitment,certificateDigest=proof.digest;
    const auditDigest=await sha([REVEAL,id,commitment,certificateDigest,lock,seed]);
    const write=await sql(session,`INSERT INTO xile_ref_entropy_reveal_audit(contest_id,commitment,certificate_digest,reveal_digest)
      VALUES(?,?,?,?)`,id,commitment,certificateDigest,auditDigest).run();
    const audit=await sql(session,'SELECT reveal_digest FROM xile_ref_entropy_reveal_audit WHERE contest_id=?',id).first();
    need(write?.success===true&&audit?.reveal_digest===auditDigest,'entropy-reveal-audit-not-confirmed');
    return {format:REVEAL,id,commitment,certificateDigest,lock,seed,auditDigest};
  }
  return Object.freeze({reserve,loadForCount,reveal});
}
