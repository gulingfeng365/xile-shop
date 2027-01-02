// Current industrial candidate geometry ledger overlay only; no real ownership, map signing,
// position, operational capacity, database, game runtime, permission or deployment.
import{createHash}from'node:crypto';import{gunzipSync,gzipSync}from'node:zlib';
const sha=s=>createHash('sha256').update(s).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),check=(b,m)=>{if(!b)throw Error(m)};
export const sourcePins=Object.freeze({
  "industry": "2e278c30332365c5b2a84c9c59531d1d30ce9b00eac913c4c0f48b0a05ceb327",
  "shared": "fff846708f097f9d31de8a435dd2a7018957830d5bf4ca0c419071a204354291",
  "expansion": "455159fdfc98a1f57be7e36992f0f909dbe83515245bee1c838fb8202277aa68",
  "first": "fedff9641ea22b62dc4ccfaa2053025117063e5fc4c5add3d92aa03f96bbe863",
  "delta": "ced41f2c23764247491ee834833f54c882d2f28a5ad2fb718570c0faebb3c5b7",
  "school": "d85bb5ed268b59cb4f56576e8fa19c7f9eecf7b9ca67b47c637759d9e794b270",
  "civicRaw": "801057e99dc9b89cf1868824a9e83d1fc8ea5407a5e69972c9380e1730336b96",
  "civicDecoded": "724341aac3599f822234df14b7a227d78199aa84f82f4b89463c71d24f02d9bd",
  "fuel": "52a6ff9405b83f807996c9135806829ba1a1d16a93e5b372271fba7734ef3419"
});
const inter=(a,b)=>a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3],key=(d,q)=>d+'/'+q.join(','),rowKey=r=>r.kind+'/'+key(r.district,r.oldConflictingQ);
const decode=s=>JSON.parse(gunzipSync(Buffer.from(s,'base64')).toString('utf8')),encode=x=>gzipSync(JSON.stringify(x),{level:9}).toString('base64');
const flat=r=>r.flatMap(([district,qs])=>qs.map(q=>({district,q}))),plain=r=>r.map(([district,q])=>({district,q}));
const group=(r,old)=>[...new Set([...old.map(x=>x[0]),...r.map(x=>x.district)])].map(d=>[d,r.filter(x=>x.district===d).map(x=>x.q)]),pairs=r=>r.map(x=>[x.district,x.q]);
function exact(raw,k){check(typeof raw[k]==='string'&&sha(raw[k])===sourcePins[k],'exact input source '+k);return JSON.parse(raw[k])}
function noOverlap(a,b){let n=0;for(const x of a)for(const y of b){n++;check(!inter(x.q,y.q),'current projected reservation overlaps '+key(x.district,x.q)+' / '+key(y.district,y.q))}return n}
export function composeSchoolPriorityIndustrialCurrentOverlay(raw){
 const I=exact(raw,'industry'),S=exact(raw,'shared'),E=exact(raw,'expansion'),A=exact(raw,'first'),B=exact(raw,'delta'),school=exact(raw,'school'),fuel=exact(raw,'fuel');
 check(A.rows.length===79&&A.rows.filter(r=>r.replacement).length===53&&B.rows.length===2&&B.rows.every(r=>r.replacement)&&B.priorInitialProofSHA256===sourcePins.first,'exact two phase source');
 check(B.schoolRouteEvidence.every(p=>A.schoolRouteEvidence.some(v=>v.district===p.district&&v.reconstructed===p.reconstructed&&v.sha256===p.sha256)),'two affected district path digest changed');
 const delta=new Map(B.rows.map(r=>[rowKey(r),r]));check(delta.size===2,'two replacement owner keys required');
 const rows=A.rows.map(a=>{const b=delta.get(rowKey(a));if(!b)return a;check(a.replacement&&b.replacement&&eq(a.originalMembers,b.originalMembers),'delta changed original owner');return b});
 check(rows.filter(r=>r.replacement).length===53&&rows.filter(r=>!r.replacement).length===26&&A.rows.filter(a=>!delta.has(rowKey(a))).every(a=>eq(a,rows.find(b=>rowKey(b)===rowKey(a)))),'previous accepted51/pending26 changed');
 const F=decode(I.currentFactoryPlanarReservations),Fs=decode(I.factorySoftProtectedReservations),G=decode(S.currentPlanarCandidateReservations),Gs=decode(S.compressedReservations),R=I.currentFreightPlanarReservations,Rs=I.freightSoftProtectedReservations;
 const old={factoryCurrent:flat(F),sharedCurrent:flat(G),freightCurrent:plain(R)},soft={factoryCurrent:flat(Fs),sharedCurrent:flat(Gs),freightCurrent:plain(Rs)};
 check(eq(Object.values(old).map(x=>x.length),[6935,1480,59])&&eq(Object.values(soft).map(x=>x.length),[7339,1557,70]),'original current/protected counts differ');
 const newCurrent={},newSoft={},newRows=[],historicIntermediate=[];
 for(const k of Object.keys(old)){const removed=rows.filter(r=>r.kind===k),drop=new Set(removed.map(r=>key(r.district,r.oldConflictingQ))),oldMap=new Map(old[k].map(r=>[key(r.district,r.q),r]));check(drop.size===removed.length&&[...drop].every(q=>oldMap.has(q)),'old targeted current q missing '+k);
  const added=removed.filter(r=>r.replacement).map(r=>({district:r.district,q:r.replacement.q,originalMembers:r.originalMembers.map(m=>m.id),oldQ:r.oldConflictingQ,kind:k}));
  newRows.push(...added);const intermediate=A.rows.filter(r=>r.kind===k&&delta.has(rowKey(r))).map(r=>({district:r.district,q:r.replacement.q,oldQ:r.oldConflictingQ,kind:k}));historicIntermediate.push(...intermediate);
  newCurrent[k]=old[k].filter(r=>!drop.has(key(r.district,r.q))).concat(added.map(({district,q})=>({district,q})));
  newSoft[k]=[...new Map([...soft[k],...intermediate,...added].map(r=>[key(r.district,r.q),{district:r.district,q:r.q}])).values()];
 }
 check(eq(Object.values(newCurrent).map(r=>r.length),[6924,1465,59])&&eq(Object.values(newSoft).map(r=>r.length),[7383,1563,75])&&newRows.length===53&&historicIntermediate.length===2,'final source counts');
 const allCurrent=Object.values(newCurrent).flat().concat(E.newGroups),allSoft=Object.values(soft).flat().concat(E.newGroups);
 const currentSet=new Set(allCurrent.map(r=>key(r.district,r.q)));check(currentSet.size===allCurrent.length,'duplicate current geometry reservation');
 const newOldChecks=noOverlap(newRows,allSoft);let pairChecks=0;for(let i=0;i<newRows.length;i++)for(let j=i+1;j<newRows.length;j++){pairChecks++;check(!inter(newRows[i].q,newRows[j].q),'new replacement pair conflict')}
 check(sha(raw.civic)===sourcePins.civicRaw,'civic ledger raw differs');const u=gunzipSync(Buffer.from(raw.civic.trim(),'base64'));check(sha(u)===sourcePins.civicDecoded,'civic ledger decoded differs');const civic=JSON.parse(u.toString('utf8')).softProtectedReservations;check(civic.length===132&&school.rows.length===1532&&fuel.proposal?.q.join(',')==='10584,10718,1,2','final school/government/service source counts');
 const schoolChecks=noOverlap(allCurrent,school.rows),governmentChecks=noOverlap(allCurrent,civic),fuelChecks=noOverlap(allCurrent,[{district:fuel.district,q:fuel.proposal.q}]);
 return{scope:'school-priority-current-industrial-geometry-overlay-v2',sourcePins,sourceOnly:true,mayActivate:false,oldCurrent:{factory:6935,shared:1480,freight:59},newCurrent:{factory:6924,shared:1465,freight:59,additionalDesignated:3},softProtectedCounts:{factory:7383,shared:1563,freight:75,additionalDesignated:3},currentFactoryPlanarReservations:encode(group(newCurrent.factoryCurrent,F)),factorySoftProtectedReservations:encode(group(newSoft.factoryCurrent,Fs)),currentSharedPlanarReservations:encode(group(newCurrent.sharedCurrent,G)),sharedSoftProtectedReservations:encode(group(newSoft.sharedCurrent,Gs)),currentFreightPlanarReservations:pairs(newCurrent.freightCurrent),freightSoftProtectedReservations:pairs(newSoft.freightCurrent),newReplacements:newRows,oldConflictingReservations:rows.map(r=>({district:r.district,q:r.oldConflictingQ,kind:r.kind,originalMembers:r.originalMembers.map(m=>m.id)})),supersededIntermediateReservations:historicIntermediate,typedNewPending:rows.filter(r=>!r.replacement).map(r=>({district:r.district,q:r.oldConflictingQ,kind:r.kind,originalMembers:r.originalMembers.map(m=>m.id),reason:'school-priority-no-independent-planar-replacement-within-current-native-search'})),unaffectedCurrent:{factory:6881,shared:1459,freight:55},schoolComponents:1532,governmentSoftQ:132,schoolChecks,governmentChecks,fuelChecks,newOldChecks,newPairChecks:pairChecks,strictCurrentSchoolOverlap:0,strictCurrentGovernmentOverlap:0,actualThreeDimensionalCollision:null,actualRoadAccess:null,actualLandRights:null,actualOperatingCapacity:null,formalWriteAuthorized:false};
}
