// Authorized isolated old-address deficit comparison, no real room opening,
// land approval, migration or formal game save.
import {createHash,createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
import {pinRectilinearResidentialReview,reviewRectilinearResidentialExtension,withdrawRectilinearResidentialReview} from './xl-map-02-c-rectilinear-owner-review.mjs';
import {reviewDeficientAlternativeBuilding,readDeficientAlternativeMapping,renderDeficientAlternativeSvg} from './xl-map-02-c-deficient-alternatives.mjs';
import {planResidentialRetrofit} from './xl-map-02-c-retrofit.mjs';
import {reviewDeficientResidentialBuilding,prepareDeficientFloorPlans,readDeficientOriginalFloorDimensions,renderDeficientFloorComparison} from './xl-map-02-c-deficient-retrofit.mjs';
import {readOriginalLoftFloorSource,prepareOriginalPrivateLoft,reviewOriginalPrivateLoft,renderOriginalPrivateLoftSvg} from './xl-map-02-c-mezzanine.mjs';
import {reviewCandidateEnvelope,reviewResidentialOwnerPlacement} from './xl-map-02-c-placement.mjs';
const BASE='/xl-map-02-c-deficient-demo',hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),auth={candidateOnly:true,mayActivate:false,mayEnter:false,formalWriteAuthorized:false,actualLandRights:null,actualAvailable:null};
const headers={'cache-control':'no-store','content-type':'application/json; charset=utf-8','content-security-policy':"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src data:; connect-src 'self'; frame-ancestors 'none'",'x-content-type-options':'nosniff'},json=(x,status=200)=>new Response(JSON.stringify(x),{status,headers}),deny=(reason,status=400)=>json({ok:false,reason,...auth},status);
export function createDeficientDemoIndex({map,regions,records,library,revision,readRegistryDistrict,options={}}){
 const seen=new Set(),districts=new Map(regions.filter(d=>d.tier==='district').map(d=>[d.id,new Map()]));
 for(const {district,review} of records){if(seen.has(review.door))throw Error('duplicate source building');seen.add(review.door);if(!districts.has(district))throw Error('unknown source district');if(planResidentialRetrofit(review).floors.some(f=>f.status==='expand-same-floor-or-review-authoritative-remap'))districts.get(district).set(review.door,review);}
 return {async readDistrict(d){const rows=districts.get(d);if(!rows)return null;const owner=typeof readRegistryDistrict==='function'?await readRegistryDistrict(d,revision):null;if(typeof readRegistryDistrict==='function'&&!owner)return null;const ids=[...rows.keys()].filter(id=>!owner||owner.rows.some(r=>r.id===id)).sort();return {district:d,sourcePin:hash([revision,d,owner?.registryDigest??'original-source',library.templateDigest,ids]),rows:ids.map(id=>({id,sourceDeficient:true})),...auth};},
  readGroup(d,id){const review=districts.get(d)?.get(id);return review?{review,group:reviewDeficientResidentialBuilding(map,review,library,options)}:null;},
  alternative(entry,floor,selected){const result=entry.alternative??=reviewDeficientAlternativeBuilding(map,entry.review,library,options);const mapping=readDeficientAlternativeMapping(result,floor,selected),svg=renderDeficientAlternativeSvg(result,floor,selected);return mapping&&svg?{result,mapping,svg}:null;},
  loft(entry,floor,selected){const f=entry.group?.floors.find(x=>x.floor===floor);if(!f||!f.oldKeys.includes(selected))return null;const source=readOriginalLoftFloorSource(map,entry.review,floor),plan=source&&prepareOriginalPrivateLoft(source);return plan?{source,plan,svg:plan.planDigest?renderOriginalPrivateLoftSvg(plan,selected):null}:null;},
  compare(entry,floor,mode,selected){const f=entry.group?.floors.find(x=>x.floor===floor);if(!f||!f.oldKeys.includes(selected))return null;
   const plan=mode==='family2'?prepareDeficientFloorPlans(map,entry.review,floor,library)?.family:f.plan;if(!plan)return null;
   const placement=mode==='family2'?reviewCandidateEnvelope(map,entry.review,floor,plan,options):f.placement,original=readDeficientOriginalFloorDimensions(map,entry.review,floor),svg=renderDeficientFloorComparison(original,plan,selected);
   return svg?{svg,original,plan,placement,sourceRoomKey:selected}:null;
  }};
}
const html=revision=>'<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>旧住宅不足楼层候选比较</title><style>body{font:16px sans-serif;margin:1rem;max-width:44rem}label,button{display:block;margin:.4rem 0}input,select{max-width:100%;font:inherit}#svg{width:min(100%,42rem);height:auto;display:block}#status{white-space:pre-wrap;overflow-wrap:anywhere}</style><body data-revision="'+revision.replace(/[^\w.:-]/g,'')+'"><h1>旧住宅不足层候选比较</h1><p>保持四个原房号；现有室内与家庭人数不详，单人/家庭参考均未放置，不迁移任何住户。</p><label>区<input id="district"></label><button id="load">读取公开原楼栋</button><label>原楼栋<select id="building"></select></label><button id="open">打开授权候选</button><label>旧楼层<select id="floor"></select></label><label>原房号<select id="room"></select></label><label>参考型<select id="mode"><option value="studio">四独立单人最低模板</option><option value="family2">四独立两床家庭参考</option><option value="loft">原层内部复式（不加公共楼层）</option></select></label><button id="compare">比较原/候选</button><img id="svg" alt="原矩形与候选平面"><button id="review">只读候选地权审核</button><button id="alternative">原门不动替代外廓</button><button id="rollback">恢复原址映射参考</button><button id="componentReview">正交拓扑/地权候选复核</button><button id="componentWithdraw">撤回正交候选复核</button><pre id="status" role="status"></pre><script type="module" src="'+BASE+'/client.mjs"></script></body></html>';
export function createDeficientDemoHandler({revision,index,authorize,clientSource,ownerReaders={},ownerFrame=null,rectilinearOwnerFrame=null,rectilinearOwnerReaders={},loftOwnerReaders={},secret=randomBytes(32),maxGroups=8}={}){
 if(typeof revision!=='string'||typeof index?.readDistrict!=='function'||typeof authorize!=='function'||typeof clientSource!=='string'||!Buffer.isBuffer(secret)||secret.length<32||!Number.isInteger(maxGroups)||maxGroups<1||maxGroups>32)throw Error('deficit demo dependencies required');
 const groups=new Map(),sign=s=>createHmac('sha256',secret).update(s).digest('base64url'),seal=v=>{const b=Buffer.from(JSON.stringify(v)).toString('base64url');return b+'.'+sign(b);},unseal=r=>{try{if(typeof r!=='string'||r.length>8192)return null;const [b,s,z]=r.split('.'),a=Buffer.from(s??''),c=Buffer.from(sign(b));return !z&&a.length===c.length&&timingSafeEqual(a,c)?JSON.parse(Buffer.from(b,'base64url').toString()):null;}catch{return null;}};
 async function context(req,b){if(b.revision!==revision||typeof b.district!=='string'||!/^road-\d+$/.test(b.building??''))return null;const a=await authorize(req,{revision,district:b.district,building:b.building});if(a?.allowed!==true||typeof a.scope!=='string'||!a.scope)return null;const d=await index.readDistrict(b.district);if(!d?.rows.some(r=>r.id===b.building))return null;
  const scope=sign('deficit-scope:'+a.scope),k=JSON.stringify([b.building,d.sourcePin,scope]);for(const q of groups.keys()){const [id,pin]=JSON.parse(q);if(id===b.building&&pin!==d.sourcePin)groups.delete(q);}
  let entry=groups.get(k);if(!entry){entry=await index.readGroup(b.district,b.building);if(!entry?.group?.floors?.length)return null;groups.set(k,entry);while(groups.size>maxGroups)groups.delete(groups.keys().next().value);}else{groups.delete(k);groups.set(k,entry);}
  const pin=hash([d.sourcePin,entry.group.door,entry.group.originalDoorPoint,entry.group.floors.map(f=>f.placement.candidateFloorDigest)]),token=id=>sign('deficit-room:'+scope+':'+pin+':'+id);
  return {entry,pin,scope,district:b.district,building:b.building,token};
 }
 const fields=c=>({revision,district:c.district,building:c.building,pin:c.pin,scope:c.scope});
 function floor(c,n){const f=c.entry.group.floors.find(x=>x.floor===n);return f?{ok:true,floor:n,rooms:f.oldKeys.map(k=>({selector:c.token(k),label:k.split('#')[1]+'原房号'})),...auth}:null;}
 const handler=async req=>{try{const u=new URL(req.url),path=u.pathname.slice(BASE.length);if(!u.pathname.startsWith(BASE))return deny('not-found',404);
  if(req.method==='GET'&&path==='')return new Response(html(revision),{headers:{...headers,'content-type':'text/html; charset=utf-8'}});
  if(req.method==='GET'&&path==='/client.mjs')return new Response(clientSource,{headers:{...headers,'content-type':'text/javascript; charset=utf-8'}});
  if(req.method==='GET'&&path==='/district'){if(u.searchParams.get('revision')!==revision)return deny('source-changed',409);const d=await index.readDistrict(u.searchParams.get('district'));return d?json({ok:true,...d}):deny('district-unavailable',404);}
  if(req.method!=='POST'||!['/open','/floor','/compare','/review','/resume','/alternative','/rollback','/component-review','/component-withdraw'].includes(path))return deny('not-found',404);const text=await req.text();if(text.length>12000)return deny('oversized',413);const b=JSON.parse(text);
  if(path==='/open'){const c=await context(req,b);return c?json({ok:true,pin:c.pin,floors:c.entry.group.floors.map(f=>f.floor),ticket:seal(fields(c)),...auth}):deny('candidate-context-required',403);}
  const p=unseal(b.ticket);if(!p)return deny('candidate-ticket-unverified',409);const c=await context(req,p);if(!c||c.pin!==p.pin||c.scope!==p.scope)return deny('candidate-source-or-scope-changed',409);
  if(path==='/resume')return json({ok:true,pin:c.pin,floors:c.entry.group.floors.map(f=>f.floor),ticket:seal(fields(c)),...auth});
  if(path==='/floor'){const f=floor(c,b.floor);return f?json(f):deny('candidate-floor-unverified');}
  const f=c.entry.group.floors.find(x=>x.floor===b.floor),old=f?.oldKeys.find(k=>c.token(k)===b.selector);
  if(!old)return deny('candidate-old-address-unverified');
  if(path==='/alternative'||path==='/rollback'||path==='/component-review'||path==='/component-withdraw'){
   const alt=await index.alternative(c.entry,b.floor,old);if(!alt)return deny('candidate-alternative-mapping-unverified');
   const {result,mapping,svg}=alt;
   if(path==='/component-review'||path==='/component-withdraw'){
    if(result.chosen.strategy!=='required-space-rectilinear-union'||result.chosen.observedConflict!==false)return json({ok:true,status:'blocked',reason:'rectilinear-candidate-observed-conflict-or-not-union',placement:null,...auth});
    const frame=typeof rectilinearOwnerFrame==='function'?await rectilinearOwnerFrame({revision,district:c.district,building:c.building,mappingDigest:mapping.mappingDigest,components:result.chosen.union.rectangles}):rectilinearOwnerFrame;
    if(!frame||frame.mapRevision!==revision||frame.districtId!==c.district)return json({ok:true,status:'blocked',reason:'rectilinear-original-owner-frame-unavailable',placement:null,...auth});
    const q=pinRectilinearResidentialReview(result,frame);if(!q)return json({ok:true,status:'blocked',reason:'rectilinear-candidate-request-unverified',placement:null,...auth});
    if(path==='/component-review'){
     const r=await reviewRectilinearResidentialExtension(q,rectilinearOwnerReaders);
     return json({ok:true,status:r.status,reason:r.reason??null,reviewMode:r.reviewMode??null,currentRoadObservation:r.currentRoadObservation??null,currentHullObservation:r.currentHullObservation??null,reviewTicket:r.reviewDigest?seal({scope:c.scope,pin:c.pin,mappingDigest:mapping.mappingDigest,review:r}):null,placement:null,...auth});
    }
    const prior=unseal(b.componentReviewTicket);if(!prior||prior.scope!==c.scope||prior.pin!==c.pin||prior.mappingDigest!==mapping.mappingDigest)return deny('rectilinear-reviewed-receipt-unverified',409);
    const withdrawn=withdrawRectilinearResidentialReview(q,prior.review,{expectedReviewDigest:prior.review?.reviewDigest});
    return json({ok:true,status:withdrawn.status,reason:withdrawn.reason??null,rollbackReferenceOnly:withdrawn.rollbackReferenceOnly??false,placement:null,...auth});
   }
   if(path==='/rollback'){const r=unseal(b.mappingTicket);if(!r||r.scope!==c.scope||r.pin!==c.pin||r.mappingDigest!==mapping.mappingDigest||r.rollbackReferenceDigest!==mapping.rollbackReferenceDigest||r.floor!==b.floor||r.selector!==b.selector)return deny('candidate-rollback-reference-unverified',409);
    return json({ok:true,oldRoomLabel:old.split('#')[1],oldFloorKey:mapping.rollbackReference.oldFloorKey,originalDoorPoint:mapping.rollbackReference.originalDoorPoint,rollbackReferenceOnly:true,...auth});
   }
   return json({ok:true,svg,oldRoomLabel:old.split('#')[1],chosenStrategy:result.chosen.strategy,rectanglesScreened:result.rectanglesScreened,rectanglesNeighborClear:result.rectanglesNeighborClear,unionsScreened:result.unionsScreened,unionsNeighborClear:result.unionsNeighborClear,observedConflict:result.chosen.observedConflict,currentRoadObservation:result.chosen.currentRoadObservation??null,currentHullObservation:result.chosen.currentHullObservation??null,mappingDigest:mapping.mappingDigest,rollbackReferenceDigest:mapping.rollbackReferenceDigest,ownerReviewBlockedReason:result.chosen.ownerReviewBlockedReason??'land-and-complete-road-owner-review-required',mappingTicket:seal({scope:c.scope,pin:c.pin,mappingDigest:mapping.mappingDigest,rollbackReferenceDigest:mapping.rollbackReferenceDigest,floor:b.floor,selector:b.selector}),...auth});
  }
  if(b.mode==='loft'){const a=await index.loft(c.entry,b.floor,old);if(!a)return deny('original-loft-source-unverified');if(path==='/review'){const r=await reviewOriginalPrivateLoft(a.plan,loftOwnerReaders);return json({ok:true,status:r.status,reason:a.plan.reason??r.reason??null,placement:null,...auth});}return json({ok:true,mode:'loft',oldRoomLabel:old.split('#')[1],status:a.plan.status,reason:a.plan.reason??null,svg:a.svg,sourceRectangleM2:a.source.width*a.source.depth/576,requiredInteriorStoryClearM:a.plan.requiredInteriorStoryClearM,actualStoryClearHeightM:null,newPublicAddressCount:0,upperPrivateSlabM2:a.plan.upperPrivateSlabM2??null,privateUsableGroundAndLoftM2:a.plan.privateUsableGroundAndLoftM2??null,originalPrivateDoorPositionsVerified:false,originalPhysicalCoreVerified:false,placement:null,...auth});}
  if(!['studio','family2'].includes(b.mode))return deny('candidate-mode-unverified');
  const comparison=await index.compare(c.entry,b.floor,b.mode,old);if(!comparison)return deny('candidate-comparison-unverified');
  if(path==='/compare')return json({ok:true,svg:comparison.svg,oldRoomLabel:old.split('#')[1],sourceRectangleM2:comparison.original.rectangleM2,candidateGrossM2:comparison.plan.sourceRectangleM2,candidateBedPlaces:comparison.plan.mappedSleepingPlaces,originalRoomPartition:null,householdFitVerified:null,observedConflict:comparison.placement?.geometryConflicts??null,actualLandRights:null,...auth});
  const owner=await reviewResidentialOwnerPlacement(comparison.placement,ownerFrame?.mapRevision===revision?ownerFrame:{mapRevision:revision},ownerReaders);
  return json({ok:true,status:owner.status,reason:owner.reason??null,placement:null,...auth});
 }catch{return deny('candidate-read-unavailable',503);}};
 return handler;
}
