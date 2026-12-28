// Isolated community candidate viewer; no source map/owner state is changed.
import {createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
import {measureCandidateCommunityPlanning} from './xl-map-02-c-community-metrics.mjs';
import {prepareNewCommunityProposal,reviewNewCommunityPlacement,withdrawNewCommunityPlacement,renderNewCommunitySvg} from './xl-map-02-c-new-community.mjs';
const BASE='/xl-map-02-c-new-community',auth={candidateOnly:true,mayActivate:false,formalWriteAuthorized:false,actualAvailable:null,actualOwnership:null};
const headers={'cache-control':'no-store','content-type':'application/json; charset=utf-8','x-content-type-options':'nosniff','content-security-policy':"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src data:; connect-src 'self'; frame-ancestors 'none'"};
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers}),deny=(reason,status=400)=>json({ok:false,reason,...auth},status);
const html=revision=>'<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>社区候选设计</title><style>body{font:16px sans-serif;margin:1rem;max-width:44rem}label,button{display:block;margin:.4rem 0}input,select{max-width:100%;font:inherit}#svg{width:min(100%,42rem);height:auto;display:block}#status,#metrics{white-space:pre-wrap;overflow-wrap:anywhere}</style><body data-revision="'+revision.replace(/[^\w.:-]/g,'')+'"><h1>社区候选设计</h1><p>原建设点止步盒不是法定地块；多个楼栋、院落、公区和消防通道均需独立候选审查。</p><label>区<input id="district"></label><button id="load">读取原建设点</button><label>原建设点<select id="site"></select></label><label>楼栋一<select id="p1"></select></label><label>楼栋二<select id="p2"></select></label><button id="plan">形成社区未放置方案</button><img id="svg" alt="社区候选图"><button id="review">请求社区候选审核</button><button id="withdraw">撤回候选位置</button><pre id="metrics" aria-label="候选面积与指标比较"></pre><pre id="status" role="status"></pre><script type="module" src="'+BASE+'/client.mjs"></script></body></html>';
export function createNewCommunityDemoHandler({revision,index,designs,authorize,ownerReaders={},clientSource,secret=randomBytes(32)}={}){
 if(typeof revision!=='string'||typeof index?.readDistrict!=='function'||typeof index?.readSite!=='function'||!Array.isArray(designs)||typeof authorize!=='function'||typeof clientSource!=='string'||!Buffer.isBuffer(secret)||secret.length<32)throw Error('community demo dependencies required');
 const profiles=new Map(designs.map(d=>[d.profile,d])),sign=s=>createHmac('sha256',secret).update(s).digest('base64url'),seal=v=>{const b=Buffer.from(JSON.stringify(v)).toString('base64url');return b+'.'+sign(b);},unseal=r=>{try{if(typeof r!=='string'||r.length>18000)return null;const [b,s,z]=r.split('.'),x=Buffer.from(s??''),y=Buffer.from(sign(b));return !z&&x.length===y.length&&timingSafeEqual(x,y)?JSON.parse(Buffer.from(b,'base64url').toString()):null;}catch{return null;}};
 async function prepare(req,b){if(b.revision!==revision||typeof b.district!=='string'||!/^road-\d+$/.test(b.site??'')||!Array.isArray(b.profiles)||b.profiles.length<2||b.profiles.length>8||b.profiles.some(x=>!profiles.has(x)))return null;
  const a=await authorize(req,{revision,district:b.district,site:b.site});if(a?.allowed!==true||typeof a.scope!=='string'||!a.scope)return null;
  const src=await index.readSite(b.district,b.site);if(!src)return null;
  const p=prepareNewCommunityProposal(src,b.profiles.map(x=>profiles.get(x)),{requestId:b.requestId});
  return p.proposalDigest?{p,scope:sign('community-scope:'+a.scope)}:null;
 }
 function output(c){const p=c.p;return {ok:true,status:p.status,proposalDigest:p.proposalDigest,profiles:p.buildings.map(b=>b.design.profile),candidateBuildings:p.buildings.length,candidateHouseholds:p.candidateHouseholds,candidateBeds:p.candidateBedPlaces,candidateGrossM2:p.candidateBuildingGrossM2,metrics:measureCandidateCommunityPlanning(p),svg:renderNewCommunitySvg(p),ticket:seal({revision,scope:c.scope,district:p.districtId,site:p.sourceSiteId,profiles:p.buildings.map(b=>b.design.profile),requestId:p.requestId,proposalDigest:p.proposalDigest}),placement:null,...auth};}
 return async req=>{try{const u=new URL(req.url),path=u.pathname.slice(BASE.length);if(!u.pathname.startsWith(BASE))return deny('not-found',404);
  if(req.method==='GET'&&path==='')return new Response(html(revision),{headers:{...headers,'content-type':'text/html; charset=utf-8'}});
  if(req.method==='GET'&&path==='/client.mjs')return new Response(clientSource,{headers:{...headers,'content-type':'text/javascript; charset=utf-8'}});
  if(req.method==='GET'&&path==='/district'){if(u.searchParams.get('revision')!==revision)return deny('source-changed',409);const d=await index.readDistrict(u.searchParams.get('district'));return d?json({ok:true,...d,profiles:[...profiles.keys()],...auth}):deny('district-unavailable',404);}
  if(req.method!=='POST'||!['/plan','/resume','/review','/withdraw'].includes(path))return deny('not-found',404);
  const text=await req.text();if(text.length>22000)return deny('oversized',413);const b=JSON.parse(text);
  if(path==='/plan'){const c=await prepare(req,b);return c?json(output(c)):deny('candidate-owner-context-required',403);}
  const prior=unseal(b.ticket);if(!prior)return deny('candidate-community-plan-unverified',409);const c=await prepare(req,prior);
  if(!c||c.scope!==prior.scope||c.p.proposalDigest!==prior.proposalDigest)return deny('candidate-community-source-or-scope-changed',409);
  if(path==='/resume')return json(output(c));
  if(path==='/review'){const r=await reviewNewCommunityPlacement(c.p,ownerReaders);return json({ok:true,status:r.status,reason:r.reason??null,placement:r.placement??null,metrics:measureCandidateCommunityPlanning(c.p,r.reviewDigest?r:null),svg:r.reviewDigest?renderNewCommunitySvg(c.p,r):renderNewCommunitySvg(c.p),reviewTicket:r.reviewDigest?seal({scope:c.scope,proposalDigest:c.p.proposalDigest,review:r}):null,...auth});}
  const priorReview=unseal(b.reviewTicket);if(!priorReview||priorReview.scope!==c.scope||priorReview.proposalDigest!==c.p.proposalDigest)return deny('candidate-community-review-receipt-unverified',409);
  const r=withdrawNewCommunityPlacement(c.p,priorReview.review,{expectedReviewDigest:priorReview.review.reviewDigest});return json({ok:true,status:r.status,placement:null,metrics:measureCandidateCommunityPlanning(c.p),svg:renderNewCommunitySvg(c.p),...auth});
 }catch{return deny('candidate-community-read-unavailable',503);}};
}
