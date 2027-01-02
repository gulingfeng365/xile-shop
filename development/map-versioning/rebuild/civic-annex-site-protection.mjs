// Original exact source protection union for small civic annex candidates.
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
const sha=x=>createHash('sha256').update(x).digest('hex'),check=(b,m)=>{if(!b)throw Error(m)};
const pins={institution:'9ce4db5282026fce427c63f9ea045f9377c4b21479226d102d31b9ed8289bc97',school:'46f5b4c50fac5d345495e2f1ed42733ecc1b09404bd04d74ee9cf6c4adba81df',joint:'f864636a293d58dca3aece3b93f9d335cf586c8468f0b481d3f939af0a3473a4',
 remaining:'88ed377760fd337993a499c565fa8f8ddea6df9021a253ba878bd91c939d7a85',stationRecheck:'39e7726b1bf6acc023010555f9b54890613ae0deb9aa19b1b2e175caf5a5f6d4',priorFive:'93313ec7d73ed1b0674f41f39663f13a1bb21bf9751b6084315d3d8c2af9e89b',sixProof:'127be8b804d8c6b0b4ddcc45a03410b231cc6349656addac72eb6dea05a77e09',nextTwo:'299de9a3b57cc10aabbd837fa0e28b2112080e53fe73c38d88dd91015670e96b',last:'5dbec5b58b335ca81311bd843181297be163e1890b563fc4b69a23dd16f1e23c',industrial:'2e278c30332365c5b2a84c9c59531d1d30ce9b00eac913c4c0f48b0a05ceb327',shared:'fff846708f097f9d31de8a435dd2a7018957830d5bf4ca0c419071a204354291',school612:'e73bc7ef47bff0196936b207577d604ba66c8488ffa83f69c227845e33a72619',schoolObserved846:'6bbdfdec3ea53e4fa166e15f795a40e565b96f1abcc607617d8a509a6b8e28d2',industryDesignated:'455159fdfc98a1f57be7e36992f0f909dbe83515245bee1c838fb8202277aa68',
 ...{"school1787":"c2583744a24489734a4db456c52520f70d14e667f5261092416c089ff4d87099","school73batch1":"2018d4b6bd639df57022ba9bc9d66f55dfd6fc6e908e591a9918628f38a5c25c","school73batch2":"97bcab91752de3b0c0860ead12111a5e4d663ff56840b71184e878ab95f2bf07","schoolFY":"ae410171bbcd936e289cb78c3a2cf125f42ff9790479bee4d22673b65f2813ca","schoolAffected3":"a478f6e0225fce8a713144036b75d9bc57601997893dcd1b2a08b4b744737835","fire118":"318318b96b77b1ce661f9d0a415982435fa701848eb8be25c7d94eb8b62702d8","airport":"3cce75f0b04cba988a6b8def014ba735dca4c64ce47998bb030ea68dd05f3f8d","retarget":"08fffc04832adc8c495bbe041d0483f00bb6b913c5a941cf21cab1169c514918","schoolJC":"95ba67a983b33a6bac240cbe6163c1c1e96d17adb70a7eed03a9311b78a9d3d1","schoolV7new":"79550ae8bebb070dd9fbaa9d954a3780b88bbe2cedc5d204576e02dc30f339a6","currentAllocations":"b6a8db63bbaa44b6366f79752d9bdf9a05dfc1578f41267f69629ab67a3ad5ae"}};
