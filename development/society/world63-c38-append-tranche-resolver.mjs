// Offline candidate verification + compact membership contract. No D1 writes,
// no admission owner, no business events. Never treat verification as approval.
import {generatedFormalCidProposal} from './world63-pop-formal-durable.mjs';
const N=n=>Number.isSafeInteger(n)&&n>=0,H=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof b==='string'?new TextEncoder().encode(b):b)),x=>x.toString(16).padStart(2,'0')).join('');
const fromHex=s=>{if(typeof s!=='string'||s.length%2||!/^[a-f0-9]+$/.test(s))throw Error('malformed bitmap');const out=new Uint8Array(s.length/2);for(let i=0;i<out.length;i++)out[i]=Number.parseInt(s.slice(i*2,i*2+2),16);return out;};
const count=new Uint8Array(256);for(let i=1;i<256;i++)count[i]=count[i>>1]+(i&1);
const bit=(a,i)=>((a[i>>3]??0)>>(i&7))&1;
const membershipSQL=(ordinal='?',first='s.ordinal_first',hex='s.bitmap_hex')=>`((instr('0123456789abcdef',substr(${hex},CAST((${ordinal}-${first})/8 AS INTEGER)*2+1+CASE WHEN ((${ordinal}-${first})%8)<4 THEN 1 ELSE 0 END,1))-1) >> (((${ordinal}-${first})%8)%4))&1=1`;
export {membershipSQL};
export async function verifyAppendTrancheCandidate(candidate,baseline,expected){
 const m=candidate?.meta,rows=candidate?.rows,old=baseline?.districts;
 if(!m||!Array.isArray(rows)||rows.length!==296||!Array.isArray(old)||old.length!==296||m.epochId!==baseline.epochId||m.epochAt!==baseline.epochAt||
 m.format!=='world63-c38-append-only-tranche-proposal-v1'||m.existingAdmitted!==600000||m.approvalRequired!==true||m.cidCollisionSweepCompleted!==false||m.productionWrites!==0||m.actualIndividualVoterRegistrationKnown!==false||
 m.manifestId!==expected.manifestId||m.rangePlanHash!==expected.rangePlanHash||m.allocationHash!==expected.allocationHash||m.sourceHash!==expected.sourceHash||m.bitmapRoot!==expected.bitmapRoot||!H(m.bitmapRoot))throw Error('unverified candidate scope');
 let end=0,total=0,eligible=0,bytes=0;const hashes=[],shards=[];
 for(let i=0;i<296;i++){
  const r=rows[i],d=old[i];
  if(r.originDistrict!==d.originDistrict||r.first!==d.ordinalFirst||r.last!==d.ordinalLast||r.first!==end+1||!N(r.newCount)||!N(r.historicalEligibleCount)||r.historicalEligibleCount>r.newCount||!N(r.households)||!H(r.bitmapSha))throw Error('district scope mismatch');
  const a=fromHex(r.bitmapHex),size=r.last-r.first+1;if(a.length!==Math.ceil(size/8)||await sha(a)!==r.bitmapSha)throw Error('bitmap bytes mismatch');
  let c=0;for(const b of a)c+=count[b];if(c!==r.newCount)throw Error('bitmap population mismatch');
  for(let j=size;j<a.length*8;j++)if(bit(a,j))throw Error('tail padding occupied');
  for(const [first,last] of d.ranges){for(let j=first;j<=last;j++)if(bit(a,j-r.first))throw Error('first range overlap');}
  hashes.push([r.originDistrict,r.first,r.last,r.newCount,r.historicalEligibleCount,r.households,r.bitmapSha]);
  shards.push(Object.freeze({originDistrict:r.originDistrict,first:r.first,last:r.last,bytes:a,bitmapSha:r.bitmapSha}));end=r.last;total+=c;eligible+=r.historicalEligibleCount;bytes+=a.length;
 }
 if(end!==25000000||total!==m.newAdmitted||eligible!==m.newHistoricalEligible||m.totalAdmitted!==600000+total||m.totalAdmitted>25000000||await sha(JSON.stringify(hashes))!==expected.bitmapRoot)throw Error('manifest conservation mismatch');
 function selected(ordinal){if(!N(ordinal)||ordinal<1||ordinal>25000000)return null;let l=0,h=shards.length-1;while(l<=h){const mid=(l+h)>>1,s=shards[mid];if(ordinal<s.first)h=mid-1;else if(ordinal>s.last)l=mid+1;else return bit(s.bytes,ordinal-s.first)?{ordinal,originDistrict:s.originDistrict,bitmapSha:s.bitmapSha}:null;}return null;}
 return Object.freeze({source:'verified-unapproved-append-tranche-candidate',epochId:m.epochId,epochAt:m.epochAt,bitmapRoot:m.bitmapRoot,totalProposed:m.totalAdmitted,newProposed:total,estimatedRawBitmapBytes:bytes,existingAdmitted:600000,actualFormalAdmitted:600000,addedPopulation:0,requiresExplicitScopeApproval:true,requiresFullCollisionSweep:true,selected,async proposedIdentity(ordinal){const s=selected(ordinal);if(!s)return null;const cid=await generatedFormalCidProposal({epochId:m.epochId,epochAt:m.epochAt,ordinal});return {...s,cid,generation:1,formalRangeAdmitted:false,proposalOnly:true,materialized:false}}});
}
