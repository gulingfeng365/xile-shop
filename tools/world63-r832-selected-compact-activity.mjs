// Source-only, exact R832 read-path candidate; no Cloudflare/API writes.
// Root release owner may explicitly repin exact current artifact if all
// unique slots survive. Preserve other modules, 266 assets and #1282 map.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
export const R832_COMPACT_SCENE_PINS=Object.freeze({
  "before": {
    "pop-formal-local-scene-runtime.mjs": "f4129acd7554b741803294e823cca29af3d6191a3cc753baf0d905f6d009d574",
    "pop-formal-national-activity-owner-runtime.mjs": "f14c41760cb7277afd8b8829fc72900cacdc2e0b30a79d48a7946637d390f813",
    "worker.js": "4904c77f31e16ae4c229b47883073c6ec390832b7cf062f952a59a60d4c76b0f"
  },
  "after": {
    "pop-formal-local-scene-runtime.mjs": "68f35ab8df0747a31b2cb38eee1af32f19b0f868d6276a124defb7f85cd1eb63",
    "pop-formal-national-activity-owner-runtime.mjs": "07cdf4ee4a4809c2908462b14f90af845555c65007847d35aec74b26822653eb",
    "worker.js": "f27823b82d284532a36da8e580af7ac8cb3ab8f5fd0f52284190761e46f5e9b3"
  },
  "assets": [
    {
      "name": "/city2d-formal-local-scene-overlay.js",
      "parent": "2623a848425c4383ef1f1b62930d0616a41c8d44c27f35dff46be5d4a10b1972",
      "candidate": "3533ca10832e0ca38d5c99af3f1f986ef92fdbf0cf6b1984c56bce711d6b0044"
    },
    {
      "name": "/city2d.js",
      "parent": "bad0f14c39f733ee3bf53f3966baeaea5a03a4d192a0e2293076bd8e16de95a4",
      "candidate": "60371d835bfad7a54497bf72e67e3f4000f3d4324834a11b996b45a8e12cd520"
    },
    {
      "name": "/open-world.html",
      "parent": "d500c62d40bc2e5da97ed96f566c7e0b37034b6c3bc41fe3dea5e3ee06056b06",
      "candidate": "2076c24443639530596b250237a4a9859525552278989e890ae087ae22acd4cd"
    }
  ],
  "modules": 37,
  "otherModulesUnchanged": 34,
  "assetCount": 266,
  "candidateAssetCount": 266,
  "inverse": true,
  "noWrite": true
});
export const sceneOps=Object.freeze([
  [
    "async function a6(t,e,o,n,appendScene,refreshAuthority){",
    "\nconst __g10CompactActivityUnknown=()=>({source:'formal-compact-model-activity-evidence-v1',status:'unknown',modelIntent:null,asOfWorldMs:null,simulationOnly:true,actualPresence:false,rightsAuthority:false});\nconst __g10CompactActivityPlan=p=>Object.fromEntries(['source','formalPresence','formalResidence','formalAssignment','formalPurchase','epochId','epochAt','worldVersion','ordinal','registeredCid','registeredGeneration','originDistrict','originCity'].map(k=>[k,p[k]]));\nconst __g10CompactOptional=async(task,deadline)=>{let timer;try{if(!task||Date.now()>=deadline)return null;return await Promise.race([Promise.resolve(task).catch(()=>null),new Promise(resolve=>{timer=setTimeout(()=>resolve(null),Math.max(0,deadline-Date.now()))})])}catch{return null}finally{clearTimeout(timer)}};\nasync function a6(t,e,o,n,appendScene,refreshAuthority,loadActivityReader){let activityDeadline=Date.now()+6200;"
  ],
  [
    "scope,appendScene,publicVisual:true},D2);if(!scene.ok)return n2(scene.code);",
    "scope,appendScene,publicVisual:true},D2);if(!scene.ok)return n2(scene.code);\n activityDeadline=Math.min(activityDeadline,Date.now()+1400);\n const activityTask=scene.modelPlans.length&&typeof loadActivityReader==='function'&&Date.now()<activityDeadline?Promise.resolve().then(async()=>{const reader=await loadActivityReader();if(Date.now()>=activityDeadline||typeof reader?.read!=='function')return null;const ticket=await reader.read(t,{epochId:row.epochId,epochAt:row.epochAt,worldVersion:row.version,processedWorldMs:row.processedMs},scene.modelPlans.map(__g10CompactActivityPlan),activityDeadline);return ticket?{reader,ticket}:null}).catch(()=>null):null;\n const activityRead=await __g10CompactOptional(activityTask,activityDeadline);"
  ],
  [
    "const viewerScope=await x5(db,e,{generation:row.generation},{request_id:row.epochId,world_ms:row.epochAt});if(!E4(viewerScope))return g1();",
    "let activityEvidence=null;\n if(activityRead&&typeof activityRead.reader?.confirm==='function'&&next.version===row.version&&next.processedMs===row.processedMs&&plans.length&&Date.now()<activityDeadline){\n  activityEvidence=await __g10CompactOptional(activityRead.reader.confirm(t,{epochId:next.epochId,epochAt:next.epochAt,worldVersion:next.version,processedWorldMs:next.processedMs},plans.map(__g10CompactActivityPlan),activityRead.ticket,activityDeadline),activityDeadline);\n  if(activityEvidence instanceof Map&&[...activityEvidence.values()].some(x=>x?.status!=='unknown')){\n   const checkedOwn=await __g10CompactOptional(db.prepare(o6).bind(e).first().then(value=>({value})),activityDeadline);\n   const own=checkedOwn?.value;if(!checkedOwn){activityEvidence=null;}else if(!U5(own,Date.now())||own.cid!==next.cid||own.generation!==next.generation||own.epochId!==next.epochId||own.epochAt!==next.epochAt||own.version!==next.version||own.suspended||K2(Z4(own.legal))||own.seen<next.seen||Math.hypot(own.x-next.x,own.y-next.y)>420||u4(own.x,own.y,city)!==district)return n2(\"viewport-changed\");\n  }\n }\n const compactOf=ordinal=>activityEvidence instanceof Map?activityEvidence.get(ordinal)??__g10CompactActivityUnknown():__g10CompactActivityUnknown();\n const viewerScope=await x5(db,e,{generation:row.generation},{request_id:row.epochId,world_ms:row.epochAt});if(!E4(viewerScope))return g1();"
  ],
  [
    "modelPlans:plans.map(({modelHouseholdReference:_discardG10HouseholdReference,...publicPlan})=>publicPlan),entities:scope.worldMs===finalScope.worldMs?scene.entities.filter(q=>allowedIds.has(q.ordinal)&&q.positionAuthority===\"model-visual-only\"&&!q.formalPresence):[]",
    "modelPlans:plans.map(({modelHouseholdReference:_discardG10HouseholdReference,...publicPlan})=>({...publicPlan,compactActivityEvidence:compactOf(publicPlan.ordinal)})),entities:scope.worldMs===finalScope.worldMs?scene.entities.filter(q=>allowedIds.has(q.ordinal)&&q.positionAuthority===\"model-visual-only\"&&!q.formalPresence).map(q=>({...q,compactActivityEvidence:compactOf(q.ordinal)})):[]"
  ]
]);
export const overlayOps=Object.freeze([
  [
    "const displayablePlan=q=>q!==null&&text(q?.destination?.type)&&text(q.destination.name);",
    "const displayablePlan=q=>q!==null&&text(q?.destination?.type)&&text(q.destination.name);\nconst compactActivityLabels=Object.freeze({rest:'休息',self_care:'个人日常',learning:'自主学习意向（非入学）',livelihood_planning:'生计筹划（非就业）',provisioning_planning:'物资需求（非交易）',social:'社交意向（非到访）',leisure:'休闲'});\nfunction verifiedCompactActivity(plan,scope,clock=scope){\n const a=plan?.compactActivityEvidence;\n if(!a||a.source!=='formal-compact-model-activity-evidence-v1'||!['committed-at-processed-cursor','committed-historical'].includes(a.status)||a.simulationOnly!==true||a.actualPresence!==false||a.rightsAuthority!==false||\n    typeof a.modelIntent!=='string'||!Object.hasOwn(compactActivityLabels,a.modelIntent)||!natural(a.asOfWorldMs)||a.asOfWorldMs<scope.epochAt||a.asOfWorldMs>scope.worldMs||\n    !natural(clock.worldMs)||clock.worldMs<a.asOfWorldMs||clock.worldMs-a.asOfWorldMs>86400000)return null;\n return Object.freeze({source:a.source,status:clock.worldVersion===scope.worldVersion?a.status:'committed-historical',modelIntent:a.modelIntent,asOfWorldMs:a.asOfWorldMs,simulationOnly:true,actualPresence:false,rightsAuthority:false});\n}\n"
  ],
  [
    "if(q&&!seen.has(q.registeredCid)&&Math.hypot(q.x-c.x,q.y-c.y)<=1500){seen.add(q.registeredCid);result.push(q)}",
    "if(q&&!seen.has(q.registeredCid)&&Math.hypot(q.x-c.x,q.y-c.y)<=1500){seen.add(q.registeredCid);const evidence=verifiedCompactActivity(plan,scope,clock);if(evidence){const prefix=(evidence.status===\"committed-historical\"?\"历史已提交模型：\":\"已提交模型：\")+compactActivityLabels[evidence.modelIntent]+\" · \";result.push({...q,activity:prefix+q.activity,phase:prefix+q.phase,compactActivityEvidence:evidence})}else result.push(q)}"
  ],
  [
    "const plans=snapshot?.plans??[];\n  return {active:",
    "const plans=snapshot?.plans??[];\n  const clock=snapshot&&current?{...snapshot.scope,worldMs:Math.floor(Math.max(current.worldMs,snapshot.scope.worldMs)),worldVersion:Math.max(current.worldVersion,snapshot.scope.worldVersion)}:null;\n  const evidence=clock?plans.map(p=>verifiedCompactActivity(p,snapshot.scope,clock)).filter(Boolean):[];\n  return {compactActivityPlans:evidence.length,compactActivityHistorical:evidence.filter(x=>x.status==='committed-historical').length,compactActivityUnknown:plans.length-evidence.length,active:"
  ],
  [
    "return '居民日程推演：可见 '+visible+' / 计划 '+v.plans+range+omitted+' · 基础：'+result+'（非正式在场、住所或岗位）';",
    "const activity=natural(v.compactActivityPlans)&&natural(v.compactActivityUnknown)&&v.compactActivityPlans+v.compactActivityUnknown===v.plans?' · 已提交模型活动 '+v.compactActivityPlans+' / '+v.plans+'（未知 '+v.compactActivityUnknown+'）':'';\n return '居民日程推演：可见 '+visible+' / 计划 '+v.plans+range+omitted+activity+' · 基础：'+result+'（非正式在场、住所或岗位）';"
  ]
]);
export const mainOld="M.readAuthorizedFormalLocalScene(e,t,A,n,await import(\"./pop-formal-append-scene-runtime.mjs\").then(m=>m.createAppendSceneReadRuntime(()=>XileFormalPop600k())).catch(()=>null),y1)",mainNew="M.readAuthorizedFormalLocalScene(e,t,A,n,await import(\"./pop-formal-append-scene-runtime.mjs\").then(m=>m.createAppendSceneReadRuntime(()=>XileFormalPop600k())).catch(()=>null),y1,()=>import(\"./pop-formal-national-activity-owner-runtime.mjs\").then(m=>m.createFormalSelectedCompactSceneActivityReader({loadC38:XileFormalC38})))";
const names=['pop-formal-local-scene-runtime.mjs','pop-formal-national-activity-owner-runtime.mjs','worker.js'];
const sha=s=>createHash('sha256').update(s,'utf8').digest('hex');
const one=(s,a,b)=>{const i=s.indexOf(a);if(i<0||s.indexOf(a,i+1)>=0)throw Error('missing or nonunique compact scene slot');return s.slice(0,i)+b+s.slice(i+a.length)};
const apply=(s,ops)=>ops.reduce((v,[a,b])=>one(v,a,b),s);
export const transformScene=(s,reverse=false)=>apply(s,reverse?[...sceneOps].reverse().map(([a,b])=>[b,a]):sceneOps);
export const transformOverlay=(s,reverse=false)=>apply(s,reverse?[...overlayOps].reverse().map(([a,b])=>[b,a]):overlayOps);
export function makeActivityAppend(adapter,approvalSQL){
 const body=adapter.replace(/^export function createSelectedCompactSceneActivityReader/m,'function createSelectedCompactSceneActivityReader'),start=body.indexOf('function createSelectedCompactSceneActivityReader');
 if(start<0||typeof approvalSQL!=='string'||!approvalSQL.includes('t.sequence=?4'))throw Error('source owner/approval SQL unavailable');
 return '\n// Exact existing current activity approval SQL and read-only factory wiring.\nexport function createFormalSelectedCompactSceneActivityReader({loadC38}={}){const createSelectedCompactSceneActivityReader=('+body.slice(start).trim()+');return createSelectedCompactSceneActivityReader({loadC38,createState:b1,stateAuthority:a2,createScheduler:M3,activityAuthority:W2,modelDailyActivity:F1,generatedCid:v2,activityApprovalHash:z1,currentApprovalSQL:'+JSON.stringify(approvalSQL)+'});}\n';
}
export function activityAppendFromSource(){
 const adapter=readFileSync(new URL('../development/society/world63-pop-selected-compact-scene-activity.mjs',import.meta.url),'utf8'),source=readFileSync(new URL('../development/society/world63-pop-compact-individual-provenance.mjs',import.meta.url),'utf8'),m=source.match(/export const currentCompactActivityApprovalSQL=`([\s\S]*?)`;/);if(!m)throw Error('current approval SQL missing');
 return makeActivityAppend(adapter,m[1]);
}
export async function composeCompactScene(modules,{expected=null,assetExpected=null,activityAppend=activityAppendFromSource()}={}){
 const before=Object.fromEntries(names.map(n=>[n,sha(modules[n]??'')])),parent=expected??R832_COMPACT_SCENE_PINS.before;
 if(names.some(n=>before[n]!==parent[n]))throw Error('R832 exact runtime parent pin mismatch');
 const [sceneName,activityName,mainName]=names,scene=transformScene(modules[sceneName]),activity=modules[activityName]+activityAppend;
 let main=one(modules[mainName],mainOld,mainNew);const changed=[];
 const originalAssets=assetExpected??Object.fromEntries(R832_COMPACT_SCENE_PINS.assets.map(x=>[x.name,x.parent]));
 async function update(name,fn){
  const k='"'+name+'":"',i=main.indexOf(k),j=main.indexOf('"',i+k.length);if(i<0||j<0||main.indexOf(k,i+1)>=0)throw Error('asset slot');
  const packed=main.slice(i+k.length,j),bytes=Buffer.from(packed,'base64'),raw=new TextDecoder().decode(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  if(sha(raw)!==originalAssets[name])throw Error('asset parent pin '+name);
  const next=fn(raw),gz=new Uint8Array(await new Response(new Blob([new TextEncoder().encode(next)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()),candidate=Buffer.from(gz).toString('base64');
  main=one(main,'"'+name+'":"'+packed+'"','"'+name+'":"'+candidate+'"');changed.push({name,parent:sha(raw),candidate:sha(next),packed,nextPacked:candidate});
 }
 await update('/city2d-formal-local-scene-overlay.js',transformOverlay);
 await update('/city2d.js',s=>{const a=s.match(/city2d-formal-local-scene-overlay\.js\?v=[^']+/g);if(a?.length!==1||a[0].endsWith('-compact-activity-v1'))throw Error('overlay cache marker');return one(s,a[0],a[0]+'-compact-activity-v1')});
 await update('/open-world.html',s=>{const a=s.match(/src="\/world63-assets\/city2d\.js\?v=[^"]+"/g);if(a?.length!==1||a[0].includes('-compact-activity-v1"'))throw Error('shell cache marker');return one(s,a[0],a[0].slice(0,-1)+'-compact-activity-v1"')});
 let undo=main;for(const a of [...changed].reverse())undo=one(undo,'"'+a.name+'":"'+a.nextPacked+'"','"'+a.name+'":"'+a.packed+'"');undo=one(undo,mainNew,mainOld);
 if(undo!==modules[mainName]||transformScene(scene,true)!==modules[sceneName]||activity.slice(0,-activityAppend.length)!==modules[activityName])throw Error('inverse mismatch');
 const after={[sceneName]:sha(scene),[activityName]:sha(activity),[mainName]:sha(main)},assetProof=changed.map(({name,parent,candidate})=>({name,parent,candidate}));
 // The exact decompressed asset hashes are stable across equivalent gzip
 // encoders. The supplied R832 packed main hash is CF CompressionStream's
 // observed result; other encoders require fresh packed-output pin review.
 if(!expected&&(after[sceneName]!==R832_COMPACT_SCENE_PINS.after[sceneName]||after[activityName]!==R832_COMPACT_SCENE_PINS.after[activityName]||JSON.stringify(assetProof)!==JSON.stringify(R832_COMPACT_SCENE_PINS.assets)))throw Error('candidate raw pin mismatch');
 return {modules:{...modules,[sceneName]:scene,[activityName]:activity,[mainName]:main},proof:{before,after,assets:assetProof,inverse:true,noWrite:true}};
}
