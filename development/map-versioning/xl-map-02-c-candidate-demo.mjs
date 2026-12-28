// Isolated read-only HTTP demonstration. All requests are scoped to source
// candidate geometry; no live route, save, ledger or authority is installed.
import {createHash,createHmac,timingSafeEqual,randomBytes} from 'node:crypto';
import {buildCandidateInteriorNavigation,startCandidateJourney,advanceCandidateJourney} from './xl-map-02-c-candidate-navigation.mjs';
import {compareDoubleBankPlacement} from './xl-map-02-c-double-bank.mjs';
import {renderResidentialFloorSvg} from './xl-map-02-c-floor-layout.mjs';
import {createCandidateFurnitureFloorJournal,isCandidateFurnitureJournal} from './xl-map-02-c-candidate-furniture-journal.mjs';
import {openCandidateFloorFurnitureSession,editCandidateFloorFurnitureSession,readCandidateFloorFurnitureSession} from './xl-map-02-c-candidate-furniture-floor.mjs';
import {planCandidateFurnitureShadow,revertCandidateFurnitureShadow} from './xl-map-02-c-candidate-furniture.mjs';
import {buildCandidateRoomWalk,candidateRoomWalkAt} from './xl-map-02-c-candidate-room-journey.mjs';
import {createCandidateFloorAssetCache} from './xl-map-02-c-candidate-floor-assets.mjs';
import {readBuildingCandidateArchive} from './xl-map-02-c-candidate-archive.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const BASE='/xl-map-02-c-demo',id=s=>typeof s==='string'&&s.length>0&&s.length<160;
const headers={'cache-control':'no-store','x-content-type-options':'nosniff','content-security-policy':"default-src 'none'; script-src 'self'; img-src data:; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'"};
const json=(body,status=200)=>Response.json(body,{status,headers});
const authority={candidateOnly:true,formalWriteAuthorized:false,formalRestoreAuthorized:false,formalArrivalVerified:false,mayEnter:false,mayActivate:false};
const deny=(reason,status=400)=>json({ok:false,reason,...authority},status);
export function candidateDemoHtml(revision){
 const safe=String(revision).replace(/[^a-zA-Z0-9._:-]/g,'');
 return '<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>住宅候选隔离演示</title><style>body{font:16px sans-serif;margin:1rem;max-width:40rem}label,button{display:block;margin:.5rem 0}select,input{max-width:100%;font:inherit}#previewFrame{position:relative;display:block;width:min(100%,36rem);max-width:100%}#preview{width:100%;height:auto;display:block}#doorOverlay{position:absolute;inset:0;pointer-events:none}#furnitureMarker{position:absolute;border:2px solid #6b35aa;background:#ae92d36b;box-sizing:border-box;pointer-events:none}#walkMarker{position:absolute;width:11px;height:11px;border-radius:50%;background:#e33;transform:translate(-50%,-50%);pointer-events:none}#doorOverlay button{position:absolute;transform:translate(-50%,-50%);margin:0;padding:0;border:1px solid #735b33;width:23px;height:16px;line-height:12px;pointer-events:auto;font-size:10px}#status{white-space:pre-wrap}</style><body data-revision="'+safe+'"><h1>住宅候选隔离演示</h1><p>仅候选路线，不是入住、正式到场、真实楼梯或存档。</p><label>行政区<input id="districtId" autocomplete="off"></label><button id="loadBuildings">读取公开楼栋</button><label>楼栋<select id="buildingSelect"></select></label><button id="openCandidate">打开授权候选</button><label>候选楼层<select id="floorSelect"></select></label><button id="floorPreview">楼层预览</button><div id="previewFrame"><img id="preview" alt="仅候选楼层多边形预览"><div id="doorOverlay" aria-label="候选房号门点"></div><div id="furnitureMarker" hidden aria-label="候选家具影子"></div><div id="walkMarker" hidden aria-label="候选室内位置"></div></div><label>目标旧号门<select id="roomSelect"></select></label><button id="qualification">核对自身原住房绑定（仅只读）</button><button id="startRoute">规划到门</button><button id="advanceRoute">下一候选步骤</button><button id="roomStart">候选入室体验</button><button id="roomAdvance">下一室内候选步骤</button><fieldset><legend>当前候选室家具影子（非正式）</legend><label>室内相对矩形 X,Y,宽,高<input id="furnitureRect" value="8,8,12,12"></label><button id="furniturePlan">核验候选家具</button><button id="furnitureRevert">回退候选家具</button></fieldset><button id="returnOutside">原门返回</button><pre id="status" role="status"></pre><script type="module" src="'+BASE+'/client.mjs"></script></body></html>';
}
// Public per-district index exposes no private unit keys. It relies on the
// existing A public source directory adapter supplied by the host.
export function createARegistryDistrictReader(registry){
 if(typeof registry?.pin!=='function'||typeof registry?.readDistrict!=='function')throw Error('A source registry required');
 return async (district,revision)=>{
  const pin=registry.pin();if(pin.revision!==revision)return null;
  let offset=0;const rows=[],seen=new Set();
  do{
   const page=await registry.readDistrict({...pin,districtId:district,kind:'building',offset,limit:100});
   if(!page||!Array.isArray(page.records)||page.activationEligible!==false||page.registryDigest!==pin.registryDigest||page.districtId!==district||page.offset!==offset)return null;
   for(const r of page.records){if(r.kind!=='building'||!id(r.id)||seen.has(r.id))return null;seen.add(r.id);if(r.status==='source-record')rows.push({id:r.id});}
   const next=page.nextOffset;if(next===null||next===undefined){if(seen.size!==page.total)return null;break;}
   if(!Number.isSafeInteger(next)||next<=offset||next!==seen.size)return null;offset=next;
  }while(seen.size<=100000);
  if(offset>100000||registry.pin().registryDigest!==pin.registryDigest)return null;
  return {district,revision,registryDigest:pin.registryDigest,rows};
 };
}
export function createCandidateDemoIndex(archive,readPublicDistrict,{maxResidentDistricts=8}={}){
 if(typeof readPublicDistrict!=='function'||!Number.isInteger(maxResidentDistricts)||maxResidentDistricts<1||maxResidentDistricts>32)throw Error('public district owner reader and bounded cache required');
 const pins=new Map(archive.manifest.districts.map(d=>[d.district,d.digest]));
 const groups=new Map(archive.districts.map(d=>[d.district,d.data.buildings]));
 const cache=new Map();let hits=0,misses=0,lastRegistryDigest=null;
 return {async readPublicDistrict(district,revision){
  const r=await readPublicDistrict(district,revision);if(!r||r.revision!==revision||r.district!==district||!id(r.registryDigest)||!Array.isArray(r.rows)||!pins.has(district))return null;
  const sourcePin={revision,registryDigest:r.registryDigest,archiveDigest:archive.manifest.digest,districtDigest:pins.get(district)};
  if(lastRegistryDigest!==null&&lastRegistryDigest!==r.registryDigest)cache.clear();lastRegistryDigest=r.registryDigest;
  const key=hash([sourcePin,r.rows.map(x=>x.id)]);
  if(cache.get(district)?.key===key){hits++;const value=cache.get(district);cache.delete(district);cache.set(district,value);return structuredClone(value.result);}
  misses++;
  const byId=new Map((groups.get(district)??[]).map(b=>[b.door,buildCandidateInteriorNavigation(b)]));
  const seen=new Set(),rows=[];
  for(const v of r.rows){if(!id(v.id)||seen.has(v.id))return null;seen.add(v.id);const candidate=byId.get(v.id),available=!!candidate?.graphDigest;
   rows.push({id:v.id,candidateGraphAvailable:available,candidateFloorCount:available?candidate.verifiedCandidateFloors.length:0,candidateEntryAvailable:available&&candidate.entryCandidateVerified});}
  const result={district,revision,sourcePin,rows};cache.delete(district);cache.set(district,{key,result});
  while(cache.size>maxResidentDistricts)cache.delete(cache.keys().next().value);
  return structuredClone(result);
 },readCandidateGroup(district,building,revision,sourcePin){
  if(revision!==archive.manifest.sourcePins.mapRevision||!pins.has(district)||sourcePin?.revision!==revision||sourcePin.archiveDigest!==archive.manifest.digest||sourcePin.districtDigest!==pins.get(district)||!id(sourcePin.registryDigest))return null;
  const entry=readBuildingCandidateArchive(archive,district,pins.get(district),building);
  return entry?{group:entry.group,sourcePin:{...sourcePin}}:null;
 },metrics(){return {hits,misses,residentDistricts:cache.size,maxResidentDistricts};}};
}
// Recompute the exact selected floor before emitting its existing SVG;
// an archive digest or source mismatch fails closed.
export function readCandidateFloorSvg(map,review,group,floor,options={}){
 const wanted=group.floors.find(f=>f.floor===floor),c=wanted&&compareDoubleBankPlacement(map,review,floor,options);
 const exact=c?.alternatives.find(a=>a.placement.candidateFloorDigest===wanted.candidateFloorDigest);
 return exact?renderResidentialFloorSvg({...c.original,expansion:exact.plan},'expansion'):null;
}
export function createCandidateDemoHandler({revision,readPublicDistrict,readCandidateGroup,authorizeCandidate,readFloorSvg,readOwnRentalQualification,readExactRoomPlan,clientSource,secret=randomBytes(32),maxResidentGraphs=16,maxResidentFloorAssets=12,furnitureJournal=createCandidateFurnitureFloorJournal()}={}){
 if(!id(revision)||typeof readPublicDistrict!=='function'||typeof readCandidateGroup!=='function'||typeof authorizeCandidate!=='function'||typeof readFloorSvg!=='function'||typeof clientSource!=='string'||!Buffer.isBuffer(secret)||secret.length<32||!Number.isInteger(maxResidentGraphs)||maxResidentGraphs<1||maxResidentGraphs>64)throw Error('isolated demo owner dependencies required');
 if(!isCandidateFurnitureJournal(furnitureJournal))throw Error('private candidate furniture journal required');
 const assets=createCandidateFloorAssetCache({maxResident:maxResidentFloorAssets});
 const graphs=new Map();let graphHits=0,graphMisses=0;
 const validPin=p=>p?.revision===revision&&id(p.registryDigest)&&id(p.archiveDigest)&&id(p.districtDigest);
 const pinKey=p=>hash([p.revision,p.registryDigest,p.archiveDigest,p.districtDigest]);
 const sign=body=>createHmac('sha256',secret).update(body).digest('base64url');
 const seal=value=>{const body=Buffer.from(JSON.stringify(value)).toString('base64url');return body+'.'+sign(body);};
 const unseal=receipt=>{try{if(typeof receipt!=='string'||receipt.length>14000)return null;const [body,sig,extra]=receipt.split('.'),v=Buffer.from(sig??''),w=Buffer.from(sign(body??''));if(extra||v.length!==w.length||!timingSafeEqual(v,w))return null;return JSON.parse(Buffer.from(body,'base64url').toString());}catch{return null}};
 const token=(graph,node)=>sign('candidate-selector:'+graph.graphDigest+':'+node.id);
 const selectors=graph=>new Map(graph.nodes.filter(n=>['private-room-door-only','original-outdoor-marker'].includes(n.kind)).map(n=>[token(graph,n),n]));
 const target=n=>n.kind==='original-outdoor-marker'?{door:n.id.split(':')[0],kind:'outside'}:{door:n.id.split('#')[0],kind:'room-door',homeId:n.id};
 async function membership(district,building){
  const r=await readPublicDistrict(district,revision);
  return r?.revision===revision&&r.district===district&&validPin(r.sourcePin)&&r.rows.some(x=>x.id===building&&x.candidateGraphAvailable===true)?r.sourcePin:null;
 }
 async function context(request,b){
  if(b.revision!==revision||!id(b.district)||!id(b.building))return null;
  const permit=await authorizeCandidate(request,{revision,district:b.district,building:b.building});
  if(permit?.allowed!==true||!id(permit.scope))return null;
  const pin=await membership(b.district,b.building);if(!pin)return null;
  const entry=await readCandidateGroup(b.district,b.building,revision,pin);if(!entry?.group||!validPin(entry.sourcePin)||pinKey(pin)!==pinKey(entry.sourcePin))return null;
  const group=entry.group,sourcePinDigest=pinKey(pin),scopeDigest=sign('candidate-scope:'+permit.scope),scopeKey=scopeDigest+':'+b.building+':',key=scopeKey+sourcePinDigest;
  for(const oldKey of graphs.keys())if(oldKey.includes(':'+b.building+':')&&!oldKey.endsWith(':'+sourcePinDigest))graphs.delete(oldKey);
  let graph=graphs.get(key);if(graph){graphHits++;graphs.delete(key);graphs.set(key,graph);}else{graphMisses++;graph=buildCandidateInteriorNavigation(group);graphs.set(key,graph);while(graphs.size>maxResidentGraphs)graphs.delete(graphs.keys().next().value);}
  if(!graph.graphDigest||graph.door!==b.building)return null;return {group,graph,selectors:selectors(graph),district:b.district,building:b.building,sourcePinDigest,scopeDigest};
 }
 function makeReceipt(c,state,from,to){
  const current=c.graph.nodes.find(n=>n.id===state.current);
  const currentToken=current&&token(c.graph,current); // no raw room ID or position in persisted receipt
  return seal({revision,district:c.district,building:c.building,scopeDigest:c.scopeDigest,sourcePinDigest:c.sourcePinDigest,graphDigest:c.graph.graphDigest,routeDigest:state.route.routeDigest,from,to,cursor:state.cursor,currentToken});
 }
 function reconstruct(c,receipt){
  const b=unseal(receipt);if(!b||b.revision!==revision||b.district!==c.district||b.building!==c.building||b.scopeDigest!==c.scopeDigest||b.sourcePinDigest!==c.sourcePinDigest||b.graphDigest!==c.graph.graphDigest||!Number.isInteger(b.cursor)||b.cursor<0)return null;
  const from=c.selectors.get(b.from),to=c.selectors.get(b.to);if(!from||!to)return null;
  let state=startCandidateJourney(c.graph,{from:target(from),to:target(to)});
  if(!state.route||state.route.routeDigest!==b.routeDigest||b.cursor>state.route.steps.length)return null;
  for(let i=0;i<b.cursor;i++)state=advanceCandidateJourney(state,{routeDigest:b.routeDigest,expectedCursor:i});
  const current=c.graph.nodes.find(n=>n.id===state.current);
  return current&&token(c.graph,current)===b.currentToken?{state,from:b.from,to:b.to}:null;
 }
 function project(c,state,from,to){
  const node=c.graph.nodes.find(n=>n.id===state.current);
  return {ok:true,revision,building:c.building,candidateFloor:node.floor,currentLabel:node.kind==='private-room-door-only'?node.id.split('#')[1]+'室门':node.kind,candidateOriginalDoorPoint:node.kind==='original-outdoor-marker'?node.point:null,
   cursor:state.cursor,complete:state.complete,nextKind:state.route.steps[state.cursor]?.kind??null,lastKind:state.lastStep?.kind??null,
   receipt:makeReceipt(c,state,from,to),...authority};
 }
 const handler=async request=>{
  try{
   const u=new URL(request.url),method=request.method;
   if(method==='GET'&&u.pathname===BASE)return new Response(candidateDemoHtml(revision),{headers:{...headers,'content-type':'text/html; charset=utf-8'}});
   if(method==='GET'&&u.pathname===BASE+'/client.mjs')return new Response(clientSource,{headers:{...headers,'content-type':'text/javascript; charset=utf-8'}});
   if(method==='GET'&&u.pathname===BASE+'/district'){
    const district=u.searchParams.get('district');if(!id(district)||u.searchParams.get('revision')!==revision)return deny('stale-or-invalid-revision',409);
    const r=await readPublicDistrict(district,revision);if(!r||r.revision!==revision||r.district!==district||!validPin(r.sourcePin))return deny('public-district-unavailable',404);
    return json({ok:true,revision,district,sourcePinDigest:pinKey(r.sourcePin),rows:r.rows.map(x=>({id:x.id,candidateGraphAvailable:x.candidateGraphAvailable===true,candidateFloorCount:x.candidateFloorCount,candidateEntryAvailable:x.candidateEntryAvailable===true})),...authority});
   }
   if(method!=='POST'||!['/candidate','/floor','/qualification','/route','/resume','/advance','/room-start','/room-advance','/room-resume','/furniture-plan','/furniture-revert','/floor-furniture-edit','/floor-furniture-read'].some(p=>u.pathname===BASE+p))return deny('route-not-found',404);
   if(Number(request.headers.get('content-length'))>16000)return deny('oversized-request',413);
   const bodyText=await request.text();if(bodyText.length>16000)return deny('oversized-request',413);let b;try{b=JSON.parse(bodyText);}catch{return deny('invalid-json');}
   if(!b||b.revision!==revision)return deny('stale-or-invalid-revision',409);
   const c=await context(request,b);if(!c)return deny('candidate-owner-context-required',403);
   const outside=[...c.selectors].find(([,n])=>n.kind==='original-outdoor-marker');
   if(u.pathname===BASE+'/candidate'){
    const floors=c.graph.verifiedCandidateFloors.map(f=>({floor:f,reviewStatus:c.group.floors.find(x=>x.floor===f)?.geometryStatus??'unknown',observedConflict:c.group.floors.find(x=>x.floor===f)?.observedGeometricConflict??null,actualLandRights:null,mayActivate:false,doorCount:[...c.selectors].filter(([,n])=>n.floor===f).length}));
    return json({ok:true,revision,building:c.building,floors,originalOutsideSelector:outside?.[0]??null,graphDigest:c.graph.graphDigest,sourcePinDigest:c.sourcePinDigest,...authority});
   }
   if(b.graphDigest!==c.graph.graphDigest||b.sourcePinDigest!==c.sourcePinDigest)return deny('candidate-source-or-graph-changed',409);
   if(u.pathname===BASE+'/floor'){
    if(!Number.isInteger(b.floor)||!c.graph.verifiedCandidateFloors.includes(b.floor))return deny('unverified-candidate-floor');
    const sourceFloor=c.group.floors.find(f=>f.floor===b.floor),outline=sourceFloor?.worldGeometry?.outline?.coordinates?.[0],origin=sourceFloor?.worldGeometry?.origin;
    if(!outline||!origin)return deny('candidate-preview-unavailable',404);
    const w=Math.max(...outline.map(p=>p[0]))-Math.min(...outline.map(p=>p[0])),h=Math.max(...outline.map(p=>p[1]))-Math.min(...outline.map(p=>p[1]));
    const doors=[...c.selectors].filter(([,n])=>n.floor===b.floor).map(([selector,n])=>({selector,roomNumber:n.id.split('#')[1],
      marker:{xPercent:(n.point[0]-origin[0]+5)/(w+10)*100,yPercent:(n.point[1]-origin[1]+24)/(h+30)*100}}));
    if(doors.some(d=>![d.marker.xPercent,d.marker.yPercent].every(x=>Number.isFinite(x)&&x>=0&&x<=100)))return deny('candidate-marker-unverified');
    if(!b.showSvg)return json({ok:true,floor:b.floor,doors,svg:null,...authority});
    const asset=await assets.read({scopeDigest:c.scopeDigest,sourcePinDigest:c.sourcePinDigest,building:c.building,floor:b.floor,ifAssetDigest:b.ifAssetDigest},()=>readFloorSvg(c.group,b.floor));
    return asset?json({ok:true,floor:b.floor,doors,...asset,...authority}):deny('candidate-preview-unavailable',404);
   }
   if(u.pathname===BASE+'/qualification'){
    const node=c.selectors.get(b.selector);if(node?.kind!=='private-room-door-only')return deny('unknown-candidate-selector');
    let value=null;
    if(typeof readOwnRentalQualification==='function')try{value=await readOwnRentalQualification(request,{revision,district:c.district,building:c.building,homeId:node.id,graphDigest:c.graph.graphDigest,sourcePinDigest:c.sourcePinDigest,candidateScopeDigest:c.scopeDigest});}catch{}
    // Only bounded read status. Never return personal snapshot, lease/title,
    // actor identifiers, money or candidate/actual access permissions.
    const statuses=new Set(['owner-evidence-unavailable','own-native-binding-unverified','own-native-binding-expired','legacy-address-binding-unverified','own-native-binding-not-selected-address','own-native-title-binding-verified','own-native-lease-binding-verified','owner-evidence-changed']);
    const evidence=new Set(['unknown','verified-frame-only','verified-own-binding-only']);
    return json({ok:true,rentalQualification:{status:statuses.has(value?.status)?value.status:'owner-evidence-unavailable',
      ownerEvidence:evidence.has(value?.ownerEvidence)?value.ownerEvidence:'unknown',formalEntryEligible:null,...authority}});
   }
   if(u.pathname.startsWith(BASE+'/floor-furniture-')){
    if(typeof readExactRoomPlan!=='function'||!Number.isSafeInteger(b.floor)||!c.graph.verifiedCandidateFloors.includes(b.floor))return deny('candidate-floor-furniture-unavailable',404);
    const exact=await readExactRoomPlan(c.group,b.floor);
    const journalKey={scopeDigest:c.scopeDigest,sourcePinDigest:c.sourcePinDigest,graphDigest:c.graph.graphDigest,building:c.building,floor:b.floor};
    let submitted=null;
    if(b.sessionReceipt){
     const prior=unseal(b.sessionReceipt);
     if(prior?.kind!=='candidate-floor-furniture-v1'||prior.scopeDigest!==c.scopeDigest||prior.sourcePinDigest!==c.sourcePinDigest||prior.graphDigest!==c.graph.graphDigest||prior.session?.floor!==b.floor)return deny('candidate-floor-furniture-session-changed',409);
     submitted=prior.session;
    }
    const current=await furnitureJournal.read(journalKey);
    let session=current??openCandidateFloorFurnitureSession(c.group,exact,b.floor,{sourcePinDigest:c.sourcePinDigest});
    if(!session.sessionDigest||submitted&&!current&&submitted.revision>0)return deny('candidate-floor-furniture-journal-unavailable',409);
    const edit=u.pathname===BASE+'/floor-furniture-edit';let homeId;
    if(edit||b.selector){
     const hall=reconstruct(c,b.receipt),node=hall&&c.graph.nodes.find(n=>n.id===hall.state.current);
     if(!hall?.state.complete||node?.kind!=='private-room-door-only'||node.floor!==b.floor||token(c.graph,node)!==b.selector)return deny('candidate-room-door-mismatch',409);
     homeId=node.id;
    }
    if(edit){
     const before=session,op={homeId,requestId:b.requestId,expectedRevision:b.expectedRevision,operation:b.operation,relative:b.relative};
     // The signed submitted receipt must be current unless this exact request
     // is a replay already applied by the journal. No fork of an old revision.
     if((submitted?.sessionDigest??null)!==(current?.sessionDigest??null)&&!(submitted?.revision===0&&!current)&&!session.requests?.some(r=>r.requestId===op.requestId))return deny('candidate-furniture-revision-changed',409);
     session=editCandidateFloorFurnitureSession(c.group,exact,before,op);
     if(!session.sessionDigest)return deny(session.reason,session.reason.includes('revision')||session.reason.includes('request-id')?409:400);
     if(session.sessionDigest!==before.sessionDigest){
      const result=await furnitureJournal.compareAndSwap(journalKey,current?.sessionDigest??null,session);
      if(result?.status!=='applied'||result.sessionDigest!==session.sessionDigest){
       // Same request racing against itself is an idempotent readback; all
       // other competing layouts must be retried from the current revision.
       const latest=await furnitureJournal.read(journalKey),retry=latest&&editCandidateFloorFurnitureSession(c.group,exact,latest,op);
       if(!latest?.sessionDigest||retry?.sessionDigest!==latest.sessionDigest)return deny('candidate-furniture-revision-changed',409);
       session=latest;
      }
     }
    }
    const view=readCandidateFloorFurnitureSession(c.group,exact,session,{sourcePinDigest:c.sourcePinDigest,homeId});
    if(view.status==='blocked')return deny(view.reason,409);
    let marker=null;
    if(view.selected?.relative){const r=exact.plan.parts.find(p=>p.homeId===homeId).rect,v=view.selected.relative,w=exact.plan.width+10,h=exact.plan.depth+30;
     marker={left:(r[0]+v[0]+5)/w*100,top:(r[1]+v[1]+24)/h*100,width:v[2]/w*100,height:v[3]/h*100};
    }
    return json({ok:true,floor:b.floor,revision:view.revision,editedUnitCount:view.editedUnitCount,selected:view.selected,marker,sessionReceipt:seal({kind:'candidate-floor-furniture-v1',scopeDigest:c.scopeDigest,sourcePinDigest:c.sourcePinDigest,graphDigest:c.graph.graphDigest,session}),...authority});
   }
   if(u.pathname.startsWith(BASE+'/furniture-')){
    if(typeof readExactRoomPlan!=='function')return deny('candidate-room-plan-owner-unavailable',404);
    const hall=reconstruct(c,b.receipt),node=hall&&c.graph.nodes.find(n=>n.id===hall.state.current);
    if(!hall?.state.complete||node?.kind!=='private-room-door-only'||token(c.graph,node)!==b.selector)return deny('candidate-room-door-mismatch',409);
    const exact=await readExactRoomPlan(c.group,node.floor),original=buildCandidateRoomWalk(c.group,exact,node.id);
    if(!original.roomWalkDigest)return deny('candidate-room-plan-unverified',404);
    const opts={sourcePinDigest:c.sourcePinDigest,expectedFloorDigest:original.candidateFloorDigest,expectedRoomWalkDigest:original.roomWalkDigest};
    const plan=relative=>{
     const room=exact.plan.parts.find(p=>p.homeId===node.id),r=room?.rect;
     if(!r||!Array.isArray(relative)||relative.length!==4||!relative.every(Number.isFinite))return null;
     return planCandidateFurnitureShadow(c.group,exact,node.id,{...opts,placements:[{kind:'candidate-storage',rect:[r[0]+relative[0],r[1]+relative[1],relative[2],relative[3]]}]});
    };
    if(u.pathname===BASE+'/furniture-plan'){
     const shadow=plan(b.relative);if(!shadow?.shadowDigest)return deny(shadow?.reason??'candidate-furniture-placement-unverified');
     const r=shadow.placements[0].rect,w=exact.plan.width+10,h=exact.plan.depth+30,marker={left:(r[0]+5)/w*100,top:(r[1]+24)/h*100,width:r[2]/w*100,height:r[3]/h*100};
     return json({ok:true,shadowReceipt:seal({kind:'candidate-furniture-v1',scopeDigest:c.scopeDigest,sourcePinDigest:c.sourcePinDigest,graphDigest:c.graph.graphDigest,selector:b.selector,relative:b.relative,shadowDigest:shadow.shadowDigest}),marker,fixtureApproachesPreserved:true,candidateExitPreserved:true,actualFireEgressVerified:null,...authority});
    }
    const prior=unseal(b.shadowReceipt);
    if(prior?.kind!=='candidate-furniture-v1'||prior.scopeDigest!==c.scopeDigest||prior.sourcePinDigest!==c.sourcePinDigest||prior.graphDigest!==c.graph.graphDigest||prior.selector!==b.selector)return deny('candidate-furniture-shadow-changed',409);
    const shadow=plan(prior.relative),reverted=shadow&&revertCandidateFurnitureShadow(c.group,exact,shadow,{sourcePinDigest:c.sourcePinDigest,expectedShadowDigest:prior.shadowDigest});
    return reverted?.status==='candidate-furniture-shadow-reverted'?json({ok:true,reverted:true,actualFireEgressVerified:null,...authority}):deny('candidate-furniture-shadow-changed',409);
   }
   if(u.pathname.startsWith(BASE+'/room-')){
    if(typeof readExactRoomPlan!=='function')return deny('candidate-room-plan-owner-unavailable',404);
    const start=u.pathname===BASE+'/room-start',oldRoom=start?null:unseal(b.receipt),hallReceipt=start?b.receipt:oldRoom?.hallReceipt;
    const hall=reconstruct(c,hallReceipt),node=hall&&c.graph.nodes.find(n=>n.id===hall.state.current);
    if(!hall?.state.complete||node?.kind!=='private-room-door-only')return deny('candidate-room-door-required',409);
    const selector=token(c.graph,node);
    if(start&&b.selector!==selector)return deny('candidate-room-door-mismatch',409);
    if(!start&&(oldRoom?.kind!=='candidate-room-cursor-v1'||oldRoom.scopeDigest!==c.scopeDigest||oldRoom.sourcePinDigest!==c.sourcePinDigest||oldRoom.graphDigest!==c.graph.graphDigest||oldRoom.selector!==selector))return deny('candidate-room-cursor-unverified',409);
    const exact=await readExactRoomPlan(c.group,node.floor),walk=buildCandidateRoomWalk(c.group,exact,node.id);
    if(!walk.roomWalkDigest)return deny('candidate-room-plan-unverified',404);
    if(!start&&walk.roomWalkDigest!==oldRoom.roomWalkDigest)return deny('candidate-room-plan-changed',409);
    const cursor=start?0:oldRoom.cursor+(u.pathname===BASE+'/room-advance'?1:0);
    if(u.pathname===BASE+'/room-advance'&&b.expectedCursor!==oldRoom.cursor)return deny('candidate-room-cursor-changed',409);
    const state=candidateRoomWalkAt(walk,cursor);if(state.status==='blocked')return deny(state.reason,409);
    const receipt=seal({kind:'candidate-room-cursor-v1',scopeDigest:c.scopeDigest,sourcePinDigest:c.sourcePinDigest,graphDigest:c.graph.graphDigest,selector,roomWalkDigest:walk.roomWalkDigest,cursor,hallReceipt});
    const floor=c.group.floors.find(f=>f.floor===node.floor),outline=floor.worldGeometry.outline.coordinates[0],origin=floor.worldGeometry.origin;
    const w=Math.max(...outline.map(p=>p[0]))-Math.min(...outline.map(p=>p[0])),h=Math.max(...outline.map(p=>p[1]))-Math.min(...outline.map(p=>p[1]));
    const marker={xPercent:(state.point[0]-origin[0]+5)/(w+10)*100,yPercent:(state.point[1]-origin[1]+24)/(h+30)*100};
    return json({ok:true,roomCursor:true,candidateMarker:marker,candidateFloor:node.floor,currentLabel:state.kind,cursor,complete:state.complete,nextKind:state.nextKind,candidatePoint:state.point,receipt,...authority});
   }
   if(u.pathname===BASE+'/route'){
    const targetNode=c.selectors.get(b.to);if(!targetNode)return deny('unknown-candidate-selector');
    let from=outside?.[0];if(b.receipt){
     const payload=unseal(b.receipt);let old;
     if(payload?.kind==='candidate-room-cursor-v1'){
      if(payload.scopeDigest!==c.scopeDigest||payload.sourcePinDigest!==c.sourcePinDigest||payload.graphDigest!==c.graph.graphDigest||typeof readExactRoomPlan!=='function')return deny('candidate-room-cursor-unverified',409);
      old=reconstruct(c,payload.hallReceipt);const node=old&&c.graph.nodes.find(n=>n.id===old.state.current);
      if(!old?.state.complete||node?.kind!=='private-room-door-only'||payload.selector!==token(c.graph,node))return deny('candidate-room-door-mismatch',409);
      const exact=await readExactRoomPlan(c.group,node.floor),walk=buildCandidateRoomWalk(c.group,exact,node.id),end=candidateRoomWalkAt(walk,payload.cursor);
      if(!walk.roomWalkDigest||payload.roomWalkDigest!==walk.roomWalkDigest||!end.complete)return deny('candidate-room-exit-required',409);
     }else old=reconstruct(c,b.receipt);
     if(!old||!old.state.complete)return deny('candidate-cursor-unverified',409);from=token(c.graph,c.graph.nodes.find(n=>n.id===old.state.current));
    }
    if(!from)return deny('candidate-original-entry-unavailable');
    const state=startCandidateJourney(c.graph,{from:target(c.selectors.get(from)),to:target(targetNode)});
    return state.route?json(project(c,state,from,b.to)):deny('candidate-route-unavailable');
   }
   const old=reconstruct(c,b.receipt);if(!old)return deny('candidate-cursor-unverified',409);
   if(u.pathname===BASE+'/resume')return json(project(c,old.state,old.from,old.to));
   if(b.expectedCursor!==old.state.cursor)return deny('candidate-cursor-changed',409);
   const next=advanceCandidateJourney(old.state,{routeDigest:old.state.route.routeDigest,expectedCursor:b.expectedCursor});
   return next.route?json(project(c,next,old.from,old.to)):deny('candidate-cursor-unverified',409);
  }catch{return deny('candidate-read-unavailable',503);}
 };
 handler.metrics=()=>({graphHits,graphMisses,residentGraphs:graphs.size,maxResidentGraphs,assets:assets.metrics(),furnitureJournal:furnitureJournal.metrics?.()??null});
 return handler;
}
