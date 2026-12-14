import {officialOwnerDraftLanding} from './official-owner-draft-landing.mjs';
import {forwardOwnerDraftOnly} from './official-national-service.mjs';
// Pages gateway over the quarantined legacy bundle. It does not create or
// authorize an election itself and never sends a reserved request to legacy.
const origin='https://xn--fjqs1p.shop', list='/api/elections', legacyPublish=list+'/referendum';
const draft='/api/admin/governance/referendums/drafts';
const namespace=/^\/api\/(?:admin\/)?governance\/referendums\/c38-ref-/;
const scoped=/^\/api\/(?:admin\/)?governance\/referendums\/c38-ref-[A-Za-z0-9_-]{1,54}\/(?:ballot|publish|revoke|result|progress|review|approve)$/;
const respond=(status,error)=>Response.json({error},{status,headers:{'cache-control':'private,no-store','x-content-type-options':'nosniff'}});
export function createOfficialPagesDispatch({legacyFetch,buildNationalRoute}={}){
 if(typeof legacyFetch!=='function'||typeof buildNationalRoute!=='function')throw Error('national-pages:adapter');
 return async function dispatch(request,env,context){
  const {origin:host,pathname:path,search}=new URL(request.url);
  const reserved=path===draft||namespace.test(path);
  const listing=path===list&&request.method==='GET';
  const active=env?.XILE_C38_PUBLIC_RELEASE==='enabled';
  const unavailable=()=>respond(503,'verified-election-unavailable');
  const legacy=r=>legacyFetch(r,env,context);
  if(path==='/c38-draft'&&host===origin&&!search&&env?.XILE_C38_DRAFT_ONLY==='enabled')return officialOwnerDraftLanding(request,active);
  if(path===draft&&!active&&env?.XILE_C38_DRAFT_ONLY==='enabled')return forwardOwnerDraftOnly(request,env);
  if(reserved&&(!active||host!==origin||search))return unavailable();
  if(reserved&&path!==draft&&!scoped.test(path))return respond(404,'route-not-found');
  if(active&&path===legacyPublish&&request.method==='POST')return respond(410,'use-national-approval');
  if(!reserved&&(!active||!listing||host!==origin||search))return legacy(request);
  try{
   // Fresh exact environment and no production route cache across deployments.
   const route=await buildNationalRoute({env,context,legacyEndpoint:legacy});
   if(typeof route!=='function')return reserved?unavailable():legacy(request);
   const response=await route(request);
   return response instanceof Response?response:reserved?unavailable():legacy(request);
  }catch{return reserved?unavailable():legacy(request);}
 };
}
