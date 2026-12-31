// Builds STATIC Cloudflare execute code, not a Worker, route or dynamic code
// evaluator. Requires exact public R797/#1206 source maps, verified hashes.
// The returned code must only run under approved one-time owner read scope.
// Caller never prints raw rows or code containing any production row.
const oldPin='5715b38922dab82f2e61c9579ccdab21ec47c655aea6134021692647fea93748',nextPin='0210e8a40712bdd3a3a388cc4d9faf09918ff2300c3ac9d4dedf5100888f8570';
const pHash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
const closure=(s,name)=>{
 const a=s.indexOf('async function j2(t){'),b=s.indexOf('function y1(t,e)',a);
 if(a<1||b<a||s.split('async function j2(t){').length!==2||s.split('function y1(t,e)').length!==2)throw Error('map prefix boundary drift');
 const prefix=s.slice(0,b);if(prefix.includes('import(')||prefix.includes('export{'))throw Error('unexpected module prefix');
 return 'const '+name+'=(()=>{'+prefix+'\nreturn {sceneMap:j2,blocker:m4,pedestrianRoadPlace:o4}})();';
};
async function preflightReadOnly(expectedWorldVersion,oldMap,newMap){
 // All query rows remain inside this authorized connector execution. Never
 // emit any raw coordinate, identity, receipt, hash or error text.
 const expectedVersion="261978f8-07f0-49a1-a25f-e3ca23f9e348",expectedDep="be13a05e-4138-4693-bbb7-be38f0532580";
 const p='/accounts/'+accountId+'/workers/scripts/xile-world63-official';
 const read=path=>cloudflare.request({method:'GET',path});
 const closed=reason=>({ok:false,reason,writes:0,authorizesAnyMotion:false});
 const fence=async()=>{
  const d=(await read(p+'/deployments')).result?.deployments?.[0],v=(await read(p+'/versions')).result?.items?.[0]?.id,st=(await read(p+'/settings')).result,b=(st?.bindings??[]).filter(x=>x.name==='XILE_DB'&&x.type==='d1'),db=b.length===1?(b[0].id??b[0].database_id):null;
  const bindings=st?.bindings??[],active=bindings.filter(x=>x.name==='WORLD63_FORMAL_ENCOUNTER_ACTIVE'&&x.type==='plain_text'),sc=bindings.filter(x=>x.name==='WORLD63_FORMAL_ENCOUNTER_SCOPE'&&x.type==='plain_text');
  if(d?.id!==expectedDep||d.versions?.length!==1||d.versions[0].percentage!==100||d.versions[0].version_id!==v||v!==expectedVersion||typeof db!=='string'||db.length<1||active.length!==1||active[0].text!=='owner-approved-formal-encounter-v1'||sc.length!==1||typeof sc[0].text!=='string')return null;
  let scope;try{scope=JSON.parse(sc[0].text)}catch{return null}
  const keys=['approvalId','uid','cid','generation','epochId','epochAt','anchorPosition','topologyHash','targetOrdinal'],id=x=>typeof x==='string'&&x.length>0&&x.length<=128,N=x=>Number.isSafeInteger(x)&&x>=0;
  if(!scope||typeof scope!=='object'||Array.isArray(scope)||Object.keys(scope).length!==keys.length||!keys.every(k=>Object.hasOwn(scope,k))||![scope.approvalId,scope.uid,scope.cid,scope.epochId].every(id)||!N(scope.generation)||scope.generation<1||!N(scope.epochAt)||!Array.isArray(scope.anchorPosition)||scope.anchorPosition.length!==2||!scope.anchorPosition.every(Number.isSafeInteger)||!/^[a-f0-9]{64}$/.test(scope.topologyHash)||!N(scope.targetOrdinal)||scope.targetOrdinal<1||scope.targetOrdinal>25000000)return null;
  return {dep:d.id,v,db,scope,scopeRaw:sc[0].text};
 };
 try{
  if(!Number.isSafeInteger(expectedWorldVersion)||expectedWorldVersion<1)return closed('expected-occupancy-frame-required');
  const start=await fence();if(!start)return closed('version-or-binding-drift');
  const query=async (sql,params=[])=>{const r=await cloudflare.request({method:'POST',path:'/accounts/'+accountId+'/d1/database/'+start.db+'/query',body:{sql,params}}),z=Array.isArray(r.result)?r.result:[r.result];if(z.length!==1||z[0]?.success!==true||!Array.isArray(z[0].results))throw Error('query incomplete');return z[0].results;};
  const ep="SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND delta=0 AND command='initial-national-world' AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1";
  const fronts="(SELECT json_group_array(json_object('firm',CAST(f.entity_id AS INTEGER),'city',json_extract(f.body,'$.city'),'sector',json_extract(f.body,'$.sector'),'name',json_extract(f.body,'$.name'),'form',json_extract(f.body,'$.form'),'open',json_extract(f.body,'$.open'),'sealed',json_extract(f.body,'$.sealed'),'sites',json(json_extract(f.body,'$.sites')))) FROM society_entities f WHERE f.kind='firms' AND json_type(f.body,'$.sites')='array' AND json_array_length(f.body,'$.sites')>0)";
  const snapshot="WITH ep AS ("+ep+"), head_count AS (SELECT count(*) n FROM world63_formal_motion_heads h JOIN ep ON h.epoch_id=ep.request_id AND h.epoch_at=ep.world_ms), checked AS (SELECT h.subject_kind kind,h.x,h.y,h.seq,h.world_version worldVersion,h.world_ms worldMs,h.real_ms realMs,h.topology_hash legacyHash, CASE WHEN (h.subject_kind='player' AND h.subject_key=? AND h.cid=? AND h.generation=?) OR (h.subject_kind='generated-npc' AND h.subject_key=? AND h.generation=1) THEN 1 ELSE 0 END originalScopeMatched, CASE WHEN r.request_id=h.last_request AND r.cid=h.cid AND r.generation=h.generation AND r.expected_seq+1=h.seq AND r.x=h.x AND r.y=h.y AND r.topology_hash=h.topology_hash AND r.world_version=h.world_version AND r.world_ms=h.world_ms AND r.real_ms=h.real_ms AND length(r.payload_hash)=64 AND r.payload_hash NOT GLOB '*[^0-9a-f]*' THEN 1 ELSE 0 END priorMatched, CASE WHEN h.subject_kind='player' AND u.id IS NOT NULL AND p.entity_id IS NOT NULL AND json_type(p.body,'$.cid')='text' AND json_type(p.body,'$.generation')='integer' AND COALESCE(json_extract(p.body,'$.deceased'),0)=0 AND COALESCE(json_extract(p.body,'$.suspended'),0)=0 AND COALESCE(json_extract(p.body,'$.lifeStatus'),'')<>'deceased' AND COALESCE(json_extract(p.body,'$.incident.stage'),'') NOT IN ('dead','driving','intercept') AND COALESCE(json_extract(p.body,'$.armory.case.stage'),'') NOT IN ('custody','criminalHold','sentence') AND COALESCE(json_type(p.body,'$.tram'),'null') IN ('null','false') AND COALESCE(json_type(p.body,'$.railJourney'),'null') IN ('null','false') AND COALESCE(json_type(p.body,'$.metro2Journey'),'null') IN ('null','false') AND COALESCE(json_type(p.body,'$.highwayJourney'),'null') IN ('null','false') AND COALESCE(json_type(p.body,'$.ride'),'null') IN ('null','false') THEN 1 ELSE 0 END identityEligible FROM world63_formal_motion_heads h JOIN ep ON h.epoch_id=ep.request_id AND h.epoch_at=ep.world_ms CROSS JOIN head_count LEFT JOIN world63_formal_motion_receipts r ON (r.epoch_id,r.epoch_at,r.subject_kind,r.subject_key,r.request_id)=(h.epoch_id,h.epoch_at,h.subject_kind,h.subject_key,h.last_request) LEFT JOIN users u ON h.subject_kind='player' AND u.id=h.subject_key LEFT JOIN society_entities p ON p.kind='people' AND p.entity_id=u.id AND json_extract(p.body,'$.cid')=h.cid AND json_extract(p.body,'$.generation')=h.generation WHERE head_count.n=2 ORDER BY h.subject_kind,h.subject_key LIMIT 3) SELECT w.version,json_extract(w.body,'$.now') processedMs,ep.request_id epochId,ep.world_ms epochAt,json_extract(w.body,'$.works') works,json_type(w.body,'$.works') worksType,json_extract(w.body,'$.development') development,json_type(w.body,'$.development') developmentType,"+fronts+" fronts,head_count.n headCount,CASE WHEN head_count.n=2 THEN (SELECT json_group_array(json_object('kind',kind,'x',x,'y',y,'seq',seq,'worldVersion',worldVersion,'worldMs',worldMs,'realMs',realMs,'legacyHash',legacyHash,'priorMatched',priorMatched,'originalScopeMatched',originalScopeMatched,'identityEligible',identityEligible)) FROM checked) ELSE NULL END headRows FROM society_world w CROSS JOIN ep CROSS JOIN head_count WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2";
  const bound=[start.scope.uid,start.scope.cid,start.scope.generation,String(start.scope.targetOrdinal)];const rows=await query(snapshot,bound),g=rows[0];
  if(rows.length!==1||g.version!==expectedWorldVersion)return closed('occupancy-world-frame-changed');
  if(g.headCount!==2||typeof g.headRows!=='string')return closed('two-head-bound-changed');
  const h=JSON.parse(g.headRows);
  if(h.length!==2||h.filter(x=>x.kind==='player').length!==1||h.filter(x=>x.kind==='generated-npc').length!==1)return closed('head-kinds-changed');
  const [a,b]=await Promise.all([oldMap.sceneMap(g),newMap.sceneMap(g)]);if(!a||!b)return closed('authoritative-geometry-unverified');
  const stable=x=>Array.isArray(x)?x.map(stable):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
  const [e,o,w,d,f]=JSON.parse(a.raw);
  const legacy=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(stable(['formal-motion-topology-v1',e,o,w,d,[...f].sort((u,v)=>u.firm-v.firm)]))))),x=>x.toString(16).padStart(2,'0')).join('');
  if(a.raw!==b.raw)return closed('dynamic-context-different');if(start.scope.epochId!==g.epochId||start.scope.epochAt!==g.epochAt||start.scope.topologyHash!==legacy)return closed('original-approved-scope-stale');
  const legal=(s,m,x)=>{try{if(!Number.isSafeInteger(x.x)||!Number.isSafeInteger(x.y))return 'Unknown';const t=m.map.at(x.x,x.y);if(!t)return 'Unknown';return !t.lake&&!t.water&&!t.network?.tunnel&&!s.blocker('street',x.x,x.y,m.map,true)&&s.pedestrianRoadPlace(t,x.x,x.y)!=='road'?'Legal':'Illegal'}catch{return 'Unknown'}};
  const z=()=>({total:0,priorProofMatched:0,legacyHashMatched:0,originalScopeMatched:0,oldLegal:0,oldIllegal:0,oldUnknown:0,newLegal:0,newIllegal:0,newUnknown:0,bothLegal:0,identityEligible:0});
  const players=z(),generatedNpc=z();for(const x of h){const q=x.kind==='player'?players:generatedNpc;q.total++;q.priorProofMatched+=x.priorMatched===1?1:0;q.originalScopeMatched+=x.originalScopeMatched===1?1:0;q.legacyHashMatched+=x.legacyHash===legacy?1:0;q.identityEligible+=x.identityEligible===1?1:0;const u=legal(oldMap,a,x),v=legal(newMap,b,x);q['old'+u]++;q['new'+v]++;if(u==='Legal'&&v==='Legal')q.bothLegal++;}
  const gt=await query("SELECT count(*) n FROM sqlite_schema WHERE type='table' AND name IN ('world63_formal_routine_motion_grant_v1','world63_formal_routine_motion_revocation_v1')");
  const after=await query(snapshot,bound),finish=await fence();
  if(after.length!==1||JSON.stringify(after[0])!==JSON.stringify(g)||!finish||JSON.stringify(start)!==JSON.stringify(finish))return closed('snapshot-or-version-changed');
  return {ok:true,worldVersion:g.version,headsInspected:2,sameDynamicFrame:true,geometryAndHeadsStable:true,approvedScopeAndEpochVerified:true,scopeUnchanged:true,players,generatedNpc,generatedGrantTablesExist:gt[0]?.n===2,generatedMotionGrantVerified:false,generatedReanchorImplemented:false,authorizesAnyMotion:false,writes:0,allowMapPreflight:players.total===1&&players.identityEligible===1&&players.priorProofMatched===1&&players.legacyHashMatched===1&&players.originalScopeMatched===1&&players.bothLegal===1&&generatedNpc.total===1&&generatedNpc.priorProofMatched===1&&generatedNpc.legacyHashMatched===1&&generatedNpc.originalScopeMatched===1&&generatedNpc.bothLegal===1};
 }catch{return closed('protected-read-or-geometry-unavailable')}
}
export async function buildStaticMotionDualMapPreflight(oldSource,nextSource,expectedWorldVersion){
 if(!Number.isSafeInteger(expectedWorldVersion)||expectedWorldVersion<1||await pHash(oldSource)!==oldPin||await pHash(nextSource)!==nextPin)throw Error('exact public map pins and authorized occupancy frame required');
 return 'async()=>{'+closure(oldSource,'oldMap')+'\n'+closure(nextSource,'newMap')+'\n'+preflightReadOnly.toString()+'\nreturn preflightReadOnly('+expectedWorldVersion+',oldMap,newMap)}';
}
export async function buildStaticMotionPublicFixtureOnly(oldSource,nextSource){
 if(await pHash(oldSource)!==oldPin||await pHash(nextSource)!==nextPin)throw Error('exact map pins required');
 return 'async()=>{'+closure(oldSource,'oldMap')+'\n'+closure(nextSource,'newMap')+`
const base={epochId:'fixture',epochAt:1000,works:null,worksType:null,development:null,developmentType:null,fronts:'[]'},a=await oldMap.sceneMap(base),b=await newMap.sceneMap(base);
const points=[[13561084,5643502],[13561084,5643628],[13561084,5643640]],legal=(s,m,[x,y])=>{const t=m.map.at(x,y);return !!t&&!t.lake&&!t.water&&!t.network?.tunnel&&!s.blocker('street',x,y,m.map,true)&&s.pedestrianRoadPlace(t,x,y)!=='road'};
return{ok:!!a&&!!b,publicFixtureOnly:true,old:points.map(p=>legal(oldMap,a,p)),next:points.map(p=>legal(newMap,b,p)),noDataReads:true}}`;
}

