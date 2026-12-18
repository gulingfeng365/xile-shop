// Server-only certification. Callers own authorization and production routing.
import {auditVerifiedReferendum,evidenceDigest} from './certification.mjs';

const FORMAT='xile-referendum-certified-count/1', RULE='xile-next-referendum-equal-v1';
const ID=/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;
const HEX32=/^[a-f0-9]{64}$/, HEX64=/^[a-f0-9]{128}$/;
const COUNTS=['registered','yes','no','invalid','blank','valid','cast','abstain'];
const matches=(regex,value)=>typeof value==='string'&&regex.test(value);
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const bytes=hex=>Uint8Array.from(hex.match(/../g),c=>parseInt(c,16));
const enc=new TextEncoder();
function need(ok,why){if(!ok)throw new Error(`official-certificate:${why}`);}
const query=(db,sql,...values)=>db.prepare(sql).bind(...values);
function json(text,max){
  need(typeof text==='string'&&text.length<=max,'invalid-stored-json');
  try{return JSON.parse(text);}catch{throw new Error('official-certificate:invalid-stored-json');}
}
function safeCounts(c){
  need(c&&COUNTS.every(k=>nat(c[k])&&c[k]<=200_000_000)&&c.valid===c.yes+c.no
    &&c.cast===c.valid+c.invalid+c.blank&&c.registered===c.cast+c.abstain,'invalid-tally');
  return Object.fromEntries(COUNTS.map(k=>[k,c[k]]));
}
const find=(db,id)=>query(db,`SELECT e.id,e.rule,e.registry,e.commitment,e.start_ms,e.end_ms,e.closed_by_ms,e.player_roll,e.npc_roll,e.chunks,
  b.player_roll_root,b.npc_manifest,b.political_population,b.npc_plan_json
  FROM xile_new_referendum e JOIN xile_ref_basis b ON b.election_id=e.id WHERE e.id=?`,id).first();

export function officialCertificateBytes(keyId,id,digest){
  need(matches(ID,keyId)&&matches(ID,id)&&matches(HEX32,digest),'invalid-signing-input');
  return enc.encode(JSON.stringify([FORMAT,keyId,id,digest]));
}

function buildReader(db,config){
  need(db&&typeof db.prepare==='function'&&Array.isArray(config)&&config.length>=1&&config.length<=32,'trusted-reader-services-required');
  const keys=new Map(),pubs=new Set();
  for(const entry of config) {
    const {keyId,publicKey}=entry??{};
    need(matches(ID,keyId)&&matches(HEX32,publicKey)&&!keys.has(keyId)&&!pubs.has(publicKey),'invalid-trusted-certifier');
    pubs.add(publicKey);
    keys.set(keyId,{publicKey,cryptoKey:crypto.subtle.importKey('raw',bytes(publicKey),'Ed25519',false,['verify'])});
  }
  async function verify(keyId,id,digest,signature,publicKey){
    const key=keys.get(keyId);
    return Boolean(key&&matches(HEX64,signature)&&key.publicKey===publicKey
      &&await crypto.subtle.verify('Ed25519',await key.cryptoKey,bytes(signature),officialCertificateBytes(keyId,id,digest)));
  }
  async function read(id){
    need(matches(ID,id),'invalid-id');
    const row=await query(db,`SELECT c.evidence_digest,c.evidence_json,c.signer_key_id,c.signature,c.certified_at_game_ms,c.verified_at_utc_ms,
      e.rule,e.registry,e.commitment,e.start_ms,e.end_ms,e.closed_by_ms,
      s.public_key,s.signer_scope,s.algorithm,s.not_before_utc_ms,s.not_after_utc_ms,v.revoked_at_utc_ms
      FROM xile_ref_certificate c
      JOIN xile_new_referendum e ON c.election_id=e.id
      LEFT JOIN xile_ref_signer s ON s.key_id=c.signer_key_id
      LEFT JOIN xile_ref_signer_revocation v ON v.key_id=c.signer_key_id WHERE c.election_id=?`,id).first();
    if(!row)return null;
    const c=json(row.evidence_json,1_900_000);
    need(c?.format===FORMAT&&c?.rule===RULE&&row.rule===RULE&&c?.id===id
      &&c.registry===row.registry&&c.commitment===row.commitment&&c.opensAt===row.start_ms&&c.closesAt===row.end_ms
      &&nat(row.closed_by_ms)&&c.closedAt===row.closed_by_ms&&nat(row.certified_at_game_ms)&&row.certified_at_game_ms>=row.closed_by_ms
      &&matches(HEX32,row.evidence_digest)&&JSON.stringify(c)===row.evidence_json
      &&await evidenceDigest(c)===row.evidence_digest,'stored-certificate-evidence-mismatch');
    need(row.signer_scope==='certifier'&&row.algorithm==='Ed25519'&&historicallyValid(row,row.verified_at_utc_ms)
      &&await verify(row.signer_key_id,id,row.evidence_digest,row.signature,row.public_key),'stored-certificate-signature-invalid');
    const player=safeCounts(c.player),politicalNpc=safeCounts(c.politicalNpc),combined=safeCounts(c.combined);
    const decision=combined.valid===0?'no-valid-ballots':combined.yes>combined.no?'pass':'does-not-pass';
    need(COUNTS.every(k=>combined[k]===player[k]+politicalNpc[k])&&c.decision===decision,'stored-certificate-tally-mismatch');
    return {id,rule:RULE,state:'certified',closedAt:row.closed_by_ms,certifiedAt:row.certified_at_game_ms,
      player,politicalNpc,combined,outcome:decision,digest:row.evidence_digest};
  }
  return {read,verify,keys};
}

