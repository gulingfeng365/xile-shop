
import {newC38PinnedTraitProvider} from './c38-pinned-political-traits.mjs';
import {buildNpcPoliticalProfile,scoreNpcPolicy,ISSUE_AXES} from './npc-political-profile.mjs';
import {prepareNpcPoliticalMemory} from './npc-political-memory.mjs';
import {wordPair} from './npc-political-v2-receipt.mjs';
const H=/^[a-f0-9]{64}$/,enc=new TextEncoder();
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const sha=async x=>hex(await crypto.subtle.digest('SHA-256',typeof x==='string'?enc.encode(x):x));
const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const q=(d,s,...x)=>d.prepare(s).bind(...x);
const need=(x,m)=>{if(!x)throw Error('realistic-npc-policy:'+m);};
// Called only after a new sealed contest gate has supplied the trusted package
// and its owner-approved independent issue/option policy, never from HTTP.
export async function prepareC38RealisticPolicyPart(env,{manifest:m,part,binding:b,optionIds,sourcePart,verified}={}){
 need(verified===true&&m&&/^(?:c38-)?ref-[a-f0-9-]{36}$/.test(b?.election_id??'')&&H.test(b.seed)
  &&sourcePart?.part===part&&H.test(sourcePart?.rollRoot??'')&&int(sourcePart.first,1,100000000)
  &&int(sourcePart.count,1,50000)&&Array.isArray(optionIds)&&optionIds.length>=2&&new Set(optionIds).size===optionIds.length,'sealed issue or roster missing');
 const policy=JSON.parse(b.policy_json),n=policy.options;
 need(n===optionIds.length&&int(n,2,20),'option set does not match signed issue policy');
 const pin={scope:'fictional-npc-only',identityRoot:m.identityRoot,snapshotRoot:m.snapshotRoot,profileLogicDigest:m.profileLogicDigest,privateTraitsRoot:m.privateTraitsRoot,frozenWorldMs:m.worldMs,clockRevision:m.clockRevision,population:m.population};
 const read=async(kind,root)=>{need(H.test(root),'input-root');const x=await q(env.ELECTIONS,'SELECT document FROM xile_c38_profile_inputs WHERE kind=? AND digest=?',kind,root).first();need(x&&await sha(x.document)===root,'input-integrity');return x.document};
 const prepare=newC38PinnedTraitProvider({readPolicyText:x=>read('trait-policy',x),readOverridesText:({root})=>read('trait-overrides',root)});
 const [traits,lp,mem]=await Promise.all([prepare({pin,part}),read('life-policy',m.profileLogicDigest).then(JSON.parse),q(env.ELECTIONS,'SELECT bundle_json,public_key,key_id FROM xile_c38_signed_political_memory WHERE memory_root=?',m.memoryRoot).first()]);
 need(lp.format==='xile-c38-provenanced-life-policy/1'&&lp.identityRoot===pin.identityRoot&&lp.clockRevision===pin.clockRevision&&lp.frozenWorldMs===pin.frozenWorldMs&&lp.population===pin.population&&lp.incomeCeilings.join(',')==='2500,4500,7000,10000','life-policy');
 need(mem,'missing-memory');const bundle=JSON.parse(mem.bundle_json);
 need(bundle.publicKey===mem.public_key&&bundle.pin.keyId===mem.key_id&&bundle.pin.root===m.memoryRoot,'memory-pin');
 const memory=await prepareNpcPoliticalMemory(bundle),lookup=memory.at({worldMs:m.worldMs,clockRevision:m.clockRevision});
 const overlays=new Map();if(lp.overlayRoots[part]){const o=JSON.parse(await read('life-overrides',lp.overlayRoots[part]));need(o.format==='xile-c38-provenanced-life-overrides/1'&&o.part===part,'life-overlay');for(const x of o.rows)overlays.set(x.ordinal,x);}

 const key=new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(JSON.stringify(['xile-mixed-vote/1',b.election_id,b.seed])))),draw=wordPair(key);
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

 return row=>{
  need(row?.eligible===true&&int(row.ordinal,sourcePart.first,sourcePart.first+sourcePart.count-1),'row outside frozen part');
  const old=overlays.get(row.ordinal);need(!old||old.cid===row.cid&&old.age===row.age&&old.district===row.district,'life-overlay-subject');
  const base=row.baseline;need(old||base,'life-missing');
  const band=old?old.incomeBand:lp.incomeCeilings.findIndex(x=>base.income<x);
  const facts=old?{age:row.age,occupation:old.occupation,incomeBand:old.incomeBand,educationLevel:old.educationLevel,trustBp:old.trustBp,serviceBp:old.serviceBp}:{age:row.age,occupation:base.occupation,incomeBand:band<0?4:band,educationLevel:base.education,trustBp:Math.round(base.trust*10000),serviceBp:Math.round(base.service*10000)};
  const t=traits.get(row),character={scope:'fictional-npc-only',cid:row.cid,...facts,participationBp:t.participationBp,party:t.party,values:t.values,snapshotRoot:pin.snapshotRoot,identityRoot:pin.identityRoot};
  const profile=buildNpcPoliticalProfile({character,pin,memory:lookup({cid:row.cid,district:row.district})});

  const sc=score(profile,effects),[,choice]=draw(row.ordinal);
  let k;
  if(n===2&&policy.mode!=='choices'){const yes=int(policy.yesIndex,0,1)?policy.yesIndex:0;k=choice*10000<sc.yesBp*4294967296?yes:1-yes;}
  else {const weights=alternatives.map((e,i)=>score(profile,e,signals[i]).yesBp);let v=choice/4294967296*weights.reduce((a,c)=>a+c,0);k=n-1;for(let i=0;i<n;i++){v-=weights[i];if(v<0){k=i;break;}}}

  need(int(k,0,n-1)&&int(sc.turnoutBp,0,10000),'option or attendance propensity out of bounds');
  return {optionId:optionIds[k],turnoutBp:sc.turnoutBp};
 };
}