// This builder is deliberately separate from the read-only entry. It creates
// static code for the sole release integrator to use ONLY in the specifically
// approved first activation. Must use compatible old-map active/latest and
// same release lease. A return indicating failure after write is recoverable:
// inspect marker aggregate; never retry a write blindly.
export async function buildStaticMotionInitialActivationCAS(oldSource,nextSource,{expectedWorldVersion,compatibleVersion,compatibleDeployment,stagedTargetVersion,stagedTargetETag,verifiedReleaseProof,verifiedQa2UidHash=null}={}){
 const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(x);
 if(compatibleVersion!=='3b393f7a-992a-418d-8a71-94a18186263c'||compatibleDeployment!=='ed5ab074-2d15-4eb3-9286-13a1715cb8ec'||!uuid(stagedTargetVersion)||stagedTargetVersion===compatibleVersion||!/^[a-f0-9]{64}$/.test(stagedTargetETag)||!/^[a-f0-9]{64}$/.test(verifiedReleaseProof)||!Number.isSafeInteger(expectedWorldVersion)||expectedWorldVersion<1||await pHash(oldSource)!==oldPin||await pHash(nextSource)!==nextPin)throw Error('exact owner-approved activation pins required');
 let code=preflightReadOnly.toString(),once=(a,b)=>{if(code.split(a).length!==2)throw Error('activation code anchor drift');code=code.replace(a,b)};
 once('const expectedVersion="261978f8-07f0-49a1-a25f-e3ca23f9e348",expectedDep="be13a05e-4138-4693-bbb7-be38f0532580";','const expectedVersion='+JSON.stringify(compatibleVersion)+',expectedDep='+JSON.stringify(compatibleDeployment)+';');
 // Check active and staged resources by their exact version IDs, not latest
 // /settings. Never emit the raw scope, any binding text, or the IDs it holds.
 const f0=code.indexOf('const fence=async()=>{'),f1=code.indexOf(String.fromCharCode(10)+' try{',f0);
 if(f0<0||f1<f0)throw Error('activation fence boundary');
 code=code.slice(0,f0)+`
 const targetVersion=`+JSON.stringify(stagedTargetVersion)+`,targetETag=`+JSON.stringify(stagedTargetETag)+`;
 const fence=async()=>{
  const d=(await read(p+'/deployments')).result?.deployments?.[0],latest=(await read(p+'/versions')).result?.items?.[0]?.id;
  if(d?.id!==expectedDep||d.versions?.length!==1||d.versions[0].percentage!==100||d.versions[0].version_id!==expectedVersion||latest!==targetVersion)return null;
  const old=(await read(p+'/versions/'+expectedVersion)).result,target=(await read(p+'/versions/'+targetVersion)).result;
  if(old?.id!==expectedVersion||old.resources?.script?.etag!=='e40d519dd29c60c312f4c6445607b63703dd3d3e4a65627b6d1e998a700143c1'||target?.id!==targetVersion||target.resources?.script?.etag!==targetETag)return null;
  const ob=old.resources?.bindings??[],tb=target.resources?.bindings??[];
  if(ob.length!==64||tb.length!==65||new Set(ob.map(x=>x.name)).size!==64||new Set(tb.map(x=>x.name)).size!==65)return null;
  const canon=x=>Array.isArray(x)?x.map(canon):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])])):x;
  const oldOther=ob.filter(x=>x.name!=='WORLD63_FORMAL_ENCOUNTER_SCOPE').sort((a,b)=>a.name.localeCompare(b.name)),targetOther=tb.filter(x=>!['WORLD63_FORMAL_ENCOUNTER_SCOPE','WORLD63_STATIC_MOTION_ACTIVE'].includes(x.name)).sort((a,b)=>a.name.localeCompare(b.name));
  if(JSON.stringify(canon(oldOther))!==JSON.stringify(canon(targetOther)))return null;
  const b=ob.filter(x=>x.name==='XILE_DB'&&x.type==='d1'),db=b.length===1?(b[0].id??b[0].database_id):null;
  const active=ob.filter(x=>x.name==='WORLD63_FORMAL_ENCOUNTER_ACTIVE'&&x.type==='plain_text'),sc=ob.filter(x=>x.name==='WORLD63_FORMAL_ENCOUNTER_SCOPE'&&x.type==='plain_text'),next=tb.filter(x=>x.name==='WORLD63_FORMAL_ENCOUNTER_SCOPE'&&x.type==='plain_text'),flag=tb.filter(x=>x.name==='WORLD63_STATIC_MOTION_ACTIVE'&&x.type==='plain_text');
  if(typeof db!=='string'||db.length<1||active.length!==1||active[0].text!=='owner-approved-formal-encounter-v1'||sc.length!==1||typeof sc[0].text!=='string'||next.length!==1||typeof next[0].text!=='string'||flag.length!==1||flag[0].text!=='owner-approved-static-motion-v2'||ob.some(x=>x.name==='WORLD63_STATIC_MOTION_ACTIVE'))return null;
  let scope;try{scope=JSON.parse(sc[0].text)}catch{return null}
  const keys=['approvalId','uid','cid','generation','epochId','epochAt','anchorPosition','topologyHash','targetOrdinal'],id=x=>typeof x==='string'&&x.length>0&&x.length<=128,N=x=>Number.isSafeInteger(x)&&x>=0;
  if(!scope||typeof scope!=='object'||Array.isArray(scope)||Object.keys(scope).length!==keys.length||!keys.every(k=>Object.hasOwn(scope,k))||![scope.approvalId,scope.uid,scope.cid,scope.epochId].every(id)||!N(scope.generation)||scope.generation<1||!N(scope.epochAt)||!Array.isArray(scope.anchorPosition)||scope.anchorPosition.length!==2||!scope.anchorPosition.every(Number.isSafeInteger)||!/^[a-f0-9]{64}$/.test(scope.topologyHash)||!N(scope.targetOrdinal)||scope.targetOrdinal<1||scope.targetOrdinal>25000000)return null;
  return {dep:d.id,v:expectedVersion,latest,db,scope,scopeRaw:sc[0].text,targetScopeRaw:next[0].text};
 };
 `+code.slice(f1);
 once("const start=await fence();if(!start)return closed('version-or-binding-drift');",`
 const start=await fence();if(!start)return closed('version-or-binding-drift');
 const artifact=await read(p+'/content/v2'),artifactText=typeof artifact==='string'?artifact:new TextDecoder().decode(artifact),boundary=artifactText.slice(0,artifactText.indexOf('\\r\\n')),shaText=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
 const oldModules={'worker.js':'551fed3ddcf2d02f5e72a20b06c13218c52c1b89748b1417dde0e5332b9936cd','pop-formal-local-scene-runtime.mjs':'12c5d9181bff64e39b9bb446e7fd65a97a90cae10343b713f80ba4807eadb71e','pop-formal-motion-encounter-runtime.mjs':'6e53d8bf24866563d46c088a53b0e945e6cc97415656931cb869ca686d3d91e3','vehicle-parking-runtime.mjs':'7bac5b3da17a6b20a2059d08c486877d764e86d6cebace0673872344e8bc75c2'};
 const newModules={'worker.js':'8da0697744f2f4bbadeda7fc85cac98c8463c17c21aeae895ee982b1532bac0b','pop-formal-local-scene-runtime.mjs':'6e8dde998c6f850ebb86f324401a71234e520fa7efec6a311c5d6c2253282ae0','pop-formal-motion-encounter-runtime.mjs':'6e53d8bf24866563d46c088a53b0e945e6cc97415656931cb869ca686d3d91e3','vehicle-parking-runtime.mjs':'a142de72d9e815dacc72e6b504a31a1ff2a5bb74c9feee2efd18f294a6a0b685'};
 const parts=artifactText.split(boundary).slice(1,-1);if(parts.length!==36)return closed('compatible-artifact-module-count');const got={};for(const part of parts){const i=part.indexOf('\\r\\n\\r\\n'),n=part.slice(0,i).match(/name="([^"]+)"/)?.[1];if(Object.hasOwn(oldModules,n)){if(Object.hasOwn(got,n))return closed('duplicate-module');got[n]=await shaText(part.slice(i+4,-2))}}if(Object.keys(got).length!==4||![oldModules,newModules].some(x=>Object.keys(x).every(k=>got[k]===x[k])))return closed('active-or-staged-artifact-drift');
 `);
 const a="return {ok:true,worldVersion:g.version,headsInspected:2,sameDynamicFrame:true,geometryAndHeadsStable:true,approvedScopeAndEpochVerified:true,scopeUnchanged:true,players,generatedNpc,generatedGrantTablesExist:gt[0]?.n===2,generatedMotionGrantVerified:false,generatedReanchorImplemented:false,authorizesAnyMotion:false,writes:0,allowMapPreflight:players.total===1&&players.identityEligible===1&&players.priorProofMatched===1&&players.legacyHashMatched===1&&players.originalScopeMatched===1&&players.bothLegal===1&&generatedNpc.total===1&&generatedNpc.priorProofMatched===1&&generatedNpc.legacyHashMatched===1&&generatedNpc.originalScopeMatched===1&&generatedNpc.bothLegal===1};";
 once(a,`
 const ready=players.total===1&&players.identityEligible===1&&players.priorProofMatched===1&&players.legacyHashMatched===1&&players.originalScopeMatched===1&&players.bothLegal===1&&generatedNpc.total===1&&generatedNpc.priorProofMatched===1&&generatedNpc.legacyHashMatched===1&&generatedNpc.originalScopeMatched===1&&generatedNpc.bothLegal===1;
 if(!ready)return closed('head-legality-or-original-proof-failed');
 const guards=await query("SELECT name,sql FROM sqlite_schema WHERE type='trigger' AND name IN ('world63_formal_motion_guard','world63_formal_motion_apply') ORDER BY name");
 const gh={'world63_formal_motion_guard':'3c6e89d6fa3737344dd2f4ab7068dc68535ba062fa46e1171b4e8e58895d6771','world63_formal_motion_apply':'d8d4afd1c66c9cc03d343eda92f709160ef3e2508d7a6a3ce2e6bbe821337500'};if(guards.length!==2)return closed('migrated-guard-not-present');for(const k of guards){if(await shaText(k.sql)!==gh[k.name])return closed('migrated-guard-drift')}
 const nextStatic='39c81bb241a8f8b56fddb70d152ba66f514e33b3cb52af97ab1c8e064ff1297c',proof=`+JSON.stringify(verifiedReleaseProof)+`;
 const nextHash=await shaText(JSON.stringify(stable(['formal-motion-topology-v2',nextStatic,e,o,w,d,[...f].sort((u,v)=>u.firm-v.firm)])));
 if(nextHash===legacy)return closed('first-static-revision-must-change');
 const scopePattern=new RegExp('("topologyHash"\\\\s*:\\\\s*")'+legacy+'(")','g'),hits=[...start.scopeRaw.matchAll(scopePattern)];if(hits.length!==1||start.scopeRaw.replace(scopePattern,(_,a,b)=>a+nextHash+b)!==start.targetScopeRaw)return closed('staged-scope-not-exact-new-hash');
 const finalGate=await fence();if(!finalGate||JSON.stringify(finalGate)!==JSON.stringify(start))return closed('stage-scope-drift-before-marker');

 // Same-worldVersion head can still change concurrently. Match the full
 // bounded snapshot (including exact private headRows) inside the single SQL
 // statement. The connector never emits or stores these bound values.
 const markerSql='WITH latest AS ('+snapshot+') INSERT INTO world63_formal_motion_static_revision_v1(epoch_id,epoch_at,revision,static_map_revision,topology_hash,prior_topology_hash,release_proof,works,development,fronts) SELECT epochId,epochAt,1,?,?,?, ?,works,development,fronts FROM latest WHERE version=? AND processedMs=? AND epochId=? AND epochAt=? AND works IS ? AND worksType IS ? AND development IS ? AND developmentType IS ? AND fronts IS ? AND headCount=2 AND headRows IS ? AND NOT EXISTS(SELECT 1 FROM world63_formal_motion_static_revision_v1) AND NOT EXISTS(SELECT 1 FROM world63_formal_motion_static_reanchor_intent_v1) RETURNING revision';
 const args=[...bound,nextStatic,nextHash,legacy,proof,g.version,g.processedMs,g.epochId,g.epochAt,g.works,g.worksType,g.development,g.developmentType,g.fronts,g.headRows];
 let wrote=false;try{const result=await query(markerSql,args);wrote=result.length===1&&result[0].revision===1}catch{return {ok:false,reason:'activation-result-uncertain-inspect-marker',writes:null,authorizesAnyMotion:false}}
 if(!wrote)return closed('activation-cas-not-applied');
 let final;try{final=await query("SELECT count(*) n FROM world63_formal_motion_static_revision_v1 WHERE revision=1 AND static_map_revision='"+nextStatic+"' AND release_proof='"+proof+"'")}catch{return {ok:false,reason:'marker-written-confirmation-unavailable',writes:1,authorizesAnyMotion:false}};
 return{ok:final.length===1&&final[0].n===1,markerRevision:1,writes:1,scopeMatchesApprovedQA2: `+JSON.stringify(typeof verifiedQa2UidHash==='string'&&/^[a-f0-9]{64}$/.test(verifiedQa2UidHash)?verifiedQa2UidHash:null)+`===null?null:await shaText(start.scope.uid)===`+JSON.stringify(typeof verifiedQa2UidHash==='string'&&/^[a-f0-9]{64}$/.test(verifiedQa2UidHash)?verifiedQa2UidHash:null)+`,playersVerified:players.total,generatedHistoricalVerified:generatedNpc.total,generatedMotionGrantVerified:false,authorizesAnyMotion:false,requiresImmediateCompatibleTargetDeployment:true};
 `);
 return 'async()=>{'+closure(oldSource,'oldMap')+String.fromCharCode(10)+closure(nextSource,'newMap')+String.fromCharCode(10)+code+String.fromCharCode(10)+'return preflightReadOnly('+expectedWorldVersion+',oldMap,newMap)}';
}

 // Immediate failed target deployment recovery only. R798 must still be
 // the sole active version; the new staged rollback has old wired bytes and
 // old-static *v2* scope with flag retained. No active R799 gameplay may
 // have occurred. After a successful target deployment use a new explicit
 // both-map preflight and ordinary owner rollback plan, not this shortcut.
