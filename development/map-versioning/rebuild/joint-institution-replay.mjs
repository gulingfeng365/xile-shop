// Source-only projection of a separately pinned joint geometry report onto
// existing institutional replay. School land remains reserved geometry only.
import {isDeepStrictEqual as same} from 'node:util';
const ck=(b,m)=>{if(!b)throw Error(m)};
const ready=new Set(['same-block-repack','adjacent-extent-review','same-settlement-whole-block-relocation-review']);
const schoolReady='whole-campus-relocation-geometric-candidate';
const q4=q=>Array.isArray(q)&&q.length>=4&&q.slice(0,4).every(Number.isSafeInteger)&&q[0]>=0&&q[1]>=0&&q[2]>0&&q[3]>0;
const hit=(a,b)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
const by=(xs,key)=>{const m=new Map(xs.map(x=>[key(x),x]));ck(m.size===xs.length,'duplicate joint input key');return m;};
export function projectJointDistrict(land,school,joint){
 ck(land.district===school.district&&land.sourceDigest===school.sourceDigest,'different signed inputs');
 const l=structuredClone(land),s=structuredClone(school),lp=by(l.plans,x=>x.blockKey),sp=by(s.rows,x=>x.sourceId);
 const original=[];for(const a of lp.values())if(ready.has(a.status))for(const b of sp.values())if(b.state===schoolReady&&q4(a.candidateBlock)&&q4(b.candidate?.q)&&hit(a.candidateBlock,b.candidate.q)) original.push(['institution:'+a.blockKey,'school:'+b.sourceId]);
 const originalKeys=new Set(original.flat());
 if(!joint){ck(!original.length,'joint resolution missing for blocked district');return {land:l,school:s,resolved:0,changed:0};}
 ck(joint.district===l.district&&joint.sourceDigest===l.sourceDigest&&!joint.searchCapped&&joint.optimalWithinEnumeratedOptions===true&&!joint.unselected.length,'unresolved/wrong joint source');
 const pairKey=v=>v.join('\u001f');
 ck(same(original.map(pairKey).sort(),joint.pairs.map(pairKey).sort()),'original conflict evidence differs');
 const nodes=by(joint.nodes,x=>x.id),chosen=by(joint.selected,x=>x.id);
 ck(nodes.size===originalKeys.size&&chosen.size===nodes.size&&joint.selectedCount===chosen.size&&[...originalKeys].every(k=>nodes.has(k)&&chosen.has(k)),'incomplete joint resolution');
 let changed=0;
 for(const [id,n] of nodes){
  const o=chosen.get(id).option;
  ck(q4(o.q)&&o.q.length===4&&o.formalWriteAuthorized===false&&o.mayActivate===false&&o.actualLandRights===null&&o.actualPlacement===null&&o.actualRoadAccess===null&&o.actualMigrationApproval===null&&n.options.some(x=>same(x,o)),'selected option not exact unapproved candidate');
  ck(o.current===same(o.q,n.originalProposal),'option current flag inconsistent');if(!o.current)changed++;
  if(n.kind==='institution'){
   const p=lp.get(n.sourceKey),r=o.proof.rawBlock;
   ck(id==='institution:'+n.sourceKey&&p&&same(p,n.originalPlan)&&same(p.candidateBlock.slice(0,4),n.originalProposal)&&n.settlement===p.settlementId,'institution original mismatch');
   ck(Array.isArray(r)&&same(r.slice(0,4),o.q)&&[0,1].includes(r[4])&&r[7]===Number(p.blockKey.split(':').at(-2))&&Array.isArray(r[5])&&Array.isArray(r[6]),'invalid selected raw block');
   // Rebuild specs from the canonical expanded design, not per-option local ids.
   p.candidateBlock=r.slice(0,5);p.candidateRowSplit=r[5].length;p.prospectiveAddressAndParking=o.proof.prospectiveAddressAndParking;
   if(o.proof.localSignedDependencyLocators){ck(Array.isArray(o.proof.localSignedDependencyLocators)&&o.proof.localSignedDependencyLocators.every(k=>typeof k==='string')&&o.proof.completeNationwideDependencyProof===false,'invalid joint local dependency locators');p.jointSelectedDependencyLocators=o.proof.localSignedDependencyLocators;}
  }else{
   ck(n.kind==='school'&&id==='school:'+n.sourceKey,'bad joint kind');const p=sp.get(n.sourceKey),r=o.proof;
   ck(p&&same(p,n.originalPlan)&&same(p.candidate.q,n.originalProposal)&&n.settlement===p.settlement&&r.originalSchoolId===p.sourceId&&r.sourceSeats===p.sourceSeats&&r.requiresMultiBlockOwner===true,'school original mismatch');
   // Only q is consumed by institutional conflict checks; don't invent a
   // translated road, campus boundary, school placement, or occupancy.
   p.candidate={...p.candidate,q:o.q,jointReservedOnly:true};
  }
 }
 ck(changed===joint.changedOriginalProposals,'joint changed count differs');
 const all=[...lp.values()].filter(x=>ready.has(x.status)).map(x=>({id:x.blockKey,q:x.candidateBlock})).concat([...sp.values()].filter(x=>x.state===schoolReady).map(x=>({id:x.sourceId,q:x.candidate.q})));
 for(let i=0;i<all.length;i++)for(let k=i+1;k<all.length;k++)ck(!hit(all[i].q,all[k].q),'joint candidate overlaps '+all[i].id+' '+all[k].id);
 return {land:l,school:s,resolved:chosen.size,changed};
}
