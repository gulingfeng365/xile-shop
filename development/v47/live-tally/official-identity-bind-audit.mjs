// Run only in an authorized, isolated freeze job. The public Worker has no
// signing key. The verified C38 reader streams all people, including those
// ineligible, once. Never allocate an unbounded set of string IDs.
import {encodeC38RollPackage} from './c38-sealed-roll-adapter.mjs';
import {npcV2FrozenRollRoot} from './npc-political-v2-receipt.mjs';
import {nationalUniquenessBytes} from './official-identity-bind-national.mjs';
const need=(ok,code)=>{if(!ok)throw Error('official-identity-bind-audit:'+code);};
export async function auditNationalRoster({text,eligibility,auditorSigningKey}={}){
 need(typeof eligibility?.readPart==='function'&&auditorSigningKey?.type==='private'&&
  auditorSigningKey.algorithm.name==='Ed25519'&&auditorSigningKey.usages.includes('sign'),'auditor-required');
 need(typeof text==='string'&&text.length<=1048576,'size');
 const r=JSON.parse(text), checked=await encodeC38RollPackage(r);
 need(checked.text===text&&/^c38-ref-[A-Za-z0-9_-]{1,54}$/.test(r.id)&&
  r.fence.districts.length===8&&r.fence.districts.every((d,i)=>d===i),'national-package');
 const seen=new Map();
 let scanned=0, distinctRegistered=0;
 for(const p of r.parts){
  const cids=[];
  const actual=await eligibility.readPart({fence:Object.freeze({...r.fence,districts:Object.freeze([...r.fence.districts])}),
    expectedBasis:r.fence.basisDigest,part:p.part,commitment:r.commitment,
    visit({ordinal,cid,eligible}){
     need(ordinal===scanned+1&&ordinal<p.first+p.count&&typeof eligible==='boolean'&&
       typeof cid==='string'&&/^PN[0-9]{9}$/.test(cid),'cid-or-ordinal');
     const n=Number(cid.slice(2)), page=n>>>16, i=(n>>>3)&8191, mask=1<<(n&7);
     let bytes=seen.get(page);
     if(!bytes){bytes=new Uint8Array(8192);seen.set(page,bytes);}
     need((bytes[i]&mask)===0,'duplicate-cid');
     bytes[i]|=mask;
     scanned++;
     if(eligible){cids.push(cid);distinctRegistered++;}
    }});
  need(scanned===p.first+p.count-1&&cids.length===p.registered&&actual?.basisDigest===r.fence.basisDigest&&
    ['part','first','count','registered','rollRoot'].every(k=>p[k]===actual[k])&&
    p.rollRoot===await npcV2FrozenRollRoot({contestId:r.id,commitment:r.commitment,part:p.part},cids),'incomplete-or-mismatched-part');
 }
 need(scanned===r.fence.population&&distinctRegistered===checked.registered,'incomplete');
 const proof={id:r.id,registry:r.registry,identityRoot:r.identityRoot,manifest:checked.manifest,
  commitment:r.commitment,basisDigest:r.fence.basisDigest,parts:r.parts.length,scanned,distinctRegistered};
 const signature=await crypto.subtle.sign('Ed25519',auditorSigningKey,nationalUniquenessBytes(proof));
 return Object.freeze({...proof,signature:Array.from(new Uint8Array(signature),x=>x.toString(16).padStart(2,'0')).join('')});
}
