import {WorkerEntrypoint} from 'cloudflare:workers';
import catalog from './verified-c38-origin-catalog.mjs';
import {newC38EligibilityFreezeReader} from './c38-eligibility-freeze.mjs';
import {newC38PinnedTraitProvider} from './c38-pinned-political-traits.mjs';
import {buildNpcPoliticalProfile,scoreNpcPolicy,ISSUE_AXES} from './npc-political-profile.mjs';
import {prepareNpcPoliticalMemory} from './npc-political-memory.mjs';
import {wordPair} from './npc-political-v2-receipt.mjs';
const H=/^[a-f0-9]{64}$/, ID=/^[A-Za-z0-9_-]{1,64}$/, sourceId='c38-ref-d177e98b-8c94-4583-a982-8be501c92abb';
const enc=new TextEncoder(), hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const sha=async x=>hex(await crypto.subtle.digest('SHA-256',typeof x==='string'?enc.encode(x):x));
const need=(v,c)=>{if(!v)throw Error(c)};
const q=(d,s,...x)=>d.prepare(s).bind(...x);
const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
async function getSource(env,b){
 const r=await q(env.ELECTIONS,'SELECT p.package_json,p.manifest,a.manifest_json,a.manifest_digest FROM xile_ref_national_packages p JOIN xile_ref_npc_v2_authority a ON a.contest_id=p.election_id WHERE p.election_id=?',b.roster_id).first();
 need(r&&r.manifest===b.roster_manifest&&r.manifest_digest===b.authority_pin,'roster-source');
 const p=JSON.parse(r.package_json),m=JSON.parse(r.manifest_json);
 need(await sha(r.package_json)===r.manifest&&p.id===b.roster_id&&p.authorityPin===b.authority_pin&&p.fence.contestId===p.id&&p.identityRoot===m.identityRoot&&p.snapshotRoot===m.snapshotRoot&&p.fence.cutoffWorldMs===m.worldMs&&p.fence.population===m.population&&p.parts.length===b.total_parts&&p.parts.reduce((n,x)=>n+x.registered,0)===b.registered_npc,'roster-integrity');
 return {p,m};
}
async function compute(env,b,part){
 const {p,m}=await getSource(env,b), s=p.parts[part];
 need(s&&s.part===part&&int(s.registered,0,s.count),'part');
 const policy=JSON.parse(b.policy_json),n=policy.options;
 need(int(n,2,20)&&H.test(b.seed),'policy');
 const pin={scope:'fictional-npc-only',identityRoot:m.identityRoot,snapshotRoot:m.snapshotRoot,profileLogicDigest:m.profileLogicDigest,privateTraitsRoot:m.privateTraitsRoot,frozenWorldMs:m.worldMs,clockRevision:m.clockRevision,population:m.population};
 const read=async(kind,root)=>{need(H.test(root),'input-root');const x=await q(env.ELECTIONS,'SELECT document FROM xile_c38_profile_inputs WHERE kind=? AND digest=?',kind,root).first();need(x&&await sha(x.document)===root,'input-integrity');return x.document};
 const prepare=newC38PinnedTraitProvider({readPolicyText:x=>read('trait-policy',x),readOverridesText:({root})=>read('trait-overrides',root)});
 const [traits,lp,mem]=await Promise.all([prepare({pin,part}),read('life-policy',m.profileLogicDigest).then(JSON.parse),q(env.ELECTIONS,'SELECT bundle_json,public_key,key_id FROM xile_c38_signed_political_memory WHERE memory_root=?',m.memoryRoot).first()]);
 need(lp.format==='xile-c38-provenanced-life-policy/1'&&lp.identityRoot===pin.identityRoot&&lp.clockRevision===pin.clockRevision&&lp.frozenWorldMs===pin.frozenWorldMs&&lp.population===pin.population&&lp.incomeCeilings.join(',')==='2500,4500,7000,10000','life-policy');
 need(mem,'missing-memory');const bundle=JSON.parse(mem.bundle_json);
 need(bundle.publicKey===mem.public_key&&bundle.pin.keyId===mem.key_id&&bundle.pin.root===m.memoryRoot,'memory-pin');
 const memory=await prepareNpcPoliticalMemory(bundle),lookup=memory.at({worldMs:m.worldMs,clockRevision:m.clockRevision});
 const overlays=new Map();if(lp.overlayRoots[part]){const o=JSON.parse(await read('life-overrides',lp.overlayRoots[part]));need(o.format==='xile-c38-provenanced-life-overrides/1'&&o.part===part,'life-overlay');for(const x of o.rows)overlays.set(x.ordinal,x);}
 const reader=newC38EligibilityFreezeReader({db:env.WORLD,source:catalog,readClock:async()=>{throw Error('frozen-only')}});
 const key=new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(JSON.stringify(['xile-mixed-vote/1',b.election_id,b.seed])))),draw=wordPair(key);
 const counts=Array(n).fill(0),packed=new Uint8Array(s.count);
 const fx=x=>Array.isArray(x)?x.filter(y=>ISSUE_AXES.includes(y.axis)&&[-2,-1,1,2].includes(y.change)).map(y=>({axis:y.axis,change:y.change,verified:true})):[];
 const effects=fx(policy.effects),alternatives=Array.from({length:n},(_,i)=>fx(policy.alternatives?.[i]));
 const clip=(v,min,max)=>Math.max(min,Math.min(max,Math.round(v)));
 const token=x=>{let v=2166136261;for(const c of x)v=Math.imul(v^c.codePointAt(0),16777619);return v>>>0;};
 const signals=Array.from({length:n},(_,i)=>{const h=token(String(policy.labels?.[i]??i));return {axis:ISSUE_AXES[h%ISSUE_AXES.length],sign:(h>>>6)&1?1:-1};});
 const score=(p,e,signal)=>{if(e.length)return scoreNpcPolicy(p,e);
  // An undefined proposal is evaluated for procedural trust, not an invented policy effect.
  const trust=(p.stance.governance*.48+p.stance.justice*.27+p.stance.expression*.12+(signal?p.stance[signal.axis]*signal.sign*.13:p.stance.privacy*.13));
  return {yesBp:clip(4780+.34*trust,800,9200),turnoutBp:clip(p.turnoutBaseBp+(p.salience.governance-4500)/7,800,9600)};
 };
 const proof=await reader.readPart({fence:p.fence,expectedBasis:p.fence.basisDigest,part,commitment:p.commitment,visit(row){
  if(!row.eligible)return;
  const old=overlays.get(row.ordinal);need(!old||old.cid===row.cid&&old.age===row.age&&old.district===row.district,'life-overlay-subject');
  const base=row.baseline;need(old||base,'life-missing');
  const band=old?old.incomeBand:lp.incomeCeilings.findIndex(x=>base.income<x);
  const facts=old?{age:row.age,occupation:old.occupation,incomeBand:old.incomeBand,educationLevel:old.educationLevel,trustBp:old.trustBp,serviceBp:old.serviceBp}:{age:row.age,occupation:base.occupation,incomeBand:band<0?4:band,educationLevel:base.education,trustBp:Math.round(base.trust*10000),serviceBp:Math.round(base.service*10000)};
  const t=traits.get(row),character={scope:'fictional-npc-only',cid:row.cid,...facts,participationBp:t.participationBp,party:t.party,values:t.values,snapshotRoot:pin.snapshotRoot,identityRoot:pin.identityRoot};
  const profile=buildNpcPoliticalProfile({character,pin,memory:lookup({cid:row.cid,district:row.district})});
  const sc=score(profile,effects),[turn,choice]=draw(row.ordinal),idx=row.ordinal-s.first;
  if(turn*10000>=sc.turnoutBp*4294967296){packed[idx]=1;return;}
  let k;
  if(n===2&&policy.mode!=='choices'){const yes=int(policy.yesIndex,0,1)?policy.yesIndex:0;k=choice*10000<sc.yesBp*4294967296?yes:1-yes;}
  else {const weights=alternatives.map((e,i)=>score(profile,e,signals[i]).yesBp);let v=choice/4294967296*weights.reduce((a,c)=>a+c,0);k=n-1;for(let i=0;i<n;i++){v-=weights[i];if(v<0){k=i;break;}}}
  counts[k]++;packed[idx]=k+2;
 }});
 need(proof.rollRoot===s.rollRoot&&proof.registered===s.registered&&proof.count===s.count,'frozen-roll-mismatch');
 return {registered:s.registered,counts,rollRoot:s.rollRoot,ballotDigest:await sha(packed)};
}
async function run(env,id,part){
 need(ID.test(id)&&int(part,0,1999),'request');
 const b=await q(env.ELECTIONS,'SELECT b.*,e.opens_at FROM xile_mixed_ref_binding b JOIN civic_elections e ON e.id=b.election_id JOIN civic_publications p ON p.election_id=e.id WHERE b.election_id=?',id).first();
 if(!b||Date.parse(b.opens_at)>Date.now())return {status:'not-open'};
 const token=crypto.randomUUID(),now=Date.now();
 const j=await q(env.ELECTIONS,"UPDATE xile_mixed_ref_parts SET state='running',lease=?,lease_until=?,attempts=attempts+1,last_error=NULL WHERE election_id=? AND part=? AND state<>'done' AND lease_until<=? AND attempts<6 RETURNING registered,roll_root",token,now+120000,id,part,now).first();
 if(!j)return {status:'unavailable',part};
 try{const x=await compute(env,b,part);need(x.registered===j.registered&&x.rollRoot===j.roll_root,'job-roster');
 const z=await q(env.ELECTIONS,"UPDATE xile_mixed_ref_parts SET state='done',lease=NULL,lease_until=0,counts_json=?,ballot_digest=?,completed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE election_id=? AND part=? AND lease=? AND state='running'",JSON.stringify(x.counts),x.ballotDigest,id,part,token).run();
 return {status:z.meta.changes===1?'done':'lease-changed',part,registered:x.registered,cast:x.counts.reduce((a,c)=>a+c,0)};
 }catch(e){const reason=String(e.message||e).slice(0,120);await q(env.ELECTIONS,"UPDATE xile_mixed_ref_parts SET state='error',lease=NULL,lease_until=?,last_error=? WHERE election_id=? AND part=? AND lease=?",Date.now()+60000,reason,id,part,token).run();return {status:'error',part,reason};}
}
export class MixedCounter extends WorkerEntrypoint {
 async count(id,part){return run(this.env,id,part);}
 async verifyPublishedPart(id,part){
  need(id==='ref-0fdd478a-4707-403d-9799-46f222f51564'&&part===0,'exact production readiness check only');
  const b=await q(this.env.ELECTIONS,`SELECT b.* FROM xile_mixed_ref_binding b JOIN civic_publications p ON p.election_id=b.election_id
   JOIN xile_mixed_release_provenance a ON a.election_id=b.election_id WHERE b.election_id=?`,id).first();
  need(b&&b.model==='xile-mixed-issue-model/2','missing published binding');
  const x=await compute(this.env,b,part);
  need(x.counts.every(n=>Number.isSafeInteger(n)&&n>=0)&&x.counts.reduce((a,c)=>a+c,0)<=x.registered,'invalid count arithmetic');
  return {id,part,registered:x.registered,rosterRootMatched:true,arithmeticVerified:true,readOnly:true};
 }
 async probe(){const r=await q(this.env.ELECTIONS,'SELECT p.manifest,a.manifest_digest,p.package_json FROM xile_ref_national_packages p JOIN xile_ref_npc_v2_authority a ON a.contest_id=p.election_id WHERE p.election_id=?',sourceId).first();const p=JSON.parse(r.package_json);const b={election_id:'isolated-read-only-probe',roster_id:sourceId,roster_manifest:r.manifest,authority_pin:r.manifest_digest,total_parts:p.parts.length,registered_npc:p.parts.reduce((n,s)=>n+s.registered,0),seed:'7'.repeat(64),policy_json:JSON.stringify({options:2,yesIndex:0,effects:[{axis:'redistribution',change:1}]})};const v=await compute(this.env,b,0);return {status:'verified',registered:v.registered,counts:v.counts,rootMatched:true};}
}
export default {fetch(){return new Response(null,{status:404})}};

