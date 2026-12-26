// Source-only exact-anchor composer. No network, deploy, or resource calls.
// Default null means OFF. Release must independently verify physical DB binding
// IDs and marker and adopt only the exact user-approved pin, never request data.
export function composeIsolatedC38ReviewPilotMain(source,immutableApproval=null){
 if(typeof source!=='string')throw Error('expected exact official main');
 if(immutableApproval!==null&&(!Object.isFrozen(immutableApproval)||immutableApproval.verified!==true||immutableApproval.physicallyDistinct!==true||immutableApproval.officialDatabaseHash===immutableApproval.isolatedDatabaseHash))throw Error('independent approved control-plane pin required');
 const pin=JSON.stringify(immutableApproval);
 const factory='let XileFormalPopulationReviewInspectionPromise;const XileFormalPopulationReviewInspection=()=>XileFormalPopulationReviewInspectionPromise??=Promise.all([import("./pop-formal-population-review-inspection-runtime.mjs"),XileFormalC38()]).then(([M,C])=>M.createFormalPopulationReviewInspection({authorize:A2,readClock:m2,c38:C,populationIndexInfo:XileFormalPop657.populationIndexInfo}));';
 const newFactory='let XileIsolatedC38ReviewPilotPromise;const XileIsolatedC38ReviewPilot=()=>XileIsolatedC38ReviewPilotPromise??=Promise.all([import("./pop-compact-review-isolated-pilot-runtime.mjs"),XileFormalC38()]).then(([M,C])=>M.createIsolatedC38ReviewPilotControl({authorize:A2,c38:C,deploymentApproval:'+pin+'}));';
 const feed='occupation-population-compact-isolated-pilot',off='if(!o.WORLD63_POP_COMPACT_ISOLATED_PILOT_SCOPE||o.WORLD63_POP_COMPACT_ISOLATED_PILOT_SCOPE==="disabled")return Response.json({ok:false,code:"not-open",isolatedOnly:true,officialWrites:0,actualEmploymentAdded:0,domainEventsAdded:0,rightsAuthority:false},{status:404,headers:{"Cache-Control":"private, no-store","Vary":"Cookie"}});try{const H=await XileIsolatedC38ReviewPilot();return await H(r,o)}catch{return Response.json({ok:false,code:"isolated-pilot-unavailable",isolatedOnly:true,officialWrites:0,actualEmploymentAdded:0,domainEventsAdded:0,rightsAuthority:false},{status:503,headers:{"Cache-Control":"private, no-store","Vary":"Cookie"}})}';
 const get='if(s&&r.method==="GET"&&i.searchParams.get("feed")==="occupation-population-review-inspection"&&i.searchParams.get("view")==="control"&&i.searchParams.getAll("feed").length===1&&i.searchParams.getAll("view").length===1&&[...i.searchParams.keys()].length===2){';
 const newGet='if(s&&r.method==="GET"&&i.searchParams.get("feed")==="'+feed+'"&&i.searchParams.get("view")==="control"&&i.searchParams.getAll("feed").length===1&&i.searchParams.getAll("view").length===1&&[...i.searchParams.keys()].length===2){'+off+'}';
 const post='const _xileOccupationFeeds=s?i.searchParams.getAll("feed"):[];';
 const newPost='if(_xileOccupationFeeds.includes("'+feed+'")){'+off+'}';
 const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('official main exact anchor mismatch');return s.replace(a,b)};
 if(source.includes('XileIsolatedC38ReviewPilotPromise')||source.includes(feed))throw Error('already composed');
 return once(once(once(source,factory,newFactory+factory),get,newGet+get),post,post+newPost)
}
