// Static source-only original passage locator binding. This is not a
// generalized passage/travel grant, a new route, owner authority or runtime.
const e=new TextEncoder(),d=new TextDecoder('utf-8',{fatal:true}),raw=x=>e.encode(JSON.stringify(x)+'\n'),parse=b=>JSON.parse(d.decode(b)),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const ck=(x,m)=>{if(!x)throw Error(m)},sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join(''),hash=x=>sha(raw(x));
const exact=async(b,h,m)=>{ck(b instanceof Uint8Array&&await sha(b)===h,'wrong exact '+m);return parse(b)};
const un=async b=>new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const pins={history:'05566f266120f6c93f322c97c66e00a12f6dcf187644c30bca2f5703c60c60ee',current:'88b48197f10dcb80e94b154e65e5c11b649f4b488de463358c8a701266b147ec',masked:'0ebf455d39b4247c02d462c74f6e17a5dcf05177053dcfe051527bfd8802bd92',routeComponent:'95e24ccdfc227686b5f0eb40190c1a0c6d53215010420bbd926d784408d92ef4'};
const statePins=[{"state":"YD-BC","rawSHA":"c9cb69d22365dcc26b65c802c3cee297abd5de49f660ebfaa0075704aee1f6c6","gzipSHA":"137fccef91fe199998df7a7ece02dd41afdddcb74fc888c89b065e7eee248bf8","rawBytes":87342},{"state":"YD-CG","rawSHA":"acedd07fa2cf9270a62b04f9ee0bdcdb0fcacab555cdcf72ade89428d93a30e7","gzipSHA":"baff4e0b8c3fafd9368f408070f4c170afbb430aea1ee927a7ca980b85881bde","rawBytes":156541},{"state":"YD-FY","rawSHA":"d6c1fa9d4822160b52f45c91f4829bf568fdae288caa79132f89dfe1be74902f","gzipSHA":"6c148fe90c9e36727b8e2b0cbdb3b6213e09e0f6502fa1e076be33272170ff4f","rawBytes":128924},{"state":"YD-HT","rawSHA":"b55d1ce570e1b15d1e730f72557091b2924a18aa45e41a35d5e78e586b3cfd43","gzipSHA":"c5e2c981522817ef2ab38f6f74ceebaf312ef411e514cf4dbb4113a8d7b015aa","rawBytes":155905},{"state":"YD-JC","rawSHA":"b6b06cbbe9fa76c6830472409c7bbd35772aa8c1dba590aabd7c572694f993f7","gzipSHA":"3dcfaffb29d446987c1c199d2784e0434a9d788a35cc117ed6441256ce083177","rawBytes":147370},{"state":"YD-JH","rawSHA":"3a08503ffafb2985874510f7f45a4c4a3d9900c35130d56cc1f835fbadaf61c4","gzipSHA":"0b6fdd94472b69f884ae67f27b3a6c94b257bf9a22a5d3ea2b2fbb43b8818c3d","rawBytes":134640},{"state":"YD-QL","rawSHA":"5d17a4fab6d12737a2d7f4518ba06278e727c2e5c1237ea99154b02261725775","gzipSHA":"c1422f45b7cf216e0120071b22c565de901f76b628d9e6ab048e8a5c2cc316fc","rawBytes":124875},{"state":"YD-SY","rawSHA":"1fa56947621a4b5e2f9f0d3f811f4743a3f47d960a3b4fd5fb0d42c77392dc69","gzipSHA":"fc9a7195c36e67438aeb53b18ef7de9a0c5b199ab4330ffe9be033681339b558","rawBytes":108193},{"state":"YD-XL","rawSHA":"50753b3fb660458fe03f38e66de205c5b1e33e997588c6696512cac5ca7e5f63","gzipSHA":"b236c3a6a4b53e734cd2a47ee9b8933426cb76b7a4d102a48a3350b4cc9848b6","rawBytes":177265},{"state":"YD-XL2","rawSHA":"b7249fd17f20bf1969869f2c17297acdd6a726e8170e6c9645dce5f7c0b39088","gzipSHA":"93a0361f8e003406ea8f95ee0428b1a168fbb43cdb504363057f4a25046c461e","rawBytes":107384},{"state":"YD-YJ","rawSHA":"c3c9b37ef9ff04edf2d5a286c2451e80ca5bb8d79c4508878b995187c1c4f821","gzipSHA":"d09334f94276ab8a6c65d75d49f72f3dd8c4eb12fae37745d2960387ed4b9cef","rawBytes":122252},{"state":"YD-YL","rawSHA":"fed199774c0f056dbdd407406b7ae3b710cfd01dd35f5d95c6b7d7b03f24bcd7","gzipSHA":"42ecc5ac0e1914e54d3452ef42a2a8d97c6f54d7f1c11a85c10eb264cb99d8e1","rawBytes":124081}],inventory='94fe40a91ad693e5f3e2c3f1eb464f0468817021b0d811097e7b25b7ad6542d4',compact='a53eab9caac3b94c5e83107f31fd537658ab8c16722c1bac17d804a9eab1e188';
const key=r=>[r.district,r.kind,r.slot].join('\0'),by=(rows,f)=>{const m=new Map(rows.map(x=>[f(x),x]));ck(m.size===rows.length,'duplicate original identity');return m;};
const routeOK=x=>x&&Number.isFinite(x.forwardM)&&Number.isFinite(x.returnM)&&x.forwardM>0&&x.returnM>0&&x.forwardM<=800&&x.returnM<=800&&hex(x.forwardDigest)&&hex(x.returnDigest)&&Array.isArray(x.uses)&&x.uses.length&&new Set(x.uses).size===x.uses.length;
async function prepare({readState,historyBytes,currentBytes,maskedBytes}){
 ck(typeof readState==='function','exact route component evidence bytes required');
 const h=await exact(historyBytes,pins.history,'historic original pair proof'),c=await exact(currentBytes,pins.current,'current original pair proof'),m=await exact(maskedBytes,pins.masked,'compact original pair proof');
 ck(h.parentManifest==='306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'&&h.mayActivate===false&&h.actualTravel===null&&c.sourceOnly===true&&c.mayActivate===false&&c.actualPassageAuthority===null&&c.actualTravel===null&&c.historyProofSHA===pins.history&&c.currentInventorySHA===inventory&&c.priorInventorySHA===h.v3Inventory&&c.counts.rows===64&&c.counts.inherited===63&&c.counts.recomputed===1&&c.counts.failed===0&&await hash(c.rows)===c.rowsSHA,'current original route proof not exact');
 ck(m.sourceOnly===true&&m.mayActivate===false&&m.actualPassageAuthority===null&&m.actualTravel===null&&m.compactIndexSHA===compact&&m.counts.allOriginal64===64&&m.counts.untouchedByMask===60&&m.counts.actualMaskTouched===4&&m.counts.passed===4&&m.counts.blocked===0&&await hash(m.rows)===m.rowsSHA,'compact original pair proof not exact');
 const rows=[],states=[];
 for(const p of statePins){const z=await readState(p.state);ck(z instanceof Uint8Array&&await sha(z)===p.gzipSHA,'wrong exact canonical route component gzip '+p.state);const b=await un(z),q=await exact(b,p.rawSHA,'canonical route component '+p.state);ck(b.length===p.rawBytes&&q.state===p.state&&q.sourceOnly===true&&q.signedMap===false&&q.mayActivate===false&&q.authorizesWrite===false&&q.actualRailAuthority===null&&q.fullPublisherRouteLedger===null,'route component authority drift');rows.push(...q.rows);states.push(q);}
 const scope=by(rows,r=>r.district),hist=by([...h.v3.rec.transfers.map(q=>({kind:'transfer',...q})),...h.v3.rec.shopping.map(q=>({kind:'shopping',...q}))],key),base=by(c.rows,key),masked=by(m.rows,key);
 ck(scope.size===296&&hist.size===64&&base.size===64&&masked.size===4&&!h.supplement.rec.transfers.length&&!h.supplement.rec.shopping.length,'actual route source scope differs');
 for(const [k,q] of base){
  const prior=hist.get(k),s=scope.get(q.district),t=masked.get(k);ck(prior&&s&&q.priorReceiptDigest===prior.digest&&q.originalRecordDigest===prior.originalRecordDigest&&q.currentCandidateDigest===s.baseSHA&&same(q.originalPassageIDs,prior.pureFootway.uses)&&routeOK(prior.pureFootway),'historical original pair link differs');
  ck(q.kind==='transfer'?q.originalA===prior.original.from&&q.originalB===prior.original.to:q.originalA===prior.originalPair[0]&&q.originalB===prior.originalPair[1],'original pair endpoints changed');
  if(q.recomputed)ck(q.valid===true&&q.coordinatesSame===true&&q.exactOriginalPassageIDs===true&&q.actualTravel===null&&same(q.currentPassageIDs,q.originalPassageIDs)&&routeOK({...q,uses:q.currentPassageIDs}),'actual recomputed original pair differs');
  else ck(q.priorCandidateDigest===q.currentCandidateDigest&&q.recomputed===false,'inherited pair bytes changed');
  if(s.draftMaskSHA)ck(t&&t.baseSHA===s.baseSHA&&t.actualCompactSHA===s.compactSHA&&t.compactMaskSHA===s.draftMaskSHA&&t.from.id===q.originalA&&t.to.id===q.originalB&&t.actualTravel===null&&t.exactOriginalPassageRetained===true&&t.withMask.valid===true&&routeOK(t.withMask)&&same(t.base,t.nativeBefore)&&same(t.base,t.withMask)&&same(t.originalPassageIDs,q.originalPassageIDs)&&same(t.withMask.uses,q.originalPassageIDs),'masked original pair receipt mismatch');
  else ck(!t&&s.baseSHA===s.compactSHA,'unmasked original pair source differs');
 }
 return {scope,hist,base,masked};
}
async function inspectDistrict(s,district,originalBytes){
 const b=s.scope.get(district);ck(b,'unknown actual original district');
 const wanted=b.otherRouteRefsPending.filter(r=>r[0]==='passages'&&r[1]==='records');ck(wanted.length,'no original passage locator in district');
 const orig=await exact(originalBytes,b.originalSHA,'signed original district '+district);ck(orig.district===district&&Array.isArray(orig.passages),'original passage catalogue absent');
 const rows=[];
 for(const r of wanted){
  const record=orig.passages[r[2]];ck(record&&await hash(record)===r[3]&&typeof record.id==='string'&&record.ends?.length===2&&Number.isFinite(record.distanceM)&&Number.isFinite(record.depthM),'original passage locator/hash changed');
  const matches=[];
  for(const [k,q] of s.base){if(q.district!==district||!q.originalPassageIDs.includes(record.id))continue;
    const originalPair=q.kind==='transfer'?orig.footways?.transfers?.[q.slot]:orig.shopping?.walks?.[q.slot];
    ck(originalPair&&await hash(originalPair)===q.originalRecordDigest,'signed original pair source record mismatch');
    const prior=s.hist.get(k),masked=s.masked.get(k),route=masked?masked.withMask:q.recomputed?{uses:q.currentPassageIDs,forwardM:q.forwardM,returnM:q.returnM,forwardDigest:q.forwardDigest,returnDigest:q.returnDigest}:prior.pureFootway;
    ck(routeOK(route)&&route.uses.includes(record.id),'actual route does not use this original passage');
    matches.push({kind:q.kind,slot:q.slot,originalPairRecordSHA:q.originalRecordDigest,originalA:q.originalA,originalB:q.originalB,historicalReceiptSHA:prior.digest,currentPairProofRowSHA:await hash(q),maskedPairProofRowSHA:masked?await hash(masked):null,forwardM:route.forwardM,returnM:route.returnM,forwardDigest:route.forwardDigest,returnDigest:route.returnDigest});
  }
  const status=matches.length?(b.draftMaskSHA?'exact-compact-original-pair-uses-this-passage':'exact-unmasked-original-pair-uses-this-passage'):'pending-original-passage-owner-route-proof';
  rows.push({district,originalSHA:b.originalSHA,baseSHA:b.baseSHA,compactSHA:b.compactSHA,draftMaskSHA:b.draftMaskSHA,ordinal:r[2],originalRecordSHA:r[3],passageId:record.id,ends:record.ends.map(x=>({id:x.id,plotId:x.plotId,point:x.point,shaft:x.shaft})),originalPathSHA:await hash(record.path),distanceM:record.distanceM,depthM:record.depthM,status,originalPairUses:matches,actualPassageAuthority:null,actualOfficialTravel:null,fullGeneralPassageClearance:null});
 }
 return rows;
}
// This API cannot accept an arbitrary passage candidate or a claimed owner
// approval. The input is the exact immutable original district raw data,
// source route proof state shards and reviewed original pair evidence.
export async function inspectCanonicalPassageDistrict({sources,district,originalBytes}){
 return inspectDistrict(await prepare(sources),district,originalBytes);
}
export async function inspectCanonicalNationalPassageSource({sources,readOriginalDistrict}){
 const s=await prepare(sources);ck(typeof readOriginalDistrict==='function','actual signed original district source bytes required');
 const rows=[];for(const b of s.scope.values())if(b.otherRouteRefsPending.some(r=>r[0]==='passages'&&r[1]==='records'))rows.push(...await inspectDistrict(s,b.district,await readOriginalDistrict(b.district)));
 return finishNational(rows);
}
function finishNational(rows){
 const counts={districts:new Set(rows.map(r=>r.district)).size,locators:rows.length,exactUnmasked:rows.filter(r=>r.status==='exact-unmasked-original-pair-uses-this-passage').length,exactMasked:rows.filter(r=>r.status==='exact-compact-original-pair-uses-this-passage').length,remainingPending:rows.filter(r=>r.status==='pending-original-passage-owner-route-proof').length,actualOriginalPairUses:rows.reduce((n,r)=>n+r.originalPairUses.length,0),distinctOriginalPairs:new Set(rows.flatMap(r=>r.originalPairUses.map(q=>[r.district,q.kind,q.slot].join('\0')))).size};
 ck(counts.districts===15&&counts.locators===18&&counts.exactUnmasked===7&&counts.exactMasked===4&&counts.remainingPending===7&&counts.actualOriginalPairUses===64&&counts.distinctOriginalPairs===64&&new Set(rows.map(r=>r.passageId)).size===18,'original 18 passage source scope differs');
 return {format:'canonical-original-passage-locator-pair-source-v1',sourceOnly:true,signedMap:false,mayActivate:false,authorizesWrite:false,actualPassageAuthority:null,actualOfficialTravel:null,fullGeneralPassageClearance:null,fullPublisherRouteLedger:null,pins,counts,rows};
}