const exact=(k,bytes)=>{check(sha(bytes)===pins[k],'exact protection source differs '+k);return JSON.parse(bytes)};
const qok=q=>Array.isArray(q)&&q.length===4&&q.every(Number.isSafeInteger)&&q[0]>=0&&q[1]>=0&&q[2]>0&&q[3]>0;
export function deriveActualComposedCivicLocks({inventoryBytes,readOriginal,readCandidate}={}){
 const inventorySHA=sha(inventoryBytes);check(inventorySHA==='07e7d3efb78aedb3e3f4dc5835fb0167e69d09f86308dab88b0191f79dc62bac','exact composed national source inventory differs');
 const inv=JSON.parse(inventoryBytes),allocated=[],files={},counts={orig:0,over:0};
 check(inv.rows.length===296&&new Set(inv.rows.map(r=>r.district)).size===296&&inv.counts.retainedPriorInstitutionExpansionReferences===565&&inv.mayActivate===false,'wrong composed source scope');
 for(const r of inv.rows){
  const original=readOriginal(r.district);check(sha(original)===r.originalDigest,'old exact district mismatch '+r.district);
  let bytes=original,source='original';
  if(r.unsignedCandidateDigest!==r.originalDigest){const next=readCandidate(r);bytes=next.bytes;source=next.source;check(sha(bytes)===r.unsignedCandidateDigest,'actual candidate district mismatch '+r.district);counts.over++;}else counts.orig++;
  files[source]=(files[source]??0)+1;
  const old=JSON.parse(original),candidate=JSON.parse(bytes),oldQs=new Set(old.places.flatMap(p=>p.blocks.map(q=>q.slice(0,4).join(','))));
  for(const place of candidate.places)for(const raw of place.blocks){const q=raw.slice(0,4);if(!oldQs.has(q.join(','))){check(qok(q),'invalid actual candidate q');allocated.push({district:r.district,settlement:place.id,q,sourceDigest:r.unsignedCandidateDigest});}}
 }
 check(allocated.length===593&&new Set(allocated.map(r=>r.q.join(','))).size===593&&counts.over===293&&counts.orig===3,'actual composed q coverage differs');
 return {inventorySHA,counts,files,missing:[],allocated};
}
export function collectCivicSiteProtection({institutionBytes,schoolBytes,jointBytes,inputs}={}){
 const r={institution:exact('institution',institutionBytes),school:exact('school',schoolBytes),joint:exact('joint',jointBytes)};
 for(const k of Object.keys(pins).filter(k=>!Object.hasOwn(r,k)))r[k]=exact(k,inputs[k]);
 const sourceCounts={},rows=new Map(),rects=[];
 function mark(d,q,kind){check(typeof d==='string'&&qok(q),'invalid protected map q '+kind);sourceCounts[kind]=(sourceCounts[kind]??0)+1;const key=d+'\0'+q.join(','),old=rows.get(key)??{district:d,q,kinds:[]};if(!old.kinds.includes(kind))old.kinds.push(kind);rows.set(key,old);}
 for(const d of r.institution.districts)for(const p of d.plans)if(p.candidateBlock)mark(d.district,p.candidateBlock.slice(0,4),'original-institution');
 for(const d of r.school.districts)for(const p of d.rows)if(p.candidate?.q)mark(d.district,p.candidate.q.slice(0,4),'original-school-whole');
 for(const d of r.joint.districts)for(const p of d.selected)mark(d.district,p.option.q.slice(0,4),'original-joint-selected');
 for(const p of r.remaining.reservations){mark(p.district,p.q,'remaining-institution-union');for(const q of p.componentBlocks??[])mark(p.district,q,'remaining-institution-component');}
 for(const p of r.retarget.rows)for(const q of [p.oldRaw,p.badRaw,p.nextRaw])mark(p.district,q.slice(0,4),'rail-retarget-old-bad-current');
 check(r.currentAllocations.inventorySHA==='07e7d3efb78aedb3e3f4dc5835fb0167e69d09f86308dab88b0191f79dc62bac'&&r.currentAllocations.missing.length===0&&r.currentAllocations.allocated.length===593,'wrong actual composed source allocation');
 for(const p of r.currentAllocations.allocated)mark(p.district,p.q,'actual-composed-current');
 for(const p of r.stationRecheck.checked)mark(p.district,p.q,'station-institution');
 for(const p of r.priorFive.rows)for(const z of p.proposal?[p.proposal]:p.splitProposal.componentShapes)mark(p.district,z.q,'native-rail-host-annex');
 for(const p of [...r.sixProof.rows,...r.nextTwo.rows].filter(x=>x.proposal))mark(p.district,p.proposal.q,'native-rail-host-annex');
 mark(r.last.district,r.last.proposal.q,'rail-host-own-existing-reuse');
 for(const [d,qs]of JSON.parse(gunzipSync(Buffer.from(r.industrial.factorySoftProtectedReservations,'base64'))))for(const q of qs)mark(d,q,'factory-soft');
 for(const [d,q]of r.industrial.freightSoftProtectedReservations)mark(d,q,'freight-soft');
 for(const [d,qs]of JSON.parse(gunzipSync(Buffer.from(r.shared.compressedReservations,'base64'))))for(const q of qs)mark(d,q,'shared-industry-soft');
 for(const p of r.industryDesignated.newGroups)mark(p.district,p.q,'industry-designated');
 for(const p of r.school612.components)mark(p.district,p.q,'school612');
 for(const p of r.schoolJC.components)mark(r.schoolJC.district,p.q,'school-JC01-old');
 for(const [kind,name]of [['school846','schoolObserved846'],['school1403','schoolV7new'],['school1787','school1787']])for(const d of r[name].districts)for(const p of d.components)mark(d.district,p.q,kind);
 for(const [kind,name]of [['school73b1','school73batch1'],['school73b2','school73batch2'],['school73FY','schoolFY']])for(const d of r[name].results)for(const s of d.rows)for(const p of s.components??[])mark(d.id,p.q,kind);
 for(const c of r.schoolFY.affectedSY02Changes??[])for(const [_,q]of [...(c.old??[]),...(c.new??[])])mark('YD-SY-02-D01',q,'school73FY-old-new');
 for(const d of r.schoolAffected3.districts){for(const s of d.rows)for(const p of s.components??[])mark(d.id,p.q,'school-affected3');for(const c of d.changes??[])for(const [_,q]of [...(c.old??[]),...(c.new??[])])mark(d.id,q,'school-affected3-old-new');}
 for(const p of r.fire118.union)mark(p.district,p.q,'fire-annex-full-conservative-union');
 for(const p of r.airport.rows)for(const rect of p.candidate.proposedReservationRects){check(Array.isArray(rect)&&rect.length===4&&rect.every(Number.isFinite)&&rect[2]>0&&rect[3]>0,'wrong actual airport proposal rectangle');rects.push({district:p.district,rect,kind:'airport-rear-hall-and-shaft'});}
 check(sourceCounts['original-institution']===464&&sourceCounts['original-school-whole']===1822&&sourceCounts['original-joint-selected']===111&&sourceCounts['remaining-institution-union']===148&&sourceCounts['remaining-institution-component']===178&&sourceCounts['actual-composed-current']===593&&sourceCounts['station-institution']===21&&sourceCounts['native-rail-host-annex']===18&&sourceCounts['factory-soft']===7339&&sourceCounts['freight-soft']===70&&sourceCounts['shared-industry-soft']===1557&&sourceCounts['school1787']===1060&&sourceCounts['fire-annex-full-conservative-union']===118&&rects.length===4,'incomplete source owner protection');
 return {scope:'original-and-provisional-civic-site-protection-index-v1',pins,sourceCounts,rows:[...rows.values()].sort((a,b)=>a.district.localeCompare(b.district)||a.q.join(',').localeCompare(b.q.join(','))),worldRects:rects,softAndOldReservationsConservative:true,sourceOnly:true,actualLandRights:null,mayActivate:false,authorizesWrite:false};
}

