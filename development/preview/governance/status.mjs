// Protected preview router, never compiled into the production Pages bundle.
export function buildPreviewGovernance({fixture,readCertificate}){
 if(!/^qa-preview-\d{13}$/.test(fixture?.id??'')||typeof readCertificate!=='function')throw Error('invalid synthetic governance configuration');
 const respond=(response,status=200)=>Response.json(response,{status,headers:{'cache-control':'private, no-store','X-Content-Type-Options':'nosniff'}});
 return async function previewGovernance(request,env){
  const url=new URL(request.url);
  if(url.pathname!=='/api/preview-governance/status')return null;
  if(request.method!=='GET')return respond({error:'read-only'},405);
  const id=url.searchParams.get('id')??fixture.id;
  if(id!==fixture.id||[...url.searchParams.keys()].some(k=>k!=='id')||url.searchParams.getAll('id').length>1)
    return respond({error:'not-found'},404);
  if(env.XILE_PREVIEW_MODE!=='isolated-preview-only'||!env.XILE_ELECTION_DB?.prepare)
    return respond({error:'sandbox-not-ready'},503);
  try{
   const certified=await readCertificate(env.XILE_ELECTION_DB,id);
   if(!certified||certified.id!==id||certified.state!=='certified')return respond({error:'no-verified-result'},404);
   const {rule,closedAt,certifiedAt,player,politicalNpc,combined,outcome}=certified;
   return respond({scope:'test',phase:'certified',id,rule,closedAt,certifiedAt,player,politicalNpc,combined,outcome});
  }catch{return respond({error:'certification-unavailable'},503);}
 };
}