export function newOfficialCertificateReader({db,certifierKeys}={}){
  const {read}=buildReader(db,certifierKeys);
  return Object.freeze({read});
}

function historicallyValid(row,t){
  return nat(t)&&nat(row.not_before_utc_ms)&&nat(row.not_after_utc_ms)
    &&row.not_before_utc_ms<=t&&t<row.not_after_utc_ms
    &&(row.revoked_at_utc_ms===null||(nat(row.revoked_at_utc_ms)&&t<row.revoked_at_utc_ms));
}

export function newOfficialCertificateService({db,receiptVerifier,certifier,certifierKeys,gameNow,utcNow}={}){
  need(typeof receiptVerifier?.verifiedReceipt==='function'&&typeof certifier?.sign==='function'
    &&typeof gameNow==='function'&&typeof utcNow==='function','trusted-writer-services-required');
  const {keyId,publicKey}=certifier, signingKey={keyId,publicKey};
  const {read,verify,keys}=buildReader(db,certifierKeys??[signingKey]);
  need(keys.get(keyId)?.publicKey===publicKey,'untrusted-current-certifier');
  const sign=certifier.sign.bind(certifier);
  async function close(id){
    need(matches(ID,id),'invalid-id');
    const [event,game]=await Promise.all([find(db,id),gameNow()]);
    need(event?.rule===RULE&&nat(game)&&nat(event.end_ms)&&game>=event.end_ms,'not-due-or-unfrozen');
    if(event.closed_by_ms!==null)return {id,state:'closed',closedAt:event.closed_by_ms,replayed:true};
    const r=await query(db,`UPDATE xile_new_referendum SET closed_by_ms=? WHERE id=? AND closed_by_ms IS NULL`,game,id).run();
    need(r?.success===true&&(r.meta?.changes===0||r.meta?.changes===1),'close-not-confirmed');
    const sealed=await find(db,id);
    need(nat(sealed?.closed_by_ms)&&sealed.closed_by_ms>=event.end_ms,'close-not-stored');
    return {id,state:'closed',closedAt:sealed.closed_by_ms,replayed:r.meta.changes===0};
  }
  async function certify(id){
    need(matches(ID,id),'invalid-id');
    const previous=await read(id);
    if(previous)return {...previous,replayed:true};
    const [event,game,utc]=await Promise.all([find(db,id),gameNow(),utcNow()]);
    need(event?.rule===RULE&&nat(game)&&nat(utc)&&nat(event.closed_by_ms)&&game>=event.closed_by_ms
      &&Number.isSafeInteger(event.chunks)&&event.chunks>=1&&event.chunks<=10_000,'not-closed-or-unfrozen');
    const proofRows=await query(db,`SELECT p.source,p.part,p.progress_digest,p.payload_digest,p.ballot_root,p.signed_payload_json,
      p.signer_key_id,p.signature,p.verified_at_utc_ms,s.signer_scope,s.public_key,s.algorithm,s.not_before_utc_ms,s.not_after_utc_ms,
      v.revoked_at_utc_ms,g.digest AS sealed_digest,g.registered,g.yes,g.no,g.invalid,g.blank
      FROM xile_ref_receipt_proof p
      LEFT JOIN xile_new_referendum_progress g ON g.election_id=p.election_id AND g.source=p.source AND g.part=p.part
      LEFT JOIN xile_ref_signer s ON s.key_id=p.signer_key_id
      LEFT JOIN xile_ref_signer_revocation v ON v.key_id=p.signer_key_id
      WHERE p.election_id=? ORDER BY p.source,p.part LIMIT ?`,id,event.chunks+2).all();
    need(proofRows?.success===true&&Array.isArray(proofRows.results)&&proofRows.results.length<=event.chunks+1,'proof-read-failed');
    if(proofRows.results.length<event.chunks+1)
      return {id,state:'awaiting-receipts',acceptedReceipts:proofRows.results.length,requiredReceipts:event.chunks+1};
    const verified=[];
    async function verifyProof(row){
      const b=json(row.signed_payload_json,8192);
      need(b?.electionId===id&&b.source===row.source&&b.part===row.part&&b.ballotRoot===row.ballot_root
        &&row.signer_scope===row.source&&row.algorithm==='Ed25519'&&row.progress_digest===row.sealed_digest
        &&historicallyValid(row,row.verified_at_utc_ms)&&row.verified_at_utc_ms<=utc
        &&['registered','yes','no','blank','invalid'].every(k=>b.counts?.[k]===row[k]),'stored-proof-metadata-invalid');
      const proved=await receiptVerifier.verifiedReceipt({format:'xile-referendum-receipt/1',keyId:row.signer_key_id,signature:row.signature,body:b});
      const z=proved?.evidence;
      need(z?.algorithm==='Ed25519'&&z.progressDigest===row.progress_digest&&z.payloadDigest===row.payload_digest
        &&z.publicKey===row.public_key&&z.ballotRoot===row.ballot_root,'stored-proof-signature-invalid');
      return proved.body;
    }
    for(let offset=0;offset<proofRows.results.length;offset+=16)
      verified.push(...await Promise.all(proofRows.results.slice(offset,offset+16).map(verifyProof)));
    const frozen={id,registry:event.registry,commitment:event.commitment,playerRollRoot:event.player_roll_root,
      npcManifest:event.npc_manifest,politicalPopulation:event.political_population,playerRoll:event.player_roll,
      npcParts:json(event.npc_plan_json,600_000),opensAt:event.start_ms,closesAt:event.end_ms,closedAt:event.closed_by_ms};
    const result=auditVerifiedReferendum(frozen,verified);
    need(result.state==='complete'&&result.certificate?.politicalNpc.registered===event.npc_roll,'frozen-roll-not-reconciled');
    const certificate=result.certificate,evidence=JSON.stringify(certificate);
    need(enc.encode(evidence).length<=1_900_000,'certificate-evidence-too-large');
    const digest=await evidenceDigest(certificate);
    const key=await query(db,`SELECT s.signer_scope,s.algorithm,s.public_key,s.not_before_utc_ms,s.not_after_utc_ms,v.revoked_at_utc_ms
      FROM xile_ref_signer s LEFT JOIN xile_ref_signer_revocation v ON v.key_id=s.key_id WHERE s.key_id=?`,keyId).first();
    need(key?.signer_scope==='certifier'&&key.algorithm==='Ed25519'&&key.public_key===publicKey&&historicallyValid(key,utc),'signing-key-ineligible');
    const signature=await sign(officialCertificateBytes(keyId,id,digest));
    need(await verify(keyId,id,digest,signature,key.public_key),'signing-service-invalid-signature');
    let inserted;
    try{
      const row=await query(db,`INSERT INTO xile_ref_certificate(election_id,evidence_digest,evidence_json,signer_key_id,signature,certified_at_game_ms,verified_at_utc_ms)
        VALUES(?,?,?,?,?,?,?)`,id,digest,evidence,keyId,signature,game,utc).run();
      need(row?.success===true&&(row.meta?.changes===0||row.meta?.changes===1),'certification-write-unconfirmed');
      inserted=row.meta.changes===1;
    }catch(error){
      // A lost response or concurrent trusted certifier is safe only if a
      // previously committed, independently verified certificate matches.
      const landed=await read(id);
      if(landed?.digest===digest)return {...landed,replayed:true};
      throw error;
    }
    const stored=await read(id);
    need(stored?.digest===digest,'certificate-not-stored');
    return {...stored,replayed:!inserted};
  }
  return Object.freeze({read,close,certify});
}
