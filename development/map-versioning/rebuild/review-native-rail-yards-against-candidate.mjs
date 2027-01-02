// Exact old signed rail-yard source vs unsigned new geometry (read-only).
// No geometry planning, rail rerouting, game runtime, rights or live service.
import{readFileSync}from'node:fs';
import{createHash}from'node:crypto';
import{execFileSync}from'node:child_process';
import{join}from'node:path';
import{pathToFileURL}from'node:url';
const ck=(a,b)=>{if(!a)throw Error(b)},raw=x=>Buffer.from(JSON.stringify(x)+'\n'),sha=x=>createHash('sha256').update(x).digest('hex'),blob=x=>createHash('sha1').update('blob '+x.length+'\0').update(x).digest('hex'),j=x=>JSON.parse(readFileSync(x));
const commit='0aa2aa5ea4ee1c5f0192d77ca75ccc0f35b245c4',inventorySHA='94fe40a91ad693e5f3e2c3f1eb464f0468817021b0d811097e7b25b7ad6542d4',pins={
'development/map-versioning/rebuild/rail-yard-audit.mjs':'24404c161ab32d115c02bb9b4beb11953f54cf36',
'development/map-versioning/rebuild/rail-yard-site.mjs':'314da5c0418ea1ef04780ca573be2c4bcc1ea9e6',
'development/map-versioning/rebuild/build.mjs':'0480ed35c9678bc179f5ddadc16addb5ea9ec273',
'development/map-versioning/rebuild/settlement-audit.mjs':'abd2f8d8a22e461a4681b291e3c77cc1c5bb0f9a',
'development/map-versioning/rebuild/artifact.mjs':'859e3018c19dd8f6ac2092ab25de10d55d1941bd',
'site/city2d-rebuild-yard.js':'4ef5d3880447a2cb837070c40cbb08c045e1ba68',
'site/city2d-rebuild-metro.js':'94a991daa6317e345f4952cf187bb4eff9b393fd',
'site/city2d-rebuild-ground.js':'c3feff850c478d2be00bebea5b48d2057f31f2ee'};
export async function reviewNativeRailYardsAgainstCandidate(options={}){
 const keys=['sourceRoot','parentRoot','inventoryPath','priorRawIndexPath','newRawIndexPath'];
 ck(options&&Object.getPrototypeOf(options)===Object.prototype&&Object.keys(options).length===keys.length&&keys.every(k=>typeof options[k]==='string'&&options[k].length),'only exact source byte paths accepted');
 const {sourceRoot,parentRoot,inventoryPath,priorRawIndexPath,newRawIndexPath}=options;
 ck(execFileSync('git',['-C',sourceRoot,'rev-parse','HEAD'],{encoding:'utf8'}).trim()===commit,'original native Git source changed');
 try{execFileSync('git',['-C',sourceRoot,'diff','--no-ext-diff','--quiet','HEAD','--'],{stdio:'ignore'});}catch{throw Error('original tracked native bytes changed');}
 for(const[p,h]of Object.entries(pins))ck(blob(readFileSync(join(sourceRoot,p)))===h,'original native source blob mismatch '+p);
 const get=p=>import(pathToFileURL(join(sourceRoot,p)).href),{hydrography}=await get('development/map-versioning/rebuild/settlement-audit.mjs'),{nationalIndex}=await get('development/map-versioning/rebuild/build.mjs'),{verifyYardGeometry}=await get('development/map-versioning/rebuild/rail-yard-audit.mjs'),{readArtifact}=await get('development/map-versioning/rebuild/artifact.mjs'),{national,metre}=await get('site/city2d-grid.js');ck(national&&metre===24,'national source required');
 const ib=readFileSync(inventoryPath);ck(sha(ib)===inventorySHA,'candidate inventory changed');const inv=JSON.parse(ib),a=readArtifact(parentRoot,inv.parentPin),base=nationalIndex().base,bound=new Map(base.shards.map(r=>[r.districtId,r])),idx={...j(priorRawIndexPath),...j(newRawIndexPath)},water=hydrography(),rows=[],skipped=[];
 ck(inv.rows.length===296&&a.manifest.districts.length===296&&base.shards.length===296&&inv.parentPin.manifestDigest==='306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27','original nationwide source pin differs');
 for(let r of inv.rows){let id=r.district;if(r.originalDigest===r.unsignedCandidateDigest){const b=readFileSync(join(parentRoot,'districts',id+'.json'));ck(sha(b)===r.originalDigest,'unchanged source byte drift');skipped.push(id);continue;}
  const path=join(parentRoot,'districts',id+'.json'),ob=readFileSync(path),o=JSON.parse(ob),bytes=readFileSync(idx[r.unsignedCandidateDigest]||path),c=JSON.parse(bytes),ref=a.manifest.districts.find(x=>x.id===id),g=bound.get(id);
  ck(sha(ob)===r.originalDigest&&sha(bytes)===r.unsignedCandidateDigest&&g.digest===ref.adminDigest&&JSON.stringify(o.metro)===JSON.stringify(c.metro)&&JSON.stringify(o.passages)===JSON.stringify(c.passages)&&JSON.stringify(o.footways)===JSON.stringify(c.footways),'exact original rail/site scope changed '+id);
  const q={district:id,originalDigest:r.originalDigest,candidateDigest:r.unsignedCandidateDigest,metroSHA:sha(raw(o.metro)),originalYards:o.metro.yards.length,originalLines:o.metro.lines.length,old:null,candidate:null};
  // Intrinsic swept bodies are unchanged because every metro/yard record
  // is exactly preserved; run the original native footprint, foundation,
  // access, roster, berths, track and layout audit on both real geometries.
  // This does not claim live operations, formal owner or full swept replay.
  for(let [tag,s]of [['old',o],['candidate',c]])try{q[tag]=verifyYardGeometry(s,{boundary:g.payload.boundary,water},{sweep:false});}catch(e){q[tag]=String(e)}
  q.exactEqual=JSON.stringify(q.old)===JSON.stringify(q.candidate);rows.push(q);
 }
 const failures=rows.filter(q=>!q.exactEqual||typeof q.old==='string'||typeof q.candidate==='string'),counts={districts:rows.length,unchanged:skipped.length,yards:rows.reduce((n,q)=>n+q.originalYards,0),lines:rows.reduce((n,q)=>n+q.originalLines,0),exactPassDistricts:rows.filter(q=>q.exactEqual&&typeof q.old==='object').length,exactPassYards:rows.filter(q=>q.exactEqual&&typeof q.old==='object').reduce((n,q)=>n+q.originalYards,0),originalFailed:rows.filter(q=>typeof q.old==='string').length,newCandidateFailed:rows.filter(q=>typeof q.old!=='string'&&typeof q.candidate==='string').length};
 const totals={};let min=Infinity;for(const q of rows)if(typeof q.candidate==='object')for(const[k,v]of Object.entries(q.candidate))if(typeof v==='number'){if(k==='minRadiusM')min=Math.min(min,v);else totals[k]=(totals[k]??0)+v;}totals.minRadiusM=Number.isFinite(min)?min:null;
 return {format:'xl-original-rail-yard-native-candidate-review-v1',sourceOnly:true,mayActivate:false,signedMap:null,actualRailAuthority:null,actualLiveService:null,inventorySHA,originalSourceCommit:commit,originalManifestSHA:inv.parentPin.manifestDigest,sweep:false,unchangedExactRailGeometry:true,counts,skipped,rowsSHA:sha(raw(rows)),failures,totals,rows};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const [sourceRoot,parentRoot,inventoryPath,priorRawIndexPath,newRawIndexPath]=process.argv.slice(2);console.log(JSON.stringify(await reviewNativeRailYardsAgainstCandidate({sourceRoot,parentRoot,inventoryPath,priorRawIndexPath,newRawIndexPath})));}
