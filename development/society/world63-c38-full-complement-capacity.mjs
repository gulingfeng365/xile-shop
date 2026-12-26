// Hypothetical 24.4M complement capacity only. Not a production owner or permission.
import {membershipSQL} from './world63-c38-append-tranche-resolver.mjs';
const P=25000000,OLD=600000;const n=x=>Number.isSafeInteger(x);
export const candidateStatus='unapproved-capacity-only';
export function complementShard(d){
 if(!d||typeof d.originDistrict!=='string'||!n(d.ordinalFirst)||!n(d.ordinalLast)||d.ordinalFirst<1||d.ordinalLast<d.ordinalFirst||d.ordinalLast>P||!Array.isArray(d.ranges))throw Error('invalid district');
 const size=d.ordinalLast-d.ordinalFirst+1,bytes=new Uint8Array(Math.ceil(size/8));bytes.fill(255);
 // Tail invalid bits are cleared (never admitted).
 for(let i=size;i<bytes.length*8;i++)bytes[i>>3]&=~(1<<(i&7));
 let old=0,p=d.ordinalFirst,complement=[];
 for(const [a,b] of d.ranges){if(!n(a)||!n(b)||a<p||b<a||b>d.ordinalLast)throw Error('invalid old interval');if(a>p)complement.push([p,a-1]);old+=b-a+1;
  for(let i=a-d.ordinalFirst;i<=b-d.ordinalFirst;i++)bytes[i>>3]&=~(1<<(i&7));p=b+1}
 if(p<=d.ordinalLast)complement.push([p,d.ordinalLast]);
 return {originDistrict:d.originDistrict,first:d.ordinalFirst,last:d.ordinalLast,old,proposed:size-old,oldRanges:d.ranges,complement,bytes};
}
export function buildCapacityCandidate(districts){
 if(!Array.isArray(districts)||districts.length!==296)throw Error('296 districts required');
 let p=1,old=0,proposed=0;const shards=districts.map(d=>{if(d.ordinalFirst!==p)throw Error('district coverage');const s=complementShard(d);p=s.last+1;old+=s.old;proposed+=s.proposed;return s});
 if(p!==P+1||old!==OLD||proposed!==P-OLD)throw Error('population conservation');
 return {population:P,old,proposed,shards,status:candidateStatus};
}
const bitExprHex=membershipSQL('q.ordinal','s.ordinal_first','s.bitmap_hex');
const nibble="lower(hex(substr(s.bitmap_blob,CAST((q.ordinal-s.ordinal_first)/8 AS INTEGER)+1,1)))";
const bitExprBlob=`((instr('0123456789abcdef',substr(${nibble},CASE WHEN ((q.ordinal-s.ordinal_first)%8)<4 THEN 2 ELSE 1 END,1))-1)>>(((q.ordinal-s.ordinal_first)%8)%4))&1=1`;
const bitExprRanges="EXISTS (SELECT 1 FROM json_each(s.complement_ranges) j WHERE q.ordinal BETWEEN json_extract(j.value,'$[0]') AND json_extract(j.value,'$[1]'))";
export function membershipQuery(mode='blob'){
 const method={blob:bitExprBlob,hex:bitExprHex,intervals:bitExprRanges}[mode];if(!method)throw Error('invalid benchmark mode');
 return `WITH q(epoch_id,epoch_at,proposal_id,ordinal,generation,origin_district) AS (VALUES(?,?,?,?,?,?)),
 s AS (SELECT t.epoch_id,t.epoch_at,t.proposal_id,t.origin_district,t.ordinal_first,t.ordinal_last,t.${{blob:'bitmap_blob',hex:'bitmap_hex',intervals:'complement_ranges'}[mode]} FROM audit_tranche_shards t WHERE t.epoch_id=(SELECT epoch_id FROM q) AND t.epoch_at=(SELECT epoch_at FROM q) AND t.proposal_id=(SELECT proposal_id FROM q) AND t.ordinal_first<=(SELECT ordinal FROM q) ORDER BY t.ordinal_first DESC LIMIT 1)
 SELECT s.origin_district,CASE WHEN (${method}) THEN 'hypothetical-complement' ELSE 'existing-range' END AS classification,
 CASE WHEN (${method}) THEN 0 ELSE 1 END AS old_scope,0 AS formal_write,1 AS proposal_only
 FROM s JOIN q ON s.epoch_id=q.epoch_id AND s.epoch_at=q.epoch_at AND s.proposal_id=q.proposal_id
 JOIN audit_tranche_policy p ON p.epoch_id=s.epoch_id AND p.epoch_at=s.epoch_at AND p.proposal_id=s.proposal_id
 WHERE q.ordinal BETWEEN s.ordinal_first AND s.ordinal_last AND q.generation=1 AND q.origin_district=s.origin_district AND p.status='unapproved-capacity-only'`;
}
export function capacityMembershipArgs({epochId,epochAt,proposalId,ordinal,generation,originDistrict}){
 if(typeof epochId!=='string'||!n(epochAt)||typeof proposalId!=='string'||!n(ordinal)||ordinal<1||ordinal>P||generation!==1||typeof originDistrict!=='string'||!originDistrict)return null;
 return [epochId,epochAt,proposalId,ordinal,generation,originDistrict];
}
