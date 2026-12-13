// Offline generator for one independently isolated D1 check; do not run on production.
import {referendumReceiptBytes,newReceiptVerifier} from './receipt-auth.mjs';
import {auditVerifiedReferendum,evidenceDigest} from './certification.mjs';
const hex=x=>Buffer.from(x).toString('hex');
const now=Date.now(), start=1797120000000, end=start+3000, close=end+20;
const id='qa-preview-'+now;
const rows=[];
function add(sql,...values){rows.push({sql,params:values.map(String)});}
const seed=(await Promise.all(['player','political-npc','certifier'].map(async source=>{
 const pair=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
 return {pair,source,keyId:source+'-'+now,publicKey:hex(await crypto.subtle.exportKey('raw',pair.publicKey))};
})));
for(const k of seed)add('INSERT INTO xile_ref_signer VALUES (?,?,?,?,?,?)',k.keyId,k.source,'Ed25519',k.publicKey,now-1000,now+90000);
const registry='1'.repeat(64), commitment='2'.repeat(64), playerRollRoot='3'.repeat(64), npcManifest='4'.repeat(64);
const npcParts=[{first:1,count:3,registered:2},{first:4,count:3,registered:3}];
add('INSERT INTO xile_new_referendum(id,rule,registry,commitment,start_ms,end_ms,chunks,player_roll,npc_roll) VALUES (?,?,?,?,?,?,?,?,?)',
 id,'xile-next-referendum-equal-v1',registry,commitment,start,end,2,2,5);
add('INSERT INTO xile_ref_basis VALUES (?,?,?,?,?,?)',id,playerRollRoot,npcManifest,6,JSON.stringify(npcParts),start-1);
add('UPDATE xile_new_referendum SET closed_by_ms=? WHERE id=?',close,id);
const verifier=newReceiptVerifier(seed.slice(0,2));
const bodies=[];
for(const [source,part,registered,yes,no,root] of [['player',0,2,1,1,'5'],['political-npc',0,2,1,0,'6'],['political-npc',1,3,2,1,'7']]){
 const k=seed.find(k=>k.source===source);
 const body={electionId:id,source,part,registry,commitment,ballotRoot:root.repeat(64),counts:{registered,yes,no,invalid:0,blank:0}};
 const signature=hex(await crypto.subtle.sign('Ed25519',k.pair.privateKey,referendumReceiptBytes(body,k.keyId)));
 const v=await verifier.verifiedReceipt({format:'xile-referendum-receipt/1',keyId:k.keyId,body,signature});
 if(!v)throw Error('invalid proof');
 const d=v.evidence;
 bodies.push(v.body);
 add('INSERT INTO xile_new_referendum_progress VALUES (?,?,?,?,?,?,?,?,?,?)',id,source,part,d.progressDigest,close,registered,yes,no,0,0);
 add('INSERT INTO xile_ref_receipt_proof VALUES (?,?,?,?,?,?,?,?,?,?)',id,source,part,d.progressDigest,d.payloadDigest,body.ballotRoot,JSON.stringify(v.body),k.keyId,signature,now);
}
const {certificate}=auditVerifiedReferendum({id,registry,commitment,playerRollRoot,npcManifest,opensAt:start,closesAt:end,closedAt:close,playerRoll:2,politicalPopulation:6,npcParts},bodies);
const d=await evidenceDigest(certificate), k=seed[2], bytes=new TextEncoder().encode(JSON.stringify(['xile-referendum-certified-count/1',k.keyId,id,d]));
const sig=await crypto.subtle.sign('Ed25519',k.pair.privateKey,bytes);
if(!await crypto.subtle.verify('Ed25519',k.pair.publicKey,sig,bytes))throw Error('invalid certificate');
add('INSERT INTO xile_ref_certificate VALUES (?,?,?,?,?,?,?)',id,d,JSON.stringify(certificate),k.keyId,hex(sig),close+1,now);
console.log(JSON.stringify({id,rows}));
