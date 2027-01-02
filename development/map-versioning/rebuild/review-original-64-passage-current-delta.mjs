// Targeted read-only original same-door pedestrian passage proof inheritance.
import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';import {execFileSync} from 'node:child_process';import {join} from 'node:path';import {pathToFileURL} from 'node:url';import {isDeepStrictEqual as same} from 'node:util';
const ck=(a,b)=>{if(!a)throw Error(b)},sha=b=>createHash('sha256').update(b).digest('hex'),raw=o=>Buffer.from(JSON.stringify(o)+'\n'),hash=o=>sha(raw(o)),j=p=>JSON.parse(readFileSync(p)),exact=(b,h)=>{ck(sha(b)===h,'exact original source differs '+h);return JSON.parse(b)};
const originalGit='0aa2aa5ea4ee1c5f0192d77ca75ccc0f35b245c4',priorInventorySHA='f5f2c8a1e5db01661b1a7594c65fc58544123ac57373d9fe1217d5cd92f0c14c',currentInventorySHA='94fe40a91ad693e5f3e2c3f1eb464f0468817021b0d811097e7b25b7ad6542d4',historyProofSHA='05566f266120f6c93f322c97c66e00a12f6dcf187644c30bca2f5703c60c60ee';
export async function reviewCurrentOriginalPassagePairs(options={}){
 const keys=['sourceRoot','parentRoot','priorInventoryPath','currentInventoryPath','priorRawIndexPath','newRawIndexPath','historyProofBytes'];
 ck(options&&Object.getPrototypeOf(options)===Object.prototype&&Object.keys(options).length===keys.length&&keys.every(k=>typeof options[k]==='string'&&options[k].length),'only exact source byte paths/readback accepted');
 const {sourceRoot,parentRoot,priorInventoryPath,currentInventoryPath,priorRawIndexPath,newRawIndexPath,historyProofBytes}=options;
 ck(execFileSync('git',['-C',sourceRoot,'rev-parse','HEAD'],{encoding:'utf8'}).trim()===originalGit,'wrong actual native source');try{execFileSync('git',['-C',sourceRoot,'diff','--no-ext-diff','--quiet','HEAD','--'],{stdio:'ignore'});}catch{throw Error('native tracked source altered');}
 const get=p=>import(pathToFileURL(join(sourceRoot,p)).href),{national,metre,streetRow}=await get('site/city2d-grid.js'),{routeMetres}=await get('site/city2d-map-contract.js'),{openDistrict}=await get('site/city2d-rebuild-district.js'),{streetGround}=await get('site/city2d-rebuild-ground.js'),{compilePassage}=await get('site/city2d-rebuild-passage.js'),{planFootway}=await get('site/city2d-rebuild-itinerary.js'),{passageSites}=await get('development/map-versioning/rebuild/passage-plan.mjs'),{readArtifact}=await get('development/map-versioning/rebuild/artifact.mjs'),{nationalIndex}=await get('development/map-versioning/rebuild/build.mjs'),{hydrography}=await get('development/map-versioning/rebuild/settlement-audit.mjs');
 ck(national&&metre===24,'national source required');
 const prior=exact(readFileSync(priorInventoryPath),priorInventorySHA),current=exact(readFileSync(currentInventoryPath),currentInventorySHA),ev=exact(Buffer.from(historyProofBytes),historyProofSHA),PARENTPIN=current.parentPin,parent=readArtifact(parentRoot,PARENTPIN),base=nationalIndex().base,bounds=new Map(base.shards.map(r=>[r.districtId,r])),idx={...j(priorRawIndexPath),...j(newRawIndexPath)},water=hydrography(),pt=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
 ck(parent.manifest.districts.length===296&&prior.rows.length===296&&current.rows.length===296&&ev.parentManifest===PARENTPIN.manifestDigest,'original source scope'); 
function safeWalk(ground,water,p){
 if(!p?.points?.length||!p.points.every(pt)||!Number.isFinite(p.distanceM)||Math.abs(routeMetres(p.points)-p.distanceM)>1e-6||p.distanceM>800)return false;
 for(let k=1;k<p.points.length;k++){
  const a=p.points[k-1],b=p.points[k];
  if(!ground.clear(a,b)||!ground.clear(b,a))return false;
  if(water(a,b)){
   const i=Math.floor((a[0]+b[0])/1680),j=streetRow((a[1]+b[1])/2);
   if(!ground.bridgeDeck(i,j,a,b))return false; // only actual certified public deck
  }
 }
 return ground.clear(p.points[0]);
}
function nativeDirect(g,water,a,b){
 for(const [x,y] of [[a,b],[b,a]]){const q=g.walk(x.point,y.point,{limit:6000});if(!q||!same(q.points[0],x.point)||!same(q.points.at(-1),y.point)||!safeWalk(g,water,q))return false;}
 return true;
}
function sourcePassages(shard,boundary,water){
 const ctx=passageSites(shard,{boundary}),v=ctx.view,g=ctx.ground,out=[],rejected=[];
 for(const q of shard.passages??[]){
  ck(same(compilePassage(q),q),'original passage metric differs');
  const [a,b]=q.ends,available=ctx.available(a.shaft,b.shaft),waterClear=!water(a.shaft,b.shaft),gates=q.ends.every(e=>{const block=v.at(...e.point),s=block?.stations?.find(s=>s.id===e.id);return s&&same(s,e)&&g.clear(e.point)&&!g.clear(e.shaft);});
  // Original reservation order is retained even when candidate footprint
  // makes a particular source tube unsafe. We do not erase old barriers.
  ctx.reserve(q);
  if(available&&waterClear&&gates)out.push(q);else rejected.push({id:q.id,available,waterClear,gates:!!gates});
 }
 return {rows:out,rejected};
}
function verifiedFoot(p,from,to,ground,verified,water){
 if(!p||p.mode!=='walk'||p.entry!==null||p.rideM!==0||p.distanceM>800||!p.legs.length||!same(p.from,from)||!same(p.to,to)||!same(p.pin,PARENTPIN))return false;
 if(!same(p.legs[0].points[0],from.point)||!same(p.legs.at(-1).points.at(-1),to.point))return false;
 let sum=0;for(const [i,l] of p.legs.entries()){
  if(i&&!same(p.legs[i-1].points.at(-1),l.points[0]))return false;
  if(l.kind==='walk'){if(!safeWalk(ground,water,l))return false;sum+=l.distanceM;continue}
  if(l.kind!=='passage')return false;
  const q=verified.find(x=>x.id===l.lineId);if(!q)return false;
  const side=q.ends.findIndex(x=>x.id===l.stationId);if(side<0||l.exitId!==q.ends[side].id||l.from!==q.ends[side].id||l.to!==q.ends[1-side].id||!same(l.points,side?q.path.toReversed():q.path)||l.liftM!==2*q.depthM||l.distanceM!==q.distanceM||l.durationMs!==q.durationMs)return false;
  sum+=l.distanceM;
 }
 return Math.abs(p.distanceM-sum)<=1e-6;
}

 const all=[...ev.v3.rec.transfers.map(q=>({kind:'transfer',...q})),...ev.v3.rec.shopping.map(q=>({kind:'shopping',...q}))],rows=[];ck(all.length===64&&ev.supplement.rec.transfers.length===0&&ev.supplement.rec.shopping.length===0,'historical exact door roster');
 for(const q of all){const id=q.district,pr=prior.rows.find(x=>x.district===id),r=current.rows.find(x=>x.district===id),ref=parent.manifest.districts.find(x=>x.id===id),bd=bounds.get(id);ck(pr&&r&&ref.digest===r.originalDigest&&pr.originalDigest===r.originalDigest&&bd.digest===ref.adminDigest,'original district identity '+id);
 const o=parent.district(id),n=exact(readFileSync(idx[r.unsignedCandidateDigest]??join(parentRoot,'districts',id+'.json')),r.unsignedCandidateDigest);
 ck(same(o.passages,n.passages)&&same(o.footways,n.footways)&&same(o.shopping,n.shopping),'original route data changed '+id);
 const item=q.kind==='transfer'?n.footways.transfers[q.slot]:n.shopping.walks[q.slot],a=q.kind==='transfer'?q.original.from:q.originalPair[0],b=q.kind==='transfer'?q.original.to:q.originalPair[1];
 ck(hash(item)===q.originalRecordDigest&&same(item,q.kind==='transfer'?q.original:q.originalPair),'original same-door record identity');
 const common={district:id,kind:q.kind,slot:q.slot,originalRecordDigest:q.originalRecordDigest,originalA:a,originalB:b,priorCandidateDigest:pr.unsignedCandidateDigest,currentCandidateDigest:r.unsignedCandidateDigest,priorReceiptDigest:q.digest};
 if(pr.unsignedCandidateDigest===r.unsignedCandidateDigest){rows.push({...common,status:'exact unchanged current bytes inherit original source proof',recomputed:false,originalPassageIDs:q.pureFootway.uses});continue;}
 const v=openDistrict(n),g=streetGround(v),verified=sourcePassages(n,bd.payload.boundary,water),ground={...g,passages:verified.rows},x=v.locate(a),y=v.locate(b);
 ck(x&&y,'same original lot not established');
 const from={id:x.id,point:x.point},to={id:y.id,point:y.point},direct=nativeDirect(g,water,x,y),f=planFootway({pin:PARENTPIN,from,to,ground,walkLimitM:800}),ret=planFootway({pin:PARENTPIN,from:to,to:from,ground,walkLimitM:800}),valid=verifiedFoot(f,from,to,g,verified.rows,water)&&verifiedFoot(ret,to,from,g,verified.rows,water),uses=valid?[...new Set([...f.legs,...ret.legs].filter(l=>l.kind==='passage').map(l=>l.lineId))].sort():[];
 const coordinatesSame=q.kind==='transfer'?same(item.start,x.point)&&same(item.end,y.point):true;
 rows.push({...common,status:valid&&coordinatesSame?'current exact same original door source route revalidated':'current original door proof not established',recomputed:true,coordinatesSame,originalDirect:direct,nativePassagesChecked:verified.rows.length,blockedPassages:verified.rejected,originalPassageIDs:q.pureFootway.uses,currentPassageIDs:uses,exactOriginalPassageIDs:same(uses,q.pureFootway.uses),forwardM:valid?f.distanceM:null,returnM:valid?ret.distanceM:null,forwardDigest:valid?hash(f):null,returnDigest:valid?hash(ret):null,valid,actualTravel:null});
 }
 return {format:'xl-current-original-64-passage-pairs-delta-review-v1',sourceOnly:true,mayActivate:false,actualPassageAuthority:null,actualTravel:null,historyProofSHA,priorInventorySHA,currentInventorySHA,counts:{districts:new Set(rows.map(q=>q.district)).size,rows:rows.length,inherited:rows.filter(q=>!q.recomputed).length,recomputed:rows.filter(q=>q.recomputed).length,failed:rows.filter(q=>q.recomputed&&!q.valid).length},rowsSHA:hash(rows),rows};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const [sourceRoot,parentRoot,priorInventoryPath,currentInventoryPath,priorRawIndexPath,newRawIndexPath,historyProofPath]=process.argv.slice(2);console.log(JSON.stringify(await reviewCurrentOriginalPassagePairs({sourceRoot,parentRoot,priorInventoryPath,currentInventoryPath,priorRawIndexPath,newRawIndexPath,historyProofBytes:readFileSync(historyProofPath).toString()})));}
