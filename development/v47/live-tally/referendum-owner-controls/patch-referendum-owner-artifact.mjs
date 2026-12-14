import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
const digest=s=>createHash('sha256').update(s).digest('hex');
const baseline={"native-v3-public-route.mjs":"579b73723479026b0fdccc0254380733074e59972d3264716020239a8e45a532","worker.mjs":"26c4fb258822a648ad7c09e7edaffb78d4f6bf6e70228745c13e97105640625d"}, expected={"worker.mjs":"972942e9334bf542d2b91aff45fe29de4a739c83fcb3fd01f2e5587d06d23b7d","native-v3-public-route.mjs":"82a77daf2c70fbcc89cbdf160e8976c8b6565096a3eea78bf4a375d487f7fd78","referendum-owner-controls.mjs":"cdb83a14fdeb0fc6f94561b9bf2a6d5fa1f78993ebddb3b7f74ae6bb8c5d573d"};
const changes=[["if(req.method==='GET')return readOriginalV3Status(req,env);","if(req.headers.get('X-Xile-Owner-Controls')==='v1')return referendumOwnerControlRequest(req,env,{origin:ORIGIN,defaultRoster:COHORT});\nif(req.method==='GET')return readOriginalV3Status(req,env);"],["const v=await env.ELECTIONS.prepare(`SELECT e.opens_at, e.closes_at,\n   EXISTS(SELECT 1 FROM xile_ref_publication_seal","const v=await env.ELECTIONS.prepare(`SELECT e.opens_at, e.closes_at,\n   EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id=e.id) revoked,\n   EXISTS(SELECT 1 FROM xile_ref_publication_seal"],["if(!v)return civil({id,state:'not-saved'});\n if(v.published===1)","if(!v)return civil({id,state:'not-saved'});\n if(v.revoked===1)return civil({id,state:'revoked'});\n if(v.published===1)"]], native=[["async function list(db,identity){","async function list(db,identity,hideArchived){"],["${joins} ORDER BY e.opens_at DESC LIMIT 30","${joins} ${hideArchived?\"AND NOT EXISTS(SELECT 1 FROM xile_c38_v3_owner_lifecycle a WHERE a.election_id=e.id AND a.action='archive')\":\"\"} ORDER BY e.opens_at DESC LIMIT 30"],["await list(db,identity)","await list(db,identity,env.REFERENDUM_OWNER_CONTROLS==='append-only-native-v1')"]];
const form=readFileSync(new URL('referendum-owner-controls-ui.js',import.meta.url),'utf8');
const module=readFileSync(new URL('referendum-owner-controls.mjs',import.meta.url),'utf8');
const apply=(s,changes)=>changes.reduce((a,[k,v])=>{if(a.split(k).length!==2)throw Error("missing or ambiguous anchor: "+k);return a.replace(k,()=>v)},s);
export function patchInstalledReferendumModules(modules){
 for(const [key,actual] of Object.entries(baseline)){
  if(typeof modules?.[key]!=='string'||digest(modules[key])!==actual)throw Error('live module baseline changed: verify and rebase '+key);
 }
 const worker=apply("import {referendumOwnerControlRequest} from './referendum-owner-controls.mjs';\n"+modules['worker.mjs'].replace(/FORM_SCRIPT=("(?:[^"\\]|\\.)*")/,()=> 'FORM_SCRIPT='+JSON.stringify(form)),changes);
 const out={'worker.mjs':worker,'native-v3-public-route.mjs':apply(modules['native-v3-public-route.mjs'],native),'referendum-owner-controls.mjs':module};
 for(const [key,actual] of Object.entries(expected))if(digest(out[key])!==actual)throw Error('candidate digest mismatch: '+key);
 return out;
}
