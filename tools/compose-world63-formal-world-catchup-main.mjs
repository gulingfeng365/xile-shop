// Exact source-only reversible composer. Caller must independently verify the
// CURRENT deployed default-OFF version, all original modules/bindings and no
// active approved bulk/other formal scope. Never compose a historical ON main.
export const catchupAuxSha='5eab3e264db43bcf1d137d8e37597b4cf77786007685611785e35b3b09d940f3';
// The HTML-only candidate preserves the same route and host injection.
export const catchupOwnerHtmlAuxSha='3c8c7b0b939972a7a11649ca695e8beb13203fab752f799df004d0ee41336e90';
export const catchupAuxName='pop-formal-world-catchup-runtime.mjs';
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
export async function composeFormalWorldCatchupMain(main,aux,{verifiedClosedMainSha,verifiedDefaultOff,includeScheduled=true}={}){
 const actualAuxSha=await sha(aux);
 if(verifiedDefaultOff!==true||!/^[0-9a-f]{64}$/.test(verifiedClosedMainSha)||await sha(main)!==verifiedClosedMainSha||![catchupAuxSha,catchupOwnerHtmlAuxSha].includes(actualAuxSha))throw Error('exact verified closed live baseline and candidate auxiliary required');
 const anchors=['function qc(e){','if(i.pathname==="/api/world/world63/society/formal-entry-employer"||i.pathname==="/api/world/world63/society/formal-entry-employer/control")','uS=qc(fp);export{uS as default};'];
 const host='let XileFormalWorldCatchupPromise;const XileFormalWorldCatchup=()=>XileFormalWorldCatchupPromise??=import("./'+catchupAuxName+'").then(M=>M.createFormalWorldCatchupRuntime({authorize:A2,readClock:m2,readState:d2,writeState:F8,validWorld63:R2,advance:(s,t,o,c)=>ic(s,t,o,c?.formalWorld63===true),beginWorld63LifeCommit:_xileLifeGrowth597.beginWorld63LifeCommit,finishWorld63LifeCommit:_xileLifeGrowth597.finishWorld63LifeCommit,shiftMs:F}));\n';
 const route='if(i.pathname==="/api/world/world63/society/formal-world-catchup/control"){if(o.WORLD63_FORMAL_CATCHUP_MODE!=="owner-approved-formal-world-catchup-v1")return Response.json({error:"not-open"},{status:404,headers:{"Cache-Control":"private, no-store","Vary":"Cookie"}});try{return await(await XileFormalWorldCatchup()).fetch(r,o)}catch{return Response.json({error:"catchup-control-unavailable"},{status:503,headers:{"Cache-Control":"private, no-store","Vary":"Cookie"}})}}';
 const scheduled='uS.scheduled=async(e,o)=>{if(o?.WORLD63_OWNER_ROLLOUT==="owner-approved-v1"&&o.WORLD63_FORMAL_CATCHUP_MODE==="owner-approved-formal-world-catchup-scheduled-v1"){const result=await(await XileFormalWorldCatchup()).scheduled(o);if(!result?.ok)throw Error("formal-catchup-"+(result?.code??"unavailable"));}};';
 if(main.includes('XileFormalWorldCatchup')||anchors.some(x=>main.split(x).length!==2)||!main.includes('function ic(e,t,n,formalMfg=false)')||!main.includes('F=4*36e5')||!main.includes('_xileLifeGrowth597.finishWorld63LifeCommit'))throw Error('actual formal engine anchors changed');
 let n=main.replace(anchors[0],host+anchors[0]).replace(anchors[1],route+anchors[1]);if(includeScheduled)n=n.replace(anchors[2],'uS=qc(fp);'+scheduled+'export{uS as default};');
 const rollback=n.replace(host,'').replace(route,'').replace(includeScheduled?scheduled:'','');if(rollback!==main)throw Error('not exact reversible');
 return {main:n,mainSha:await sha(n),auxiliaryName:catchupAuxName,auxiliarySha:actualAuxSha,priorMainSha:verifiedClosedMainSha,priorMainBytes:new TextEncoder().encode(main).length,defaultOff:true,scheduledInterfaceAdded:includeScheduled,cronConfigurationChanged:false};
}
