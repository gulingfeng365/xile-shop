// Offline, additive candidate. No deployment, bindings or account access.
// CITY_NATIONAL=1 node tools/xl32-g08-academic-build.mjs NEW_DIR [PRIOR_MAIN MAIN_SHA256 SOCIETY_SHA256]
import {createHash} from 'node:crypto';
import {siteImports} from './world63-pop-site-imports.mjs';
import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {gzipSync,gunzipSync} from 'node:zlib';
import {academicAssetPath,academicAssetSource,academicBodyMarker,integrateAcademicHost} from './xl32-g08-academic-host.mjs';
import {academicScope} from '../development/society/world63-academic-service-plan.mjs';

const root=fileURLToPath(new URL('../',import.meta.url)),gateway='development/society/world63-academic-service-gateway.mjs';
const read=f=>readFileSync(f,'utf8');
export const sha=value=>createHash('sha256').update(value).digest('hex');
export const moduleName='pop-academic-team-runtime.mjs',panelName=academicAssetPath.slice(1);

export async function buildAcademic(){
 const compiler=await import(process.env.XILE_SERVICE_ESBUILD_MODULE??process.env.ESBUILD_PACKAGE??'esbuild-service');
 if(compiler.version!=='0.28.2'||process.env.CITY_NATIONAL!=='1')throw Error('requires esbuild 0.28.2 and CITY_NATIONAL=1');
 const result=await compiler.build({plugins:[siteImports],absWorkingDir:root,entryPoints:[gateway],bundle:true,write:false,metafile:true,
  platform:'browser',format:'esm',target:'es2022',charset:'utf8',minify:true,treeShaking:true,
  define:{'globalThis.process':'{"env":{"CITY_NATIONAL":"1"}}'}});
 if(result.outputFiles.length!==1||Object.values(result.metafile.outputs).some(x=>x.imports.length))throw Error('non-isolated bundle');
 const code=result.outputFiles[0].text,panel=read(academicAssetSource);
 const inputs=[...new Set(Object.keys(result.metafile.inputs).filter(k=>k!=='<define:globalThis.process>')
  .map(k=>k.replace(/\?v=[A-Za-z0-9_.-]+$/,'')))].sort();
 if(inputs.some(k=>!/^(development\/society|site)\//.test(k)||/\.test\.|-fixture\.|academic-service-bootstrap|node:/.test(k))
    ||code.includes('new-synthetic-academic-database-only')||code.includes('qa-isolated='))throw Error('unexpected runtime input');
 const manifest={compiler:'esbuild@'+compiler.version,mode:'CITY_NATIONAL=1',
  inputs:Object.fromEntries(inputs.map(f=>[f,sha(readFileSync(join(root,f)))])),
  runtime:{name:moduleName,sha256:sha(code),bytes:Buffer.byteLength(code),gzip:gzipSync(code).length},
  panel:{name:panelName,sha256:sha(panel)}};
 return {code,panel,manifest};
}

function unpackAssets(text){
 const entries=[...text.matchAll(/"(\/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)];
 const result=new Map(entries.map(r=>[r[1],r[2]]));
 if(!entries.length||entries.length!==result.size)throw Error('ambiguous host assets');
 return result;
}
function replaceOnce(text,match,replacement){
 if(!match||text.split(match).length!==2)throw Error('unexpected anchor '+match?.slice(0,50));
 return text.replace(match,()=>replacement);
}
function bust(text,re){
 const all=[...text.matchAll(re)];
 if(all.length!==1)throw Error('cache version changed');
 const token=all[0][0];return replaceOnce(text,token,token+'-xl32-academic-v1');
}
export function academicHostPatch(prior,expectedMain,expectedSociety,panel){
 if(sha(prior)!==expectedMain||prior.includes('_xlAcademicTeam')||prior.includes('/pop-academic-team')||panel!==read(academicAssetSource))
  throw Error('exact unpatched Worker and panel required');
 const files=unpackAssets(prior),society='/city2d-society.js',city='/city2d.js',html='/open-world.html';
 const unpack=k=>gunzipSync(Buffer.from(files.get(k),'base64')).toString('utf8');
 const pack=s=>gzipSync(s,{level:9}).toString('base64');
 if(files.has(academicAssetPath)||sha(unpack(society))!==expectedSociety)throw Error('exact society asset required');
 const gatewayText=read(join(root,gateway));
 const guards=gatewayText.slice(gatewayText.indexOf('function active(env)'),gatewayText.indexOf('export function protectedAcademicService'))
  .replace(/^export /gm,'');
 if(!guards.startsWith('function active(env)')||!guards.includes('function academicPageEnabled')||!guards.includes('POP_ACADEMIC_TEAM_DB'))
  throw Error('academic gate source changed');
 const contract='const _xlAcademicTeam=(()=>{const academicScope='+JSON.stringify(academicScope)+';\n'+guards+
  'return {active,academicPageEnabled}})();';
 let body=replaceOnce(prior,'function qc(e)',contract+'function qc(e)');
 const after=(a,b)=>{body=replaceOnce(body,a,a+b)};
 after('if(i.pathname==="/api/world/world63/pop-pilot")return _xileProtectedPopPilot(r,o);',
  'if(i.pathname==="/api/world/world63/pop-academic-team"){if(!_xlAcademicTeam.active(o))return cp();'+
  'try{const U=await A2(r,o);if(typeof U!=="string"||U!==o.WORLD63_POP_ACADEMIC_TEAM_UID)return cp();'+
  'const M=await import("./'+moduleName+'");return await M.protectedAcademicService({enabled:true,authorize:()=>U})(r,o)}'+
  'catch{return j0("教学试点暂不可用。",503)}}');
 after('let w=!1,y=!1,','_xlAcademicTeamPage=!1,');
 after('_xlServiceKind=_xileServicePilotContract.servicePageKind(p,m,D);',
  '_xlAcademicTeamPage=_xlAcademicTeam.academicPageEnabled(p,m,D);');
 after('${_xlServiceKind?" "+G+_xileServicePilotContract.serviceEndpoint(_xlServiceKind):""}',
  '${_xlAcademicTeamPage?" "+G+"/api/world/world63/pop-academic-team":""}');
 const tag='if(E&&h&&_xlServiceKind)';
 body=replaceOnce(body,tag,'if(E&&h&&_xlAcademicTeamPage)E=(await new Response(E).text()).replace(/<body(?=\\s)/,'+
  JSON.stringify('<body '+academicBodyMarker)+');'+tag);
 const changed=[[society,integrateAcademicHost(unpack(society))],
  [city,bust(unpack(city),/city2d-society\.js\?v=[A-Za-z0-9_.-]+/g)],
  [html,bust(unpack(html),/city2d\.js\?v=[A-Za-z0-9_.-]+/g)]];
 for(const [name,text] of changed){
  const key=JSON.stringify(name)+':',extra=name===society?','+JSON.stringify(academicAssetPath)+':'+JSON.stringify(pack(panel)):'';
  body=replaceOnce(body,key+JSON.stringify(files.get(name)),key+JSON.stringify(pack(text))+extra);
 }
 const parse=spawnSync(process.execPath,['--input-type=module','--check'],{input:body,encoding:'utf8'});
 if(parse.status!==0)throw Error('invalid patched Worker syntax');
 const patched=unpackAssets(body),delta=[...files.keys()].filter(k=>files.get(k)!==patched.get(k));
 if(patched.size!==files.size+1||!patched.has(academicAssetPath)||delta.length!==3||changed.some(([k])=>!delta.includes(k)))
  throw Error('unexpected asset delta');
 return {body,report:{worker:sha(body),prior:expectedMain,priorSociety:expectedSociety,unchanged:files.size-3,
  changed:Object.fromEntries(changed.map(([k,v])=>[k,sha(v)])),added:{[academicAssetPath]:sha(panel)}}};
}
if(import.meta.main){
 const [dir,old,mainHash,societyHash]=process.argv.slice(2);
 if(!dir||![3,6].includes(process.argv.length))throw Error('new directory and optional pinned host required');
 const {code,panel,manifest}=await buildAcademic(),files={[moduleName]:code,[panelName]:panel};
 if(old){
  const {body,report}=academicHostPatch(read(old),mainHash,societyHash,panel);
  files['worker.mjs']=body;manifest.host=report;
 }
 files['academic-manifest.json']=JSON.stringify(manifest,null,2)+'\n';
 mkdirSync(dir,{mode:0o700});
 for(const [k,v] of Object.entries(files))writeFileSync(join(dir,k),v,{flag:'wx',mode:0o600});
 console.log(JSON.stringify({runtime:manifest.runtime,panel:manifest.panel,host:manifest.host}));
}
