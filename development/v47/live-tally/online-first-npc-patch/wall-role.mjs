
import {WorkerEntrypoint} from 'cloudflare:workers';
import {createV3WallClosure,createD1V3WallCloseStore} from './c38-v3-wall-closure.mjs';
const denied=()=>new Response(null,{status:403,headers:{'cache-control':'no-store'}});
const enc=new TextEncoder(),H=/^[a-f0-9]{64}$/,ID=/^c38-ref-[a-f0-9-]{36}$/;
const raw=x=>Uint8Array.from(x.match(/../g),v=>parseInt(v,16));
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const sha=async xs=>hex(await crypto.subtle.digest('SHA-256',enc.encode(JSON.stringify(xs))));
const need=(ok,m)=>{if(!ok)throw Error('source-bound-v3-utc-closure:'+m);};
async function resolve(env,{sign=false}={}){
 const d=env.ELECTIONS,k=JSON.parse(env.C38_V3_WALL_CERTIFIER_SCOPE);
 need(env.ENVIRONMENT==='production'&&env.C38_V3_WALL_ENABLED==='strict-verified-v3-only'&&env.WALL_PUBLICATION?.readOfficialPublication&&d?.prepare,'not an authorized closure role');
 need(k?.role==='wall-close-certifier'&&H.test(k.publicKey),'untrusted UTC authority');
 const store=createD1V3WallCloseStore(d);
 let activeSigner;
 if(sign){
  const key=env.C38_V3_WALL_PRIVATE_KEY;
  need(typeof key==='string'&&key.length>=95&&/^[a-f0-9]+$/.test(key),'missing key material');
  const cryptoKey=await crypto.subtle.importKey('pkcs8',raw(key),'Ed25519',false,['sign']);
  activeSigner={keyId:k.keyId,signBytes:async payload=>hex(await crypto.subtle.sign('Ed25519',cryptoKey,payload))};
 }
 return createV3WallClosure({...store,trust:[k],activeSigner,readOfficialPublication:id=>env.WALL_PUBLICATION.readOfficialPublication(id),
  async readFrozenParticipation(p){
   const s=await d.prepare(`SELECT r.player_roll,r.closed_by_ms,t.receipt,t.body FROM xile_new_referendum r
      JOIN xile_c38_v3_national_timeline t ON t.election_id=r.id AND t.plan_digest=? AND t.npc_manifest=?
      JOIN civic_elections c ON c.id=r.id WHERE r.id=? AND r.registry=? AND r.commitment=? AND
       r.closed_by_ms>=r.end_ms AND CAST(unixepoch(c.closes_at,'subsec')*1000 AS INTEGER)=? AND
       CAST(unixepoch('subsec')*1000 AS INTEGER)>=? AND (? IS NULL OR
        (r.closed_by_ms=r.end_ms AND CAST(unixepoch('subsec')*1000 AS INTEGER)<?
         AND EXISTS(SELECT 1 FROM xile_ref_station_v3_online_release m JOIN xile_ref_publication_seal f
           ON f.election_id=m.election_id AND f.plan_digest=m.plan_digest
           JOIN xile_ref_station_v3_owner_extension x ON x.election_id=m.election_id AND x.plan_digest=m.plan_digest AND x.issue_policy_digest=m.issue_digest
           WHERE m.election_id=r.id AND m.plan_digest=t.plan_digest AND m.issue_digest=? AND x.expires_at_utc_ms=?)))
      `).bind(p.planDigest,p.npcManifest,p.id,p.registry,p.commitment,p.closesAtUtcMs,p.closesAtUtcMs,
        p.processingExpiresAtUtcMs??null,p.processingExpiresAtUtcMs??null,p.onlineReleaseIssueDigest??null,p.processingExpiresAtUtcMs??null).first();
   need(s&&H.test(s.receipt)&&hex(await crypto.subtle.digest('SHA-256',enc.encode(s.body)))===s.receipt,'no sealed NPC attendance or primary close');
   const h=JSON.parse(s.body);
   need(Number.isSafeInteger(h.npcFinal)&&h.npcFinal>=0&&h.cumulative?.at(-1)===h.npcFinal,'invalid forecast seal');
   const counts=await d.prepare(`SELECT o.id AS optionId, (SELECT COUNT(*) FROM civic_ballots b WHERE b.election_id=o.election_id AND b.option_id=o.id) AS votes
      FROM civic_options o WHERE o.election_id=? ORDER BY o.position`).bind(p.id).all();
   need(counts.success&&counts.results.length>=2&&counts.results.every(x=>Number.isSafeInteger(x.votes)&&x.votes>=0)&&
    counts.results.reduce((n,x)=>n+x.votes,0)<=s.player_roll,'actual online close not available');
   const onlineSealRoot=await sha(['xile-c38-v3-utc-verified-online-close/1',p.id,p.planDigest,p.registry,p.commitment,p.closesAtUtcMs,p.publicationSealRoot,
     s.player_roll,counts.results.map(x=>[x.optionId,x.votes])]);
   return {verified:true,id:p.id,planDigest:p.planDigest,closesAtUtcMs:p.closesAtUtcMs,onlineSealRoot,attendanceRoot:s.receipt};
  }});
}
export class C38V3WallClosureRole extends WorkerEntrypoint{
 async fetch(){return denied();}
 async readV3WallClose(id){need(arguments.length===1&&ID.test(id),'one exact contest');return (await resolve(this.env)).readV3WallClose(id);}
 async certifyV3WallClose(id){need(arguments.length===1&&ID.test(id),'one exact contest');return (await resolve(this.env,{sign:true})).close(id);}
}
export default {fetch:denied};