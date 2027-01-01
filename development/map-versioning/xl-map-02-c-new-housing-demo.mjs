// Isolated new housing candidate UI, source development-site IDs only.
// No client supplied rights, footprint or candidate IDs; original owner
// readers are explicitly injected, default review stays unplaced.
import {createHash,createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
import {prepareNewHousingSiteProposal,reviewNewHousingPlacement,withdrawNewHousingPlacement,renderNewHousingCandidateSvg} from './xl-map-02-c-new-housing.mjs';
import {createCandidateFloorAssetCache} from './xl-map-02-c-candidate-floor-assets.mjs';
const BASE='/xl-map-02-c-new-housing',hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const auth={candidateOnly:true,mayRegister:false,mayActivate:false,formalWriteAuthorized:false,actualOwnership:null,actualAvailable:null};
const headers={'cache-control':'no-store','content-type':'application/json; charset=utf-8','x-content-type-options':'nosniff','content-security-policy':"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src data:; connect-src 'self'; frame-ancestors 'none'"};
const json=(p,status=200)=>new Response(JSON.stringify(p),{status,headers}),deny=(reason,status=400)=>json({ok:false,reason,...auth},status);
export async function createNewHousingSiteIndex({regions,sourceSites,resolveSourceSite}={}){
 if(typeof resolveSourceSite!=='function')throw Error('source site reader required');
 const districts=new Map(regions.filter(r=>r.tier==='district').map(d=>[d.id,[]])),seen=new Set;
 for(const s of sourceSites){if(seen.has(s.id))throw Error('duplicate source site');seen.add(s.id);const o=await resolveSourceSite(s.id);if(o?.id===s.id&&districts.has(o.districtId))districts.get(o.districtId).push({id:s.id,sourcePhase:s.phase??null});}
 return {readDistrict:d=>districts.has(d)?{district:d,rows:districts.get(d).map(x=>({...x})),actualLandAvailability:null}:null,
  readSite:async(d,id)=>{if(!districts.get(d)?.some(x=>x.id===id))return null;const o=await resolveSourceSite(id);return o?.districtId===d&&o.id===id?o:null;}};
}
const html=revision=>'<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>新住宅候选设计</title><style>body{font:16px sans-serif;margin:1rem;max-width:40rem}label,button{display:block;margin:.4rem 0}select,input{max-width:100%;font:inherit}#svg{width:min(100%,36rem);height:auto;display:block}#status{white-space:pre-wrap}</style><body data-revision="'+revision.replace(/[^\w.:-]/g,'')+'"><h1>新住宅候选设计</h1><p>原建设用地止步盒不是合法地块。未核实权利、施工或正式住房分配。</p><label>区<input id="district"></label><button id="load">读取原建设点</button><label>原建设点<select id="site"></select></label><label>设计<select id="profile"></select></label><button id="plan">形成未放置方案</button><label>层<select id="floor"></select></label><button id="preview">预览楼层</button><img id="svg" alt="住宅候选平面"><button id="review">请求候选地块审核</button><button id="withdraw">撤回候选位置</button><pre id="status" role="status"></pre><script type="module" src="'+BASE+'/client.mjs"></script></body></html>';
export function createNewHousingDemoHandler({revision,index,designs,authorize,ownerReaders={},qualificationService=null,clientSource,secret=randomBytes(32)}={}){
 if(typeof revision!=='string'||typeof index?.readDistrict!=='function'||typeof index?.readSite!=='function'||!Array.isArray(designs)||typeof authorize!=='function'||typeof clientSource!=='string'||!Buffer.isBuffer(secret)||secret.length<32)throw Error('new housing isolated demo dependencies required');
 const byProfile=new Map(designs.map(x=>[x.profile,x])),assets=createCandidateFloorAssetCache({maxResident:8});
 const h=s=>createHmac('sha256',secret).update(s).digest('base64url'),seal=v=>{const b=Buffer.from(JSON.stringify(v)).toString('base64url');return b+'.'+h(b);},unseal=r=>{try{if(typeof r!=='string'||r.length>12000)return null;const [b,s,z]=r.split('.'),a=Buffer.from(s??''),c=Buffer.from(h(b));return !z&&a.length===c.length&&timingSafeEqual(a,c)?JSON.parse(Buffer.from(b,'base64url').toString()):null;}catch{return null;}};
 async function prepare(request,b){
  if(b.revision!==revision||typeof b.district!=='string'||!/^road-\d+$/.test(b.site??'')||!byProfile.has(b.profile))return null;
  const p=await authorize(request,{revision,district:b.district,site:b.site,profile:b.profile});if(p?.allowed!==true||typeof p.scope!=='string'||!p.scope)return null;
  const source=await index.readSite(b.district,b.site);if(!source)return null;
  const proposal=prepareNewHousingSiteProposal(source,byProfile.get(b.profile),{requestId:b.requestId}),scope=h('housing-site-scope:'+p.scope);
  if(!proposal.proposalDigest)return null;let qualification=null;if(qualificationService){qualification=await qualificationService.qualify(proposal.design);if(!qualification?.qualificationDigest||qualification.designDigest!==proposal.design.designDigest)return null;}return {proposal,scope,qualification};
 }
 function planTicket(c){const p=c.proposal;return seal({scope:c.scope,revision,district:p.districtId,site:p.sourceSiteId,profile:p.design.profile,requestId:p.requestId,proposalDigest:p.proposalDigest,qualificationDigest:c.qualification?.qualificationDigest??null});}
 function output(c){const p=c.proposal,d=p.design;return {ok:true,status:p.status,proposalDigest:p.proposalDigest,ticket:planTicket(c),profile:d.profile,availableProfiles:[...byProfile.keys()],floors:d.floors.map(f=>f.floor),grossM2:d.grossM2,candidateHouseholds:d.candidateHouseholds,candidateBedPlaces:d.candidateBedPlaces,clearQualification:c.qualification?{qualificationDigest:c.qualification.qualificationDigest,qualifiedReferenceHouseholds:c.qualification.qualifiedReferenceHouseholds,qualifiedReferenceBedPlaces:c.qualification.qualifiedReferenceBedPlaces,unknownReferenceHouseholds:c.qualification.unknownReferenceHouseholds,shortfallReferenceHouseholds:c.qualification.shortfallReferenceHouseholds,completeReferenceQualification:c.qualification.completeReferenceQualification}:null,stopBoxFitHint:p.stopBoxFitHint,stopBoxIsCadastralParcel:false,placement:null,...auth};}
 const handler=async request=>{try{
  const u=new URL(request.url),path=u.pathname.slice(BASE.length);if(!u.pathname.startsWith(BASE))return deny('not-found',404);
  if(request.method==='GET'&&path==='')return new Response(html(revision),{headers:{...headers,'content-type':'text/html; charset=utf-8'}});
  if(request.method==='GET'&&path==='/client.mjs')return new Response(clientSource,{headers:{...headers,'content-type':'text/javascript; charset=utf-8'}});
  if(request.method==='GET'&&path==='/district'){if(u.searchParams.get('revision')!==revision)return deny('source-changed',409);const d=await index.readDistrict(u.searchParams.get('district'));return d?json({ok:true,...d,profiles:[...byProfile.keys()],...auth}):deny('district-unavailable',404);}
  if(request.method!=='POST'||!['/plan','/resume','/floor','/review','/withdraw'].includes(path))return deny('not-found',404);
  const text=await request.text();if(text.length>16000)return deny('oversized',413);const b=JSON.parse(text);
  if(path==='/plan'){const c=await prepare(request,b);return c?json(output(c)):deny('candidate-owner-context-required',403);}
  const prior=unseal(b.ticket);if(!prior||prior.revision!==revision)return deny('candidate-plan-receipt-unverified',409);
  const c=await prepare(request,prior);if(!c||c.scope!==prior.scope||c.proposal.proposalDigest!==prior.proposalDigest||(c.qualification?.qualificationDigest??null)!==(prior.qualificationDigest??null))return deny('candidate-source-or-scope-changed',409);
  if(path==='/resume')return json(output(c));
  if(path==='/floor'){
   if(!c.proposal.design.floors.some(f=>f.floor===b.floor))return deny('candidate-floor-unverified');
   const a=await assets.read({scopeDigest:c.scope,sourcePinDigest:hash([c.proposal.proposalDigest,revision,c.qualification?.qualificationDigest??null]),building:c.proposal.sourceSiteId,floor:b.floor,ifAssetDigest:b.ifAssetDigest},()=>typeof qualificationService?.renderFloor==='function'?qualificationService.renderFloor(c.proposal.design,b.floor):renderNewHousingCandidateSvg(c.proposal.design,b.floor));
   return a?json({ok:true,floor:b.floor,...a,...auth}):deny('candidate-preview-unavailable',404);
  }
  if(path==='/review'){
   const result=qualificationService?await qualificationService.review(c.proposal,c.qualification,ownerReaders):await reviewNewHousingPlacement(c.proposal,ownerReaders),legacy=result.originalReferencePlacement??result;
   return json({ok:true,status:result.status,reason:result.reason??null,placement:legacy.placement??null,reviewTicket:legacy.reviewDigest?seal({scope:c.scope,proposalDigest:c.proposal.proposalDigest,qualificationDigest:c.qualification?.qualificationDigest??null,review:legacy}):null,clearQualifiedReview:result.status==='qualified-candidate-placement-reviewed-only',...auth});
  }
  const v=unseal(b.reviewTicket);if(!v||v.scope!==c.scope||v.proposalDigest!==c.proposal.proposalDigest||(v.qualificationDigest??null)!==(c.qualification?.qualificationDigest??null))return deny('candidate-review-receipt-unverified',409);
  const result=withdrawNewHousingPlacement(c.proposal,v.review,{expectedReviewDigest:v.review?.reviewDigest});
  return json({ok:true,status:result.status,reason:result.reason??null,placement:null,...auth});
 }catch{return deny('candidate-read-unavailable',503);}};
 handler.metrics=()=>assets.metrics();return handler;
}
