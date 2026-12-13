// Rebuilds stable invented NPC traits from a frozen approved policy and sparse
// world overlays. Does not infer anything about real users, write, or cast votes.
import {ISSUE_AXES} from './npc-political-profile.mjs';
import {npcV2ProfileDocumentHash as digest} from './npc-v2-frozen-profile-source.mjs';
const H=/^[a-f0-9]{64}$/,CID=/^PN[0-9]{9}$/;
const V=['danmeiAffinity','creativeFreedom','socialProgress','pluralism','heritageAttachment'];
const is=(r,v)=>typeof v==='string'&&r.test(v);
const n=(x,l,h)=>Number.isSafeInteger(x)&&x>=l&&x<=h;
const need=(condition,reason)=>{if(!condition)throw Error('c38-private-traits:'+reason);};
const exact=(o,ks)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
const unaffiliated=Object.freeze({scope:'fictional-party',identificationBp:0,affinity:Object.freeze(Object.fromEntries(ISSUE_AXES.map(k=>[k,0])))});
const mix=x=>{x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);return (x^(x>>>16))>>>0;};
const token=(x,d)=>mix((x^Math.imul(d,0x9e3779b9))>>>0);
async function parse(raw,hash,cap){
 need(typeof raw==='string'&&raw.length<=cap&&new TextEncoder().encode(raw).length<=cap&&await digest(raw)===hash,'untrusted-trait-data');
 return JSON.parse(raw);
}
export function newC38PinnedTraitProvider({readPolicyText,readOverridesText}={}){
 need(typeof readPolicyText==='function'&&typeof readOverridesText==='function','unconfigured');
 return async function prepare({pin,part}={}){
  need(pin?.scope==='fictional-npc-only'&&[pin.identityRoot,pin.profileLogicDigest,pin.privateTraitsRoot].every(x=>is(H,x))
   &&n(pin.clockRevision,1,2147483647)&&n(pin.frozenWorldMs,1767225600000,253402271999999)
   &&n(pin.population,25_000_000,100_000_000)&&n(part,0,Math.ceil(pin.population/50000)-1),'missing-approved-trait-pin');
  const stable=Object.freeze({...pin});
  const policy=await parse(await readPolicyText(stable.privateTraitsRoot),stable.privateTraitsRoot,262144);
  need(exact(policy,['format','scope','identityRoot','profileLogicDigest','clockRevision','frozenWorldMs','population','initializationKey','overrideParts'])
   &&policy.format==='xile-c38-traits-policy/1'&&policy.scope==='fictional-traits-only'
   &&['identityRoot','profileLogicDigest','clockRevision','frozenWorldMs','population'].every(k=>policy[k]===stable[k])
   &&is(H,policy.initializationKey)&&Array.isArray(policy.overrideParts)&&policy.overrideParts.length===Math.ceil(stable.population/50000)
   &&policy.overrideParts.every(x=>x===null||is(H,x)),'invalid-trait-policy');
  const seed=Number.parseInt(policy.initializationKey.slice(0,8),16)>>>0;
  const first=part*50000+1,last=Math.min(stable.population,first+49999);
  const overlays=new Map();
  const root=policy.overrideParts[part];
  if(root!==null){
   const data=await parse(await readOverridesText({part,root}),root,524288);
   need(exact(data,['format','part','rows'])&&data.format==='xile-c38-traits-overrides/1'&&data.part===part
    &&Array.isArray(data.rows)&&data.rows.length<=1000,'invalid-sparse-trait-state');
   let previous=first-1;
   for(const o of data.rows){
    need(exact(o,['ordinal','cid','worldMs','clockRevision','sourceRoot','values','party','participationBp'])
     &&n(o.ordinal,previous+1,last)&&is(CID,o.cid)&&is(H,o.sourceRoot)
     &&n(o.worldMs,1767225600000,stable.frozenWorldMs)&&n(o.clockRevision,1,stable.clockRevision)
     &&(o.values===null||(exact(o.values,V)&&V.every(k=>n(o.values[k],0,10000))))
     &&(o.party===null||(exact(o.party,['identificationBp','affinity'])&&n(o.party.identificationBp,0,10000)
      &&exact(o.party.affinity,ISSUE_AXES)&&ISSUE_AXES.every(k=>n(o.party.affinity[k],-10000,10000))))
     &&(o.participationBp===null||n(o.participationBp,0,10000)),'unverified-trait-overlay');
    overlays.set(o.ordinal,o);previous=o.ordinal;
   }
  }
  function get({ordinal,cid}={}){
   need(n(ordinal,first,last)&&is(CID,cid),'invalid-trait-identity');
   const o=overlays.get(ordinal);
   need(!o||o.cid===cid,'trait-overlay-identity-mismatch');
   const x=mix((Number(cid.slice(2))^seed)>>>0), shared=(token(x,9)%2001)-1000;
   const values=o?.values??Object.fromEntries(V.map((k,i)=>[k,clamp(5000+(token(x,i+1)%8001)-4000
    + (i===1||i===2||i===3?shared:0),0,10000)]));
   // An initial value vector is game design, not proof of membership.
   const party=o?.party?Object.freeze({scope:'fictional-party',identificationBp:o.party.identificationBp,affinity:Object.freeze({...o.party.affinity})}):unaffiliated;
   const participationBp=o?.participationBp??(1000+token(x,10)%8501);
   return Object.freeze({scope:'fictional-traits-only',values:Object.freeze({scope:'fictional-values',...values}),
    party,
    participationBp});
  }
  return Object.freeze({verified:true,root:stable.privateTraitsRoot,part,get});
 };
}
