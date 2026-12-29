// On-demand public candidate preview: no map activation or whole archive
// download. D's original district verifier and floor SVG are reused.
import {createHash} from 'node:crypto';
import {readCampusCandidateDistrict,renderCampusAlternativeSvg} from './xl-map-02-d-multiparcel-campus.mjs';
import {renderCandidateFloorSVG} from './xl-map-02-d-plan-archive.mjs';
const h=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const pinKeys=['revision','boundaryManifestDigest','campusManifestDigest'],keys=[...pinKeys,'districtId'],same=(a,b)=>keys.every(k=>a?.[k]===b?.[k])&&(a?.roadEvidenceDigest??null)===(b?.roadEvidenceDigest??null)&&(a?.busExpansionProofDigest??null)===(b?.busExpansionProofDigest??null);
const id=x=>typeof x==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,159}$/.test(x);
export function createCampusPreviewReader({manifest,expectedManifestDigest,readArchive,maxCachedDistricts=2,maxCachedBytes=2*1024*1024}={}){
 if(typeof readArchive!=='function'||!Number.isSafeInteger(maxCachedDistricts)||maxCachedDistricts<1||!Number.isSafeInteger(maxCachedBytes)||maxCachedBytes<1)throw Error('invalid campus reader options');
 let current,refs,cache=new Map(),pending=new Map(),reads=0,bytes=0,hits=0,invalidations=0;
 function use(m,digest,prior){
  const {digest:actual,...core}=m??{};
  if(prior!==undefined&&prior!==current.digest)throw Error('stale prior campus manifest');
  if(!hex(digest)||actual!==digest||h(core)!==digest||core.scope!=='campus-candidate-national-index-v1'||core.formalWriteAuthorized!==false||core.actualCapacity!==null||core.actualAvailableLand!==null||!hex(core.boundaryManifestDigest)||core.districts?.length!==296)throw Error('bad campus manifest pin');
  const next=new Map();
  for(const r of m.districts){if(!id(r.districtId)||!hex(r.digest)||next.has(r.districtId))throw Error('bad campus district');next.set(r.districtId,r.digest)}
  for(const [key,v] of cache)if(next.get(key)!==v.digest||current?.revision!==m.revision||current?.boundaryManifestDigest!==m.boundaryManifestDigest){cache.delete(key);invalidations++}
  current=structuredClone(m);refs=next;
 }
 use(manifest,expectedManifestDigest);
 const matches=q=>q?.revision===current.revision&&q.boundaryManifestDigest===current.boundaryManifestDigest&&q.campusManifestDigest===current.digest&&refs.has(q.districtId);
 async function read(q){
  if(!matches(q))return null;
  const key=q.districtId,digest=refs.get(key),cached=cache.get(key);
  if(cached?.digest===digest){hits++;cache.delete(key);cache.set(key,cached);return cached.d}
  const pendingKey=key+':'+digest+':'+q.revision+':'+q.boundaryManifestDigest;
  let job=pending.get(pendingKey);
  if(!job){
   job=(async()=>{const before=current;reads++;const raw=await readArchive({districtId:key,digest});if(typeof raw!=='string')return null;bytes+=Buffer.byteLength(raw);
    const d=readCampusCandidateDistrict({manifest:before,expectedManifestDigest:before.digest,districtId:key,json:raw});if(!d)return null;
    const size=Buffer.byteLength(raw);
    if(matches(q)&&size<=maxCachedBytes){
     cache.set(key,{digest,d,size});while(cache.size>maxCachedDistricts||[...cache.values()].reduce((n,v)=>n+v.size,0)>maxCachedBytes)cache.delete(cache.keys().next().value);
    }return d;})();
   pending.set(pendingKey,job);job.finally(()=>pending.delete(pendingKey)).catch(()=>{});
  }
  const d=await job;return matches(q)?d:null;
 }
 const find=(d,buildingId)=>d?.candidates.find(x=>x.sourceBuildingId===buildingId);
 return Object.freeze({
  pin(districtId){return refs.has(districtId)?{revision:current.revision,boundaryManifestDigest:current.boundaryManifestDigest,campusManifestDigest:current.digest,districtId}:null},
  async readIndex(q){const d=await read(q);return d?{scope:'candidate-campus-index-v1',...q,districtDigest:d.digest,...(current.alternativeMode?{alternativeMode:current.alternativeMode,lowRiseManifestDigest:current.lowRiseManifestDigest}:{}),candidates:d.candidates.map(c=>({buildingId:c.sourceBuildingId,campusType:c.campusType,programme:c.sourceProgramme,candidateDigest:c.digest,localCampusRectangleM:c.localCampusRectangleM,...(c.alternativeMode?{alternativeMode:c.alternativeMode,lowRiseComparison:c.lowRiseComparison}:{}),buildings:c.buildings.map(b=>({candidateBuildingId:b.candidateBuildingId,functionalGroup:b.functionalGroup,levels:b.levelPlans.map(f=>f.level),...(b.stackReference?{roofReferenceM2:b.stackReference.roofReference.roofPlateM2,verticalCoreReference:b.stackReference.verticalCoreReference}: {})})),actualPlacement:null,actualOperatingCapacity:null})),unresolved:d.unresolved,actualLandRights:null,actualCapacity:null,formalWriteAuthorized:false}:null},
  async readCampus(q,buildingId){const c=find(await read(q),buildingId);return c?structuredClone(c):null},
  async readCampusSvg(q,buildingId){const c=find(await read(q),buildingId);return c?renderCampusAlternativeSvg(c):null},
  async readFloorSvg(q,buildingId,candidateBuildingId,level){
   const c=find(await read(q),buildingId),b=c?.buildings.find(b=>b.candidateBuildingId===candidateBuildingId);
   if(!b||!b.levelPlans.some(f=>f.level===level))return null;
   return renderCandidateFloorSVG({id:b.candidateBuildingId,scope:'isolated-architectural-candidate-only',constructionEligible:false,unplacedAlternative:{levelPlans:b.levelPlans}},'unplaced-alternative',level);
  },
  refresh(next,digest,prior){use(next,digest,prior);return {invalidations}},
  stats(){return {archiveReads:reads,readBytes:bytes,cacheHits:hits,invalidations,cachedDistricts:cache.size,cachedBytes:[...cache.values()].reduce((n,v)=>n+v.size,0)}}
 });
}
const PATH='/candidate-campus-plan',headers={'Cache-Control':'private, no-store','Vary':'Authorization, Cookie','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; form-action 'self'; base-uri 'none'",'X-Content-Type-Options':'nosniff'},deny=status=>new Response(null,{status,headers});
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const query=(q,extra)=>new URLSearchParams({...q,...extra});
function page(q,index,buildingId,candidateBuildingId,level,link,road,expansion){
 const c=index.candidates.find(x=>x.buildingId===buildingId),b=c?.buildings.find(x=>x.candidateBuildingId===candidateBuildingId);
 const anchor=(extras,label)=>'<a href="'+esc(PATH+'?'+query(q,extras))+'">'+esc(label)+'</a>';
 return '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>多栋设施候选</title><style>body{font:16px system-ui;box-sizing:border-box;padding:1rem;max-width:1000px;margin:auto}img{display:block;width:100%;height:auto}nav,section{margin:12px 0;overflow-wrap:anywhere}select,button{max-width:100%}nav a{display:inline-block;margin:5px}</style><h1>多栋设施候选 · '+esc(index.districtId)+'</h1><p>仅审阅未放置设计；原地权、道路、设备、人员与实际容量未知。</p><form method="get">'+Object.keys(q).map(k=>'<input type="hidden" name="'+k+'" value="'+esc(q[k])+'">').join('')+'<label>原设施 <select name="buildingId">'+index.candidates.map(x=>'<option'+(buildingId===x.buildingId?' selected':'')+' value="'+esc(x.buildingId)+'">'+esc(x.buildingId+' · '+x.campusType)+'</option>').join('')+'</select></label><button>查看设施</button></form>'+(index.candidates.length?'':'<p>本区无此候选来源，不代表没有设施。</p>')+(c?'<section><h2>'+esc(c.campusType+' · '+c.buildingId)+'</h2>'+(c.alternativeMode?'<p>按原功能分层候选，与原低层多栋方案互斥；屋顶不是额外楼层。实际结构、消防、垂直交通设备和新入口均未知。</p>':'')+'<img alt="未放置多栋候选总平面" src="'+esc(PATH+'/svg?'+query(q,{buildingId}))+'"><nav aria-label="候选楼栋">'+c.buildings.map(x=>anchor({buildingId,candidateBuildingId:x.candidateBuildingId,level:x.levels[0]},x.functionalGroup)).join('')+'</nav></section>':'')+(b?'<section><h2>'+esc(b.functionalGroup)+' · '+esc(level)+'层</h2>'+(b.verticalCoreReference?'<p>候选屋顶参考 '+esc(b.roofReferenceM2)+'㎡，垂直核心预留不是已安装楼梯、电梯或竖井。</p>':'')+'<nav aria-label="候选楼层">'+b.levels.map(n=>anchor({buildingId,candidateBuildingId,level:n},n+'层')).join('')+'</nav><img alt="未放置候选单层平面" src="'+esc(PATH+'/floor-svg?'+query(q,{buildingId,candidateBuildingId,level}))+'"></section>':'')+(road?'<section><h2>原道路证据与新入口阻塞</h2><p>'+esc(road.sourceGeneration==='current-original-registry-refresh-observation'?'当前原登记证据更新（仍为候选）':'历史原登记证据（旧版本）')+'</p><p>原地图门地块：'+esc(road.originalMapSourceVerified?'已核':'未知')+'；原A公开目录：'+esc(road.originalPublicRegistryVerified?'已核':'未核')+'；原路边：'+esc(road.originalLocalRoadEdgeObserved?'原观察':'未知')+'</p><p>新双入口未核，原地权/应急车辆/实际交通未知。'+esc(road.reason)+'</p>'+(road.originalBusMarkerProof?'<p>原门到原公交站标记 '+esc(road.originalBusMarkerProof.stationId)+'，'+esc(road.originalBusMarkerProof.distanceMetres.toFixed(2))+'m；静态原车身检查，不是实际乘车或新入口。</p>':'<p>无独立原公交站步行来源，不代表没有公交。</p>')+'</section>':q.roadEvidenceDigest&&buildingId?'<p role="status">原B道路来源不可用；不显示旧证据。</p>':'')+(expansion?.newSourceProof?'<section><h2>当前独立原门公交标记补充证据</h2><p>'+esc(expansion.newSourceProof.stationId)+' · '+esc(expansion.newSourceProof.staticDistanceMetres.toFixed(2))+'m · '+esc(expansion.newSourceProof.originalTileTraceCount)+'原块 · 严格样点 '+esc(expansion.newSourceProof.originalOffRoadSamples)+'，原斑马线 '+esc(expansion.newSourceProof.markedZebraSamples)+'，未标道路 '+esc(expansion.newSourceProof.unmarkedRoadSamples)+'。仅原门标记静态行走，不是实际登车或新入口。</p></section>':q.busExpansionProofDigest&&buildingId&&!expansion?'<p role="status">当前独立B扩展来源不可用。</p>':'')+(link?'<a href="'+esc(link)+'">查看本区候选容量对照</a>':'')+'</html>';
}
export function createCampusPreviewHandler({authorize,readCurrentPin,reader,readCapacityLink=null,roadContext=null,busExpansionContext=null}={}){
 if(typeof authorize!=='function'||typeof readCurrentPin!=='function'||typeof reader?.readIndex!=='function')throw Error('campus scoped owner readers required');
 return async req=>{
  const u=new URL(req.url),svg=u.pathname===PATH+'/svg',floor=u.pathname===PATH+'/floor-svg',json=u.pathname===PATH+'/json';
  if(!svg&&!floor&&!json&&u.pathname!==PATH)return deny(404);if(req.method!=='GET')return deny(405);
  const requestKeys=[...keys,...(u.searchParams.has('roadEvidenceDigest')?['roadEvidenceDigest']:[]),...(u.searchParams.has('busExpansionProofDigest')?['busExpansionProofDigest']:[])],q=Object.fromEntries(requestKeys.map(k=>[k,u.searchParams.get(k)])),buildingId=u.searchParams.get('buildingId'),candidateBuildingId=u.searchParams.get('candidateBuildingId'),levelText=u.searchParams.get('level'),level=levelText===null?null:Number(levelText),extras=['buildingId','candidateBuildingId','level'].filter(k=>u.searchParams.has(k));
  if([...u.searchParams.keys()].length!==requestKeys.length+extras.length||[...requestKeys,...extras].some(k=>u.searchParams.getAll(k).length!==1)||!/^[a-f0-9]{40}$/.test(q.revision)||!hex(q.boundaryManifestDigest)||!hex(q.campusManifestDigest)||q.roadEvidenceDigest!==undefined&&!hex(q.roadEvidenceDigest)||q.busExpansionProofDigest!==undefined&&(!hex(q.busExpansionProofDigest)||!q.roadEvidenceDigest)||!id(q.districtId)||buildingId!==null&&!id(buildingId)||candidateBuildingId!==null&&!id(candidateBuildingId)||level!==null&&(!Number.isSafeInteger(level)||level<1||String(level)!==levelText)||candidateBuildingId!==null&&(buildingId===null||level===null)||level!==null&&candidateBuildingId===null||(svg||floor||json)&&buildingId===null||floor&&candidateBuildingId===null||!floor&&(svg||json)&&extras.length!==1)return deny(400);
  try{
   if(await authorize(req,q)!==true)return deny(403);if(!same(q,await readCurrentPin(q.districtId)))return deny(409);
   let data=svg?await reader.readCampusSvg(q,buildingId):floor?await reader.readFloorSvg(q,buildingId,candidateBuildingId,level):json?await reader.readCampus(q,buildingId):await reader.readIndex(q);
   if(!same(q,await readCurrentPin(q.districtId)))return deny(409);if(await authorize(req,q)!==true)return deny(403);if(!data)return deny(404);
   if(svg||floor)return typeof data==='string'&&data.startsWith('<svg')?new Response(data,{headers:{...headers,'Content-Type':'image/svg+xml; charset=utf-8'}}):deny(503);
   if(json)return data.placement===null&&data.actualOperatingCapacity===null&&data.formalWriteAuthorized===false&&data.sourceDistrictId===q.districtId?new Response(JSON.stringify(data),{headers:{...headers,'Content-Type':'application/json; charset=utf-8'}}):deny(503);
   const c=data.candidates.find(x=>x.buildingId===buildingId);if(buildingId&&!c||candidateBuildingId&&!c?.buildings.some(b=>b.candidateBuildingId===candidateBuildingId&&b.levels.includes(level)))return deny(404);
   let link=null;
   if(readCapacityLink){
    try{const v=await readCapacityLink(q),l=typeof v==='string'&&v.startsWith('/')&&!v.startsWith('//')?new URL(v,'http://candidate.local'):null;
     const common=l?.origin==='http://candidate.local'&&l.searchParams.get('scopeId')===q.districtId&&l.searchParams.get('revision')===q.revision&&l.searchParams.get('boundaryManifestDigest')===q.boundaryManifestDigest&&hex(l.searchParams.get('policyDigest'));
     const oldComparison=common&&!data.alternativeMode&&l.pathname==='/candidate-campus-comparison/preview'&&l.searchParams.get('campusManifestDigest')===q.campusManifestDigest;
     const stackedComparison=common&&data.alternativeMode==='stacked-by-original-function-floor'&&l.pathname==='/candidate-campus-three-way/preview'&&l.searchParams.get('stackedManifestDigest')===q.campusManifestDigest&&l.searchParams.get('lowRiseManifestDigest')===data.lowRiseManifestDigest;
     if(oldComparison||stackedComparison)link=v;
    }catch{}
   }
   let road=null,expansion=null;if(roadContext&&q.roadEvidenceDigest&&c){const selected=await reader.readCampus(q,buildingId);road=await roadContext.read(q,selected);if(busExpansionContext&&q.busExpansionProofDigest&&road)expansion=await busExpansionContext.read(q,selected,road)}
   if(!same(q,await readCurrentPin(q.districtId)))return deny(409);if(await authorize(req,q)!==true)return deny(403);
   return new Response(page(q,data,buildingId,candidateBuildingId,level,link,road,expansion),{headers:{...headers,'Content-Type':'text/html; charset=utf-8'}});
  }catch{return deny(503)}
 };
}