export async function buildStaticMotionImmediateRollbackCAS(oldSource,nextSource,{expectedWorldVersion,rollbackStagedVersion,rollbackStagedETag,verifiedRollbackProof}={}){
 const initialProof='6618405bdd442d52d2c603ded4608a3f43f6de93c52705c46d3ac812ddd834b0';
 let code=await buildStaticMotionInitialActivationCAS(oldSource,nextSource,{expectedWorldVersion,compatibleVersion:'3b393f7a-992a-418d-8a71-94a18186263c',compatibleDeployment:'ed5ab074-2d15-4eb3-9286-13a1715cb8ec',stagedTargetVersion:rollbackStagedVersion,stagedTargetETag:rollbackStagedETag,verifiedReleaseProof:verifiedRollbackProof});
 const once=(a,b)=>{if(code.split(a).length!==2)throw Error('rollback CAS anchor drift');code=code.replace(a,b)};
 once("![oldModules,newModules].some(x=>Object.keys(x).every(k=>got[k]===x[k]))","!Object.keys(oldModules).every(k=>got[k]===oldModules[k])");
 once("const nextStatic='39c81bb241a8f8b56fddb70d152ba66f514e33b3cb52af97ab1c8e064ff1297c'","const nextStatic='a02a62d0f473275e79e419c174964cffbde1b755cc30ab21e37b527dff2b7b1a'");
 once("if(nextHash===legacy)return closed('first-static-revision-must-change');","if(nextHash===legacy)return closed('rollback-must-still-use-v2');const priorV2=await shaText(JSON.stringify(stable(['formal-motion-topology-v2','39c81bb241a8f8b56fddb70d152ba66f514e33b3cb52af97ab1c8e064ff1297c',e,o,w,d,[...f].sort((u,v)=>u.firm-v.firm)])));if(priorV2===nextHash)return closed('rollback-same-hash-unexpected');");
 once("SELECT epochId,epochAt,1,?,?,?, ?,works","SELECT epochId,epochAt,2,?,?,?, ?,works");
 once("AND NOT EXISTS(SELECT 1 FROM world63_formal_motion_static_revision_v1) AND NOT EXISTS(SELECT 1 FROM world63_formal_motion_static_reanchor_intent_v1) RETURNING revision","AND EXISTS(SELECT 1 FROM world63_formal_motion_static_revision_v1 a WHERE a.revision=1 AND a.epoch_id=latest.epochId AND a.epoch_at=latest.epochAt AND a.static_map_revision=? AND a.topology_hash=? AND a.prior_topology_hash=? AND a.release_proof=? AND a.works IS latest.works AND a.development IS latest.development AND a.fronts IS latest.fronts) AND (SELECT count(*) FROM world63_formal_motion_static_revision_v1)=1 AND NOT EXISTS(SELECT 1 FROM world63_formal_motion_static_reanchor_intent_v1) RETURNING revision");
 once("const args=[...bound,nextStatic,nextHash,legacy,proof,g.version,g.processedMs,g.epochId,g.epochAt,g.works,g.worksType,g.development,g.developmentType,g.fronts,g.headRows];","const args=[...bound,nextStatic,nextHash,priorV2,proof,g.version,g.processedMs,g.epochId,g.epochAt,g.works,g.worksType,g.development,g.developmentType,g.fronts,g.headRows,'39c81bb241a8f8b56fddb70d152ba66f514e33b3cb52af97ab1c8e064ff1297c',priorV2,legacy,'"+initialProof+"'];");
 once("result[0].revision===1","result[0].revision===2");
 once("WHERE revision=1 AND static_map_revision='","WHERE revision=2 AND static_map_revision='");
 once("markerRevision:1,writes:1","markerRevision:2,writes:1");
 return code;
}
