// Static source-only publisher route dependency handoff. No runtime, map
// activation, signed owner authority, journey, real rights, swept rerun or
// release operation. The original map topology and authority guards stay.
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true}),hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const ck=(x,m)=>{if(!x)throw Error(m)},json=b=>JSON.parse(dec.decode(b)),raw=x=>enc.encode(JSON.stringify(x)+'\n');
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),hash=x=>sha(raw(x));
const exact=async(b,h,m)=>{ck(b instanceof Uint8Array&&await sha(b)===h,'wrong exact '+m);return json(b)};
const unzip=async b=>new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const pins=Object.freeze({priorOwner:'fcc0f4cf68e0f6a509b9203db9753cb5ad0dbad10c1ae0fd878acf9fcf3dd3d9',owner:'820ef3faa7452d97f94be23bb119296fa78f1c27230a9aa6ebb73f18b36381e9',replacements:'f9159def525eac4ecd0de033b5cf92cfedd055dab7f1b33a4ca97f6d71bb5ccf',nativeYards:'1a664ad5b83e6ca54d1d3006ec5bb3c739172ea3a18a87b91a4bb3e4510f436e',nativeCover:'f1a24ed86553d997bd0b411cb9162698d98c9c99dd10d441c85246476696f8ce',measured:'130a70a0f825dc4fef82237ce1b9984dd977665c3db4f39be1754c7f308b33a8',topology:'7ffe76646659d4be035c86a57d595cee28ae2c870a980fc171ebdcc02d48829a',prospective:'df21d7383b182599386cdc1410b055ef4bb3ff0661d20515e4c14bd9e77b87a2'});
const parent='306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27',inventory='94fe40a91ad693e5f3e2c3f1eb464f0468817021b0d811097e7b25b7ad6542d4',compactIndex='a53eab9caac3b94c5e83107f31fd537658ab8c16722c1bac17d804a9eab1e188';
const draft=x=>x.sourceOnly===true&&x.mayActivate===false,by=(a,key='district')=>{const m=new Map(a.map(r=>[r[key],r]));ck(m.size===a.length,'duplicate scope identity '+key);return m;};
const yardReason='native yard lattice requires original transit owner';
const countsKeys=['districts','topologyDistricts','nativeYardRefs','exactFinalRawYards','maskedBaseNativeYards','pendingOtherRefs','nativeRailLines','oldCoverDeficits','currentCoverDeficits','newOrWorseCover','topologyRailLines','topologyOldCoverDeficits','topologyCurrentCoverDeficits'];
const empty=()=>Object.fromEntries(countsKeys.map(k=>[k,0])),add=(a,b)=>{for(const k of countsKeys)a[k]+=b[k]};
async function prepare(inputs){
 const names=['priorOwner','owner','replacements','nativeYards','nativeCover','measured','topology','prospective'];
 ck(Object.keys(inputs).length===names.length&&names.every(k=>Object.hasOwn(inputs,k)),'exact byte source inputs required');
 const [prior,current,rep,yd,cover,meas,topo,pros]=await Promise.all(names.map(k=>exact(inputs[k],pins[k],k)));
 ck([prior,current,rep,yd,cover,meas,pros].every(draft)&&prior.signedMap===false&&current.signedMap===false&&rep.signedMap===false&&meas.signedMap===false&&yd.actualRailAuthority===null&&yd.actualLiveService===null&&cover.actualRailAuthority===null&&cover.actualLiveService===null&&pros.actualRoadAuthority===null&&pros.manifestDigest===null&&pros.bundleDigest===null&&pros.releaseDigest===null,'source evidence claims authority');
 ck(prior.originalMapPin.manifestDigest===parent&&same(prior.originalMapPin,current.originalMapPin)&&same(current.originalMapPin,cover.parentPin)&&same(current.originalMapPin,meas.originalPin)&&current.finalInventorySHA===inventory&&rep.parentLedgerSHA===pins.priorOwner&&rep.newLedgerSHA===pins.owner&&yd.inventorySHA===inventory&&cover.inventorySHA===inventory&&pros.inventorySHA===inventory&&meas.compactInventorySHA===compactIndex,'original parent/geometry lineage mismatch');
 ck(yd.sweep===false&&yd.counts.districts===293&&yd.counts.unchanged===3&&yd.counts.yards===5431&&yd.counts.lines===5439&&yd.counts.exactPassDistricts===293&&yd.counts.exactPassYards===5431&&!yd.failures.length&&yd.unchangedExactRailGeometry===true&&await hash(yd.rows)===yd.rowsSHA,'native yard actual proof mismatch');
 ck(cover.counts.districts===293&&cover.counts.lines===5439&&cover.counts.oldDeficit===191&&cover.counts.newDeficit===190&&cover.counts.newOrWorse===0&&!cover.newOrWorse.length&&await hash(cover.rows)===cover.rowsSHA,'native line cover proof mismatch');
 ck(meas.fullProofSHA==='5c5bc49461d5f300937f0aee80397520ea9170dae2e40a3823e32b4b932a266e'&&meas.rows.length===296&&topo.length===263&&topo.filter(r=>r.actualFootways).length===173&&pros.resources.length===296&&pros.counts.withDraftMask===137&&await hash(pros.resources)===pros.resourcesDigest&&current.originalDistricts===296&&current.counts.routeReferenceRecords===6043&&rep.rows.length===28&&prior.shards.length===12&&current.shards.length===12,'incomplete actual publisher source scope');
 const originalLineIDs=cover.rows.flatMap(r=>r.rows.map(x=>x.id));ck(originalLineIDs.length===5439&&new Set(originalLineIDs).size===5439,'original rail line IDs are not unique nationwide');
 return {prior,current,replacements:by(rep.rows),yards:by(yd.rows),cover:by(cover.rows),measured:by(meas.rows),topology:by(topo),prospective:by(pros.resources),sameOriginal:new Set(yd.skipped),coverSameOriginal:new Set(cover.unchangedDistricts)};
}
async function reviewState(s,state,priorGzip){
 const prior=s.prior.shards.find(r=>r.state===state),current=s.current.shards.find(r=>r.state===state);
 ck(prior&&current&&await sha(priorGzip)===prior.gzipSHA,'wrong exact prior owner state '+state);
 const oldRaw=await unzip(priorGzip),doc=await exact(oldRaw,prior.rawSHA,'historical state '+state);
 ck(doc.state===state&&draft(doc)&&doc.signedMap===false&&doc.formalWriteAuthorized===false&&doc.districts.length===current.districts,'invalid historical state');
 const sums=Object.fromEntries(Object.keys(doc.counts).map(k=>[k,0]));let replacements=0;
 for(let i=0;i<doc.districts.length;i++){
  let a=doc.districts[i],rep=s.replacements.get(a.district);if(rep){ck(rep.originalDigest===a.originalDigest,'replacement changed original public identity');doc.districts[i]=a=rep;replacements++;}
  for(const k in sums){ck(Number.isSafeInteger(a.counts[k])&&a.counts[k]>=0,'invalid original count');sums[k]+=a.counts[k];}
 }
 doc.counts=sums;const complete=raw(doc);ck(complete.length===current.rawBytes&&await sha(complete)===current.rawSHA,'final exact owner state differs '+state);
 const rows=[],totals=empty(),pendingGroups={},seenLines=new Set();
 for(const a of doc.districts){
  const d=a.district,m=s.measured.get(d),p=s.prospective.get(d),y=s.yards.get(d),c=s.cover.get(d),t=s.topology.get(d),refs=a.retainedReferenceLocators;
  ck(m&&p&&a.originalDigest===m.originalSHA&&a.finalCandidateDigest===m.baseSHA&&a.nativeReviewDigest===m.originalNativeReviewSHA&&m.baseSHA===p.baseDigest&&m.compactSHA===p.hypotheticalFullDigest&&same(m.mask?.maskSHA??null,p.compactMaskDigest)&&a.originalPublicRouteSectionsByteSemanticEqual===true&&a.actualAffectedPrivateOwners===null&&a.actualPropertyOrParkingRights===null&&a.actualPositionMigration===null&&a.routeClearanceNotProvenByThisLedger===true,'candidate original/native owner source identity mismatch '+d);
  ck(Array.isArray(refs)&&refs.length===a.counts.routeReferenceRecords&&new Set(refs.map(r=>JSON.stringify(r.slice(0,3)))).size===refs.length&&refs.every(r=>Array.isArray(r)&&r.length===5&&['metro','footways','passages','shopping'].includes(r[0])&&typeof r[1]==='string'&&(r[2]===null||Number.isSafeInteger(r[2])&&r[2]>=0)&&hex(r[3])),'incomplete original route locators '+d);
  const changed=m.originalSHA!==m.baseSHA,masked=!!m.mask;
  const yy=refs.filter(r=>r[0]==='metro'&&r[1]==='yards'),other=refs.filter(r=>r[0]!=='metro'||r[1]!=='yards');
  const q=empty();q.districts=1;q.pendingOtherRefs=other.length;
  if(t){
   ck(changed&&hex(t.originalTopologySHA)&&hex(t.candidateTopologySHA)&&t.originalTopologySHA!==t.candidateTopologySHA,'wrong original topology evidence');
   q.topologyDistricts=1;
  }
  if(changed){
   ck(y&&c&&!s.sameOriginal.has(d)&&!s.coverSameOriginal.has(d)&&y.originalDigest===m.originalSHA&&c.originalDigest===m.originalSHA&&y.candidateDigest===m.baseSHA&&c.candidateDigest===m.baseSHA&&hex(y.metroSHA)&&y.exactEqual===true&&typeof y.old==='object'&&y.old!==null&&same(y.old,y.candidate)&&y.originalLines===c.counts.lines&&c.rows.length===c.counts.lines,'actual native yard/cover source mismatch '+d);
   ck(Number.isSafeInteger(y.originalYards)&&y.originalYards>=0&&Number.isSafeInteger(y.originalLines)&&y.originalLines>=0,'bad yard/line counts');
   for(const line of c.rows){ck(typeof line.id==='string'&&!seenLines.has(line.id)&&hex(line.trackSHA)&&['through','local','legacyOther'].includes(line.kind)&&Number.isFinite(line.depthM)&&Number.isFinite(line.oldCoverM)&&Number.isFinite(line.candidateCoverM)&&typeof line.oldDeficit==='boolean'&&typeof line.newDeficit==='boolean'&&line.newOrWorse===false&&(!line.newDeficit||line.oldDeficit)&&!(line.kind==='through'&&line.newDeficit),'actual original cover line drift');seenLines.add(line.id);}
   q.nativeRailLines=c.rows.length;q.oldCoverDeficits=c.rows.filter(r=>r.oldDeficit).length;q.currentCoverDeficits=c.rows.filter(r=>r.newDeficit).length;q.newOrWorseCover=c.rows.filter(r=>r.newOrWorse).length;
   ck(q.oldCoverDeficits===c.counts.oldDeficit&&q.currentCoverDeficits===c.counts.newDeficit&&q.newOrWorseCover===c.counts.newOrWorse,'cover per-district counts differ');
   if(t){q.topologyRailLines=q.nativeRailLines;q.topologyOldCoverDeficits=q.oldCoverDeficits;q.topologyCurrentCoverDeficits=q.currentCoverDeficits;}
   // The existing owner ledger conservatively labels every original yard in
   // each changed-topology district, not just a sampled nearby yard. The
   // previous exact native audit measured ALL those same yard records.
   if(t)ck(yy.length===y.originalYards&&yy.every(r=>r[4]===yardReason)&&yy.map(r=>r[2]).sort((a,b)=>a-b).every((v,i)=>v===i),'yard locator coverage not complete/ordered '+d);
   else ck(!yy.length,'yard ref without changed topology evidence');
  }else ck(!t&&!yy.length&&!other.length&&s.sameOriginal.has(d)&&s.coverSameOriginal.has(d)&&!y&&!c,'unchanged district acquired a route claim');
  q.nativeYardRefs=yy.length;if(masked){ck(t&&m.baseSHA!==m.compactSHA,'unexpected mask scope');q.maskedBaseNativeYards=yy.length;}
  else {ck(m.baseSHA===m.compactSHA,'unmasked raw differs');q.exactFinalRawYards=yy.length;}
  for(const r of other){const k=r[0]+'/'+r[1];pendingGroups[k]=(pendingGroups[k]??0)+1;}
  add(totals,q);
  rows.push({district:d,originalSHA:m.originalSHA,baseSHA:m.baseSHA,compactSHA:m.compactSHA,originalNativeReviewSHA:m.originalNativeReviewSHA,topologyVeto:!!t,originalTopologySHA:t?.originalTopologySHA??null,candidateTopologySHA:t?.candidateTopologySHA??null,originalHasFootways:t?.actualFootways??null,draftMaskSHA:m.mask?.maskSHA??null,originalRouteRefsSHA:await hash(refs),nativeOriginalMetroSHA:y?.metroSHA??null,nativeYardProofRowSHA:y?await hash(y):null,nativeCoverProofRowSHA:c?await hash(c):null,nativeYardPhysicalStatus:!yy.length?'not-a-yard-impact':masked?'exact-base-native-geometry-only-mask-surface-access-pending':'exact-final-native-geometry-sweep-not-rerun',coveredYardRefs:yy.map(r=>({originalYardOrdinal:r[2],originalRecordSHA:r[3],originalLocatorReason:r[4]})),coverDeficitStillPending:c?.rows.filter(r=>r.newDeficit).map(r=>({id:r.id,kind:r.kind,depthM:r.depthM,oldCoverM:r.oldCoverM,candidateCoverM:r.candidateCoverM,originalTrackSHA:r.trackSHA,oldDeficit:true,newOrWorse:false}))??[],otherRouteRefsPending:other,counts:q,originalRailAuthority:null,actualSurfaceRouteAuthority:null,fullSweptClearanceVerified:null,actualOfficialTravel:null});
 }
 return {format:'canonical-native-rail-yard-publisher-source-component-v1',sourceOnly:true,signedMap:false,mayActivate:false,authorizesWrite:false,state,exactFinalOwnerStateSHA:current.rawSHA,typedReplacementRows:replacements,counts:totals,pendingGroups,rows,fullPublisherRouteLedger:null,actualRailAuthority:null,actualMapApproval:null};
}
// Exact raw public inputs only; an externally provided scope, proof flag,
// arbitrary callback or caller-declared authority cannot substitute for hashes.
export async function inspectCanonicalRailYardState({inputs,state,priorStateGzip}){
 return reviewState(await prepare(inputs),state,priorStateGzip);
}
// Intended complete national source handoff. The source-only state inputs are
// read once by exact manifest scope; no owner/private or deployment callback.
export async function inspectCanonicalNationalRailYardSource({inputs,readPriorState}){
 const s=await prepare(inputs);ck(typeof readPriorState==='function','exact prior state bytes required');
 const states=[];for(const p of s.prior.shards)states.push(await reviewState(s,p.state,await readPriorState(p.state)));
 return finishNationalSource(states);
}
function finishNationalSource(states){
 const totals=empty(),seen=new Set(),stateSeen=new Set(),allPending={};let replacements=0;
 for(const result of states){ck(!stateSeen.has(result.state),'duplicate state result');stateSeen.add(result.state);for(const r of result.rows){ck(!seen.has(r.district),'duplicate actual district');seen.add(r.district);}
   add(totals,result.counts);replacements+=result.typedReplacementRows;for(const[k,v]of Object.entries(result.pendingGroups))allPending[k]=(allPending[k]??0)+v;}
 ck(stateSeen.size===12&&seen.size===296&&replacements===28&&totals.topologyDistricts===263&&totals.nativeYardRefs===4965&&totals.exactFinalRawYards===2448&&totals.maskedBaseNativeYards===2517&&totals.pendingOtherRefs===1078&&totals.nativeRailLines===5439&&totals.oldCoverDeficits===191&&totals.currentCoverDeficits===190&&totals.newOrWorseCover===0,'wrong national exact source component coverage');
 return {format:'canonical-native-rail-yard-publisher-source-component-national-v1',sourceOnly:true,signedMap:false,mayActivate:false,authorizesWrite:false,actualMapApproval:null,actualRailAuthority:null,fullPublisherRouteLedger:null,fullSweptClearanceVerified:null,actualOfficialTravel:null,pins,totals,allPending,states};
}