export function appendVerifiedCivicSchoolHTXLC({priorProtectionBytes,schoolHTXLCBytes}={}){
 check(sha(priorProtectionBytes)==='734e8236a1ea191a8b25e7eed1b323663ee1cf34180734bd6d5f58344a796169','wrong actual prior protection index');
 const schoolSHA=sha(schoolHTXLCBytes);check(schoolSHA==='7c2abfaca52d341856358c693968b3eaf901bd7bc9199d30e3a5c1957d582f6b','wrong exact latest HT01/XLC school evidence');
 const prior=JSON.parse(priorProtectionBytes),q=JSON.parse(schoolHTXLCBytes),rows=new Map(prior.rows.map(r=>[r.district+'\0'+r.q.join(','),r]));let added=0;
 check(prior.rows.length===13209&&q.sourceOnly===true&&q.mayActivate===false&&q.actualLandRights===null,'wrong protection scope');
 for(const d of q.results)for(const s of d.rows)for(const p of s.components??[]){check(qok(p.q)&&['YD-HT-01-D01','YD-XL-XLC-YX'].includes(d.id),'bad actual HT/XLC school q');const key=d.id+'\0'+p.q.join(','),old=rows.get(key)??{district:d.id,q:p.q,kinds:[]};if(!old.kinds.includes('school73-HT01-XLC-current'))old.kinds.push('school73-HT01-XLC-current');rows.set(key,old);added++;}
 check(added===56,'latest school HT01/XLC q incomplete');return {...prior,pins:{...prior.pins,schoolHTXLC:schoolSHA},sourceCounts:{...prior.sourceCounts,'school73-HT01-XLC-current':added},rows:[...rows.values()].sort((a,b)=>a.district.localeCompare(b.district)||a.q.join(',').localeCompare(b.q.join(','))),priorProtectionSHA:sha(priorProtectionBytes)};
}
