// Exact reversible server-only life binding for the current household read.
// Existing client mounts, stock SQL, identity and account history contracts
// are untouched; no network, data operation, binding or deployment.
export const moduleName='formal-household-economy.mjs';
export const steps=[
  {
    "before": "const forbidden=()=>json({ok:false,error:'请登录正式角色'},404);",
    "after": "const forbidden=()=>json({ok:false,error:'请登录正式角色'},404);\n// An existing authenticated account can change character while a native\n// read or geometry hash is in flight. Keep the exact read life only in\n// server memory; never put it in the JSON or bind it to any public ID.\nconst householdReadLives=new WeakMap();\nconst householdCurrentLifeSQL=`WITH head AS(SELECT version FROM society_world WHERE singleton=1 AND version>0 AND json_valid(body) AND json_extract(body,'$.format')=2)\n SELECT json_extract(e.body,'$.cid') cid,json_extract(e.body,'$.generation') generation,json_extract(e.body,'$.deceased') deceased,json_extract(e.body,'$.lifeStatus') lifeStatus,json_extract(e.body,'$.incident.stage') incidentStage\n FROM society_entities e,head WHERE e.kind='people' AND e.entity_id=?1 AND e.revision<=head.version AND json_valid(e.body)`;\nfunction bindHouseholdReadLife(data,actor,cid,generation){\n if(!data||!id(actor)||!id(cid)||!safe(generation)||generation<1)return null;\n householdReadLives.set(data,Object.freeze({actor,cid,generation}));\n return data;\n}\nasync function sameCurrentHouseholdReadLife(db,actor,data){\n const p=householdReadLives.get(data);\n if(!p||p.actor!==actor)return false;\n const row=await db.prepare(householdCurrentLifeSQL).bind(actor).first();\n return !!row&&row.cid===p.cid&&row.generation===p.generation&&row.deceased!==1&&row.deceased!==true&&row.lifeStatus!=='deceased'&&row.incidentStage!=='dead';\n}\n"
  },
  {
    "before": " try{return formalHouseholdProjection(await db.prepare(formalHouseholdSQL).bind(actor).first())}catch{return null}",
    "after": " try{const row=await db.prepare(formalHouseholdSQL).bind(actor).first(),view=formalHouseholdProjection(row);if(!view)return null;\n  const life=JSON.parse(row.self);return bindHouseholdReadLife(view,actor,life.cid,life.generation)}catch{return null}"
  },
  {
    "before": "  const view=housingSupplyProjection(row,city);if(!view)return null;",
    "after": "  const view=bindHouseholdReadLife(housingSupplyProjection(row,city),actor,row?.cid,row?.generation);if(!view)return null;"
  },
  {
    "before": " try{if(await authorize(request,env)!==actor)return forbidden()}catch{return forbidden()}",
    "after": " try{if(await authorize(request,env)!==actor||data&&!await sameCurrentHouseholdReadLife(env.XILE_DB,actor,data))return forbidden()}catch{return forbidden()}"
  }
];
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
const n=(s,x)=>s.split(x).length-1;
function apply(s,reverse=false){
 for(const p of reverse?steps.slice().reverse():steps){
  const a=reverse?p.after:p.before,b=reverse?p.before:p.after;
  if(n(s,a)!==1||!reverse&&n(s,b)!==0)throw Error('exact distinct server life-proof anchor required');
  s=s.replace(a,()=>b);
 }
 return s;
}
export async function composeHouseholdLifeReadGuard(source,pin){
 if(typeof source!=='string'||typeof pin!=='string'||!/^[0-9a-f]{64}$/.test(pin)||await sha(source)!==pin)throw Error('exact current module required');
 const module=apply(source);if(apply(module,true)!==source)throw Error('inexact inverse');
 return {module,priorSha:pin,candidateSha:await sha(module),moduleName,anchors:steps.length,restoredExact:true,bindingsChanged:0};
}
export async function restoreHouseholdLifeReadGuard(source,candidateSha,priorSha){
 if(await sha(source)!==candidateSha)throw Error('exact candidate required');
 const prior=apply(source,true);
 if(await sha(prior)!==priorSha)throw Error('exact previous module required');
 return prior;
}
