// Expose only published, non-revoked new referendums whose public progress is live.
const id=/^c38-ref-[A-Za-z0-9_-]{1,54}$/;
const hash=/^[a-f0-9]{64}$/;
const phases=new Set(['scheduled','open','awaiting-close','counting','counted-awaiting-certification','certified']);
const query=`SELECT e.id,e.registry,e.commitment,a.plan_digest,w.manifest_digest,w.manifest_json
 FROM xile_new_referendum e JOIN xile_ref_publication_approval a ON a.election_id=e.id
 JOIN xile_ref_publication_seal s ON s.election_id=e.id AND s.plan_digest=a.plan_digest
 JOIN xile_ref_npc_v2_authority w ON w.contest_id=e.id
 LEFT JOIN xile_ref_publication_revoked r ON r.election_id=e.id
 LEFT JOIN xile_ref_npc_v2_authority_revoked z ON z.contest_id=e.id
 WHERE r.election_id IS NULL AND z.contest_id IS NULL
 ORDER BY e.end_ms DESC,e.id LIMIT 3`;
export function createOfficialAnnouncementDirectory({db,isReleaseEnabled,verifyPublishedTitle,readProgress}={}){
 if(typeof db?.prepare!=='function'||![isReleaseEnabled,verifyPublishedTitle,readProgress].every(x=>typeof x==='function'))throw Error('official-directory:unconfigured');
 return async function(){
  if(await isReleaseEnabled()!==true)return [];
  const d=typeof db.withSession==='function'?db.withSession('first-primary'):db;
  const response=await d.prepare(query).all();
  if(!Array.isArray(response?.results)||response.results.length>3)throw Error('official-directory:unavailable');
  const seen=new Set(), items=[];
  for(const x of response.results){
   if(!id.test(x?.id??'')||seen.has(x.id)||![x.registry,x.commitment,x.plan_digest,x.manifest_digest].every(k=>typeof k==='string'&&hash.test(k))
     ||typeof x.manifest_json!=='string'||x.manifest_json.length>16000)continue;
   seen.add(x.id);
   try{
    const [proof,progress]=await Promise.all([verifyPublishedTitle({id:x.id,registry:x.registry,commitment:x.commitment,
     planDigest:x.plan_digest,manifestDigest:x.manifest_digest,manifestJson:x.manifest_json}),readProgress(x.id)]);
    const title=proof?.title;
    if(proof?.verified!==true||proof.id!==x.id||proof.registry!==x.registry||proof.manifestDigest!==x.manifest_digest
      ||proof.planDigest!==x.plan_digest||typeof title!=='string'||!title.trim()||title.length>150
      ||/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(title)||progress?.source!=='official'||progress?.available!==true
      ||progress.id!==x.id||!phases.has(progress.phase)||(progress.phase==='certified'&&progress.certificationVerified!==true))continue;
    items.push({id:x.id,title});
   }catch{/* A bad or unavailable contest cannot fall through to an old public entry. */}
  }
  return items;
 };
}
export function attachOfficialAnnouncements({legacyEndpoint,list}={}){
 if(typeof legacyEndpoint!=='function'||typeof list!=='function')throw Error('official-directory:invalid-wrapper');
 return async function(request,...args){
  const response=await legacyEndpoint(request,...args),u=new URL(request.url);
  if(u.pathname!=='/api/elections'||request.method!=='GET'||response?.status!==200
   ||!response.headers.get('content-type')?.toLowerCase().includes('application/json'))return response;
  try{
   const [body,entries]=await Promise.all([response.clone().json(),list()]);
   if(!body||!Array.isArray(body.elections)||!Array.isArray(entries)||entries.length===0)return response;
   const headers=new Headers(response.headers);
   headers.delete('content-length');headers.delete('etag');headers.delete('content-encoding');
   headers.set('cache-control','private, no-store');
   return Response.json({...body,officialReferendums:entries},{status:200,headers});
  }catch{return response;}
 };
}
