import{readFileSync}from'node:fs';import{createHash}from'node:crypto';import{isDeepStrictEqual as same}from'node:util';
import{readArtifact,hash}from'./artifact.mjs';
import{nationalIndex}from'./build.mjs';
import{hydrography}from'./settlement-audit.mjs';
import{openDistrict}from'../../../site/city2d-rebuild-district.js';
import{streetGround}from'../../../site/city2d-rebuild-ground.js';
import{cityEntrance}from'../../../site/city2d-rebuild-metro-city.js';
import{clip}from'../../../site/city2d-rebuild-physics.js';
const sha=b=>createHash('sha256').update(b).digest('hex'),ck=(a,b)=>{if(!a)throw Error(b)},raw=p=>readFileSync(p);


// Only expose helpers from the byte-pinned existing source modules. All edits are
// in-memory source introspection, not game launches, map mutation or map builds.
const requireReplace=(s,a,b)=>{ck(s.includes(a),'pinned static helper changed');return s.replace(a,b)};
async function pinnedSource(name,blob,edit){
 const url=new URL('./'+name,import.meta.url),buf=raw(url);
 ck(createHash('sha1').update('blob '+buf.length+'\0').update(buf).digest('hex')===blob,'exact original helper blob '+name);
 let s=edit(buf.toString('utf8'));
 s=s.replace(/from '((?:\.\.\/|\.\/)[^']+)'/g,(_,p)=>"from '"+new URL(p,url).href+"'").replace(/new URL\('((?:\.\.\/|\.\/)[^']+)',import\.meta\.url\)/g,(_,p)=>"new URL('"+new URL(p,url).href+"')");
 return import('data:text/javascript;base64,'+Buffer.from(s).toString('base64'));
}
async function exactSourceModules(){
 return Promise.all([
  pinnedSource('old-ring-shopping-route-proposals.mjs','0607d7ce4dfa2866894a742b1270f10466def2fb',s=>requireReplace(requireReplace(s,'function fullRetainedGeometry(g,e,old){','function fullRetainedGeometry(g,e,old,requireConnector=true){'),'now=edgeProof(g,e,true)','now=edgeProof(g,e,requireConnector)')+'\nexport {oldRoadProposal,edgeProof,blockPairs,classifyCorridors,fullRetainedGeometry};'),
  pinnedSource('underground-civil-source-review.mjs','cbb4e4622fe3f633eb556c1be30d74e8ce4169c5',s=>s+'\nexport {undergroundDistrict};'),
  pinnedSource('existing-passage-route-alternatives.mjs','f8f1cc822ca025d3e5498fd2a6ea9d8f9545875c',s=>{
   s=requireReplace(requireReplace(s,'function alternatives(old,next,impact,boundary,water){','function alternatives(old,next,impact,boundary,water,priorScope=null){'),'function metroRows(old,next,impact,boundary,water){','function metroRows(old,next,impact,boundary,water,priorScope=null){');
   const match='scope=extents(old,next,impact),refs=impact.routeImpact.beforeRefs;\n const marked';
   ck(s.split(match).length===3,'exact prior source scope merge');
   return s.replaceAll(match,'scope=extents(old,next,impact),refs=impact.routeImpact.beforeRefs;\n if(priorScope){for(const id of priorScope.ids)scope.ids.add(id);scope.rows.push(...priorScope.rows);}\n const marked')+'\nexport {metroRows,alternatives,extents};';
  }),
  pinnedSource('joint-reblock-route-receipts.mjs','862015086da4cdd6523534eb30ebacbbed7e6fae',s=>s)
 ]);
}
export async function reviewExactFinalEightRoutes(input){
 const [ring,ug,pass,route]=await exactSourceModules();
 const pkgBytes=raw(input.packageManifest),pkg=JSON.parse(pkgBytes);ck(sha(pkgBytes)==='6bbb43c5de0e4feec32b2a92df8f203dd2900e4694e73d3b654a1007c2a31193','host package manifest hash');
 const root=input.parentRoot,parent=readArtifact(root,pkg.parentPin),manifest=raw(root+'/manifest.json');
 const v3root=input.priorV3Root,sroot=input.supplementRoot;
 const v3b=raw(v3root+'/draft-inventory.json'),sb=raw(sroot+'/draft-inventory.json');ck(sha(v3b)==='f5f2c8a1e5db01661b1a7594c65fc58544123ac57373d9fe1217d5cd92f0c14c'&&sha(sb)==='834864ccffb141da3cb89f34d35af7344c136ee78ebfda15b6d802124377e94e','prior inventory digest');
 const v3=JSON.parse(v3b),sup=JSON.parse(sb),base=nationalIndex().base,water=hydrography(),m=parent.manifest;
 ck(base.sourceRevision===m.sourceRevision&&base.manifestDigest===m.sourceManifestDigest&&base.shards.every(x=>m.districts.find(a=>a.id===x.districtId)?.adminDigest===x.digest),'actual administration differs');
 ck(hash(JSON.parse(raw(new URL('../../../design/world/hydrology.json',import.meta.url))))===m.waterDigest,'actual water differs');
 const proofBytes=raw(input.hostProof);ck(sha(proofBytes)==='552a91e951b0e88d1a34cddc37c2a67ec04838d706183f529591e2bf67dc14c1','host proof mismatch');
 const proof=JSON.parse(proofBytes),gateRefs=proof.gates.flatMap(g=>g.gates.map(z=>({host:g.host,home:g.home,...z})));
 const targets=[...pkg.districts.map(x=>({d:x.district,entry:x})),{d:'YD-XL-03-D02',entry:null}];
 const rows=[];
 for(const {d,entry} of targets){
  const p=sup.rows.find(x=>x.district===d),vr=v3.rows.find(x=>x.district===d),wasSup=p.source!=='exact inherited V3',priorRow=wasSup?p:vr,priorRoot=wasSup?sroot:v3root,priorReviewDir=wasSup?'new-reviews':'reviews';
  const oldBytes=raw(root+'/districts/'+d+'.json'),old=JSON.parse(oldBytes),priorBytes=raw(priorRoot+'/changed-districts/'+d+'.json'),prior=JSON.parse(priorBytes),priorReviewBytes=raw(priorRoot+'/'+priorReviewDir+'/'+d+'.json'),priorImpact=JSON.parse(priorReviewBytes).review;
  ck(sha(oldBytes)===m.districts.find(x=>x.id===d).digest&&sha(priorBytes)===priorRow.unsignedCandidateDigest&&sha(priorReviewBytes)===priorRow.reviewDigest,'old/prior actual pins '+d);
  const cfg=input.districts[d];ck(cfg,'missing exact final district '+d);
  const finalBytes=raw(cfg.candidate),reviewBytes=raw(cfg.review),expected=d==='YD-FY-01-D01'?'11a7ecc07be8654770b4f14306d182adda18669f37cfaefe7fb29dd7d46daca3':d==='YD-XL-03-D02'?'6af0281e00d0baab109870231a036504f71e6206622f4cd8315dad8a202fc421':entry.candidateSHA;
  const expectedReview=d==='YD-FY-01-D01'?'ef035fa891141d6bdac451a4509982a165334671e56a3fc9fc78f0e4760ff6ba':d==='YD-XL-03-D02'?'3df1e3b7de4873cca0c0c655d12fb4c44c6546f664b0f600e1bc77522c59ccfe':entry.reviewSHA;
  ck(sha(reviewBytes)===expectedReview,'exact final review digest '+d);
  ck(sha(finalBytes)===expected,'final candidate raw digest '+d);
  const next=JSON.parse(finalBytes),w=JSON.parse(reviewBytes),impact=w.review??w;
  ck(impact.previousDigest===sha(oldBytes)&&impact.candidateDigest===expected&&impact.sourceOnly&&impact.authorizesWrite===false&&impact.mayActivate===false,'owner final impact '+d);
  for(const key of ['metro','footways','shopping','passages'])ck(same(old[key],next[key]),'signed route changed '+d+' '+key);
  const boundary=base.shards.find(x=>x.districtId===d).payload.boundary,refs=[...new Map([...priorImpact.routeImpact.beforeRefs,...impact.routeImpact.beforeRefs].map(x=>[JSON.stringify(x),x])).values()],jointImpact={...impact,routeImpact:{...impact.routeImpact,beforeRefs:refs}};
  const opts={parentManifestBytes:manifest,previousBytes:oldBytes,candidateBytes:finalBytes,impact,boundary,water};
  const rr=impact.changed.every(x=>Array.isArray(x.afterBlockDigests))?route.reviewSupplementDistrict(opts):route.reviewReblockRouteDistrict(opts);
  const oldRoute=ring.oldRoadProposal(old,prior,priorImpact,false),newRoute=ring.oldRoadProposal(old,next,impact,false),ov=openDistrict(old),nv=openDistrict(next),og=streetGround(ov),ng=streetGround(nv);
  const allBlocked=new Map([...newRoute.blocked,...oldRoute.blocked].map(q=>[q.id,q])),newLots=ring.blockPairs(old,next,impact).flatMap(({a,bs})=>bs.flatMap(b=>b.lots.map(l=>({id:l.id,oldRect:a.lots.find(x=>x.id===l.id)?.rect,newRect:l.rect,oldBlock:a.envelope,newBlock:b.envelope}))));
  const stillOld=new Set(oldRoute.blocked.map(x=>x.id)),nProposal=new Set(newRoute.retainedProposals.map(x=>x.oldId)),nBlocked=new Set(newRoute.blocked.map(x=>x.id)),roadRows=[];
  for(const q of allBlocked.values()){
   const geo=ring.edgeProof(og,q.e),actual=geo&&ring.fullRetainedGeometry(ng,q.e,geo,false),legs=geo?[...geo.lanes.map(l=>({pts:l.points,radius:24,kind:'lane'})),...geo.walks.map(pts=>({pts,radius:8,kind:'sidewalk'}))]:[],solids=[];
   for(const z of newLots){if(!z.oldRect||same(z.oldRect,z.newRect))continue;const hit=legs.filter(({pts,radius})=>clip(z.newRect,...pts,radius)&&!clip(z.oldRect,...pts,radius));if(hit.length)solids.push({...z,kinds:[...new Set(hit.map(x=>x.kind))]});}
   roadRows.push({id:q.id,edge:q.e,wasBlocked:stillOld.has(q.id),currentlyBlocked:nBlocked.has(q.id),proposalOnly:nProposal.has(q.id),actualSourceRestored:!!actual,newSolidContacts:solids,oldGeometryVerified:!!geo});
  }
  const underground=ug.undergroundDistrict(old,next,jointImpact,boundary,water),beforeMetro=pass.metroRows(old,prior,priorImpact,boundary,water),afterMetro=pass.metroRows(old,next,jointImpact,boundary,water,pass.extents(old,prior,priorImpact)),k=q=>q.home+'\0'+q.slot,oldFailed=new Map(beforeMetro.failed.map(x=>[k(x),x])),newFailed=new Map(afterMetro.failed.map(x=>[k(x),x]));
  const beforeWalk=pass.alternatives(old,prior,priorImpact,boundary,water),afterWalk=pass.alternatives(old,next,jointImpact,boundary,water,pass.extents(old,prior,priorImpact));
  const gates=[];
  for(const z of gateRefs){const l=old.metro.lines.find(x=>x.id===z.line);if(!l)continue;const g=l.stations.flatMap(s=>[s,...s.exits??[]]).find(q=>q.id===z.gate);ck(g&&hash(g)===z.originalSignedGateSHA,'wrong original gate '+z.gate);gates.push({line:z.line,id:z.gate,old:!!cityEntrance(ov,z.line,z.gate),before:!!cityEntrance(openDistrict(prior),z.line,z.gate),after:!!cityEntrance(nv,z.line,z.gate)});}
  const summary={d,wasSup,priorSha:sha(priorBytes),finalSha:expected,reviewSha:sha(reviewBytes),routeReceiptHash:hash(rr),routeCounts:rr.counts,oldRoad:{missing:oldRoute.originalMissingRings,proposed:oldRoute.retainedProposals.length,blocked:oldRoute.blocked.length},finalRoad:{missing:newRoute.originalMissingRings,proposed:newRoute.retainedProposals.length,blocked:newRoute.blocked.length,oldBlockedRestored:roadRows.filter(q=>q.wasBlocked&&q.actualSourceRestored).length,newSolidBlocked:roadRows.filter(q=>q.newSolidContacts.length&&!q.actualSourceRestored).length,priorBlockedStillUnproved:roadRows.filter(q=>q.wasBlocked&&!q.actualSourceRestored).length,allRowsDigest:hash(roadRows)},roadBlockers:roadRows.filter(x=>!x.actualSourceRestored),underground:{counts:underground.counts,digest:hash(underground),newlyCoverBlocked:underground.lineRows.filter(q=>q.newlyCoverBlocked).map(q=>({id:q.id,depth:q.depthM,required:q.candidateRequiredCoverM})),newlyGateBlocked:underground.lineRows.filter(q=>q.newlyGateBlocked).map(q=>q.id)},gates,shopping:{before:beforeMetro.counts,after:afterMetro.counts,restored:[...oldFailed].filter(([k])=>!newFailed.has(k)).length,newFails:[...newFailed].filter(([k])=>!oldFailed.has(k)).length,afterFailDigest:hash(afterMetro.failed)},pureWalk:{beforeTransfer:beforeWalk.transferRows.length,afterTransfer:afterWalk.transferRows.length,beforeShopping:beforeWalk.shoppingRows.length,afterShopping:afterWalk.shoppingRows.length,afterVerifiedTransfers:afterWalk.transferRows.filter(x=>x.pureFootway).length,afterVerifiedShopping:afterWalk.shoppingRows.filter(x=>x.pureFootway).length,afterDigest:hash(afterWalk)},sourceOnly:true,actualTravel:null,mayActivate:false};
  rows.push(summary);
 }
 return {all:true,digest:hash(rows),rows};
}

if(import.meta.main){const config=JSON.parse(raw(process.argv[2]));console.log(JSON.stringify(await reviewExactFinalEightRoutes(config)));}
