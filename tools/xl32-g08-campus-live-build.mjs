// Offline, additive candidate. No deployment, bindings or account access.
// CITY_NATIONAL=1 node tools/xl32-g08-health-build.mjs NEW_DIR [PRIOR_MAIN MAIN_SHA256 SOCIETY_SHA256]
import {createHash} from 'node:crypto';
import {siteImports} from './world63-pop-site-imports.mjs';
import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync,mkdtempDisposableSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {gzipSync,gunzipSync} from 'node:zlib';
import {tmpdir} from 'node:os';
import {campusAssetPath,campusAssetSource,campusBodyMarker,integrateCampusHost} from './xl32-g08-campus-live-host.mjs';
import {liveSchoolScopes} from '../development/society/world63-academic-campus-live.mjs';

const root=fileURLToPath(new URL('../',import.meta.url)),gateway='development/society/world63-academic-campus-live-gateway.mjs';
const read=f=>readFileSync(f,'utf8');
export const sha=value=>createHash('sha256').update(value).digest('hex');
export const moduleName='pop-campus-team-runtime.mjs',panelName=campusAssetPath.slice(1);

export async function buildCampus(){
 const compiler=await import(process.env.XILE_SERVICE_ESBUILD_MODULE??process.env.ESBUILD_PACKAGE??'esbuild-service');
 if(compiler.version!=='0.28.2'||process.env.CITY_NATIONAL!=='1')throw Error('requires esbuild 0.28.2 and CITY_NATIONAL=1');
 const {sources,plugin}=sourceOverrides();
 const result=await compiler.build({plugins:[plugin,siteImports],absWorkingDir:root,entryPoints:[gateway],bundle:true,write:false,metafile:true,
  platform:'browser',format:'esm',target:'es2022',charset:'utf8',minify:true,treeShaking:true,
  define:{'globalThis.process':'{"env":{"CITY_NATIONAL":"1"}}'}});
 if(result.outputFiles.length!==1||Object.values(result.metafile.outputs).some(x=>x.imports.length))throw Error('non-isolated bundle');
 const code=result.outputFiles[0].text,panel=read(campusAssetSource);
 const inputs=[...new Set(Object.keys(result.metafile.inputs).filter(k=>k!=='<define:globalThis.process>')
  .map(k=>k.replace(/\?v=[A-Za-z0-9_.-]+$/,'')))].sort();
 if(inputs.some(k=>!/^(development\/society|site)\//.test(k)||/\.test\.|-fixture\.|health-campus-bootstrap|node:/.test(k))
    ||code.includes('new-synthetic-health-database-only')||code.includes('qa-isolated='))throw Error('unexpected runtime input');
 const manifest={compiler:'esbuild@'+compiler.version,mode:'CITY_NATIONAL=1',
  inputs:Object.fromEntries(inputs.map(f=>[f,sha(readFileSync(join(root,f)))])),
  patchedInputs:Object.fromEntries([...sources].map(([f,v])=>[f.slice(root.length),sha(v)])),runtime:{name:moduleName,sha256:sha(code),bytes:Buffer.byteLength(code),gzip:gzipSync(code).length},
  panel:{name:panelName,sha256:sha(panel)}};
 return {code,panel,manifest};
}

// Approved source patches are compiled ONLY in the new isolated bundle. Neither
// repository shared source files nor existing released modules are changed.
function sourceOverrides(){
 const scope='development/society/world63-occupation-',base=join(root,scope);
 const check=[
 ['duty-scene','eb1d0a0e84cb689b69cdc150c1c0e9b0d3ca0b1de224ab05984423f47506ed3c','8e6ece7e45eaf5787a80cfc31d09f2a2b5e9144aea14502ff5ec229b9348a41a'],
 ['duty-d1','3b536d3e89c2f126aeab0d60d9730778655354c054c27603b800f8ca52b5078c','111a28e1e49600bd40b5df627a79e6adeaf52de2bd06f5da1cbef91a1e90d557'],
 ['pilot-scene','63d2f3a5399ff0db758c2422fa6c858526599ff681497a1303131d840c55a301','084867b0add05c7e5bc6fc253caf0155d00d339ea39dfc87b7c4bd4119e5e710']
 ];
 const campus=read(join(root,'tools/xl32-g08-campus-station.patch'));
 if(sha(campus)!=='f8ceb474fe5573ed66331f488b55200cdb8fd821834413ca2d9a69457a479efc')throw Error('unreviewed campus patch');
 using temp=mkdtempDisposableSync(join(tmpdir(),'campus-bundle-'));
 const sources=new Map();
 for(const [name,...digests] of check){
  const file=base+name+'.mjs';let value=readFileSync(file);
  if(sha(value)!==digests[0])throw Error('shared source drift '+name);
  let steps=[campus].filter(p=>p.includes('--- a/'+scope+name+'.mjs'));
  if(steps.length!==digests.length-1)throw Error('patch receipt count');
  steps.forEach((patch,i)=>{
   const fragment=patch.split(/(?=^--- a\/)/m).find(x=>x.startsWith('--- a/'+scope+name+'.mjs\n'));
   if(!fragment)throw Error('missing source patch');
   const f=join(temp.path,name+i+'.mjs'),p=f+'.patch';writeFileSync(f,value);writeFileSync(p,fragment);
   const result=spawnSync('patch',['--silent','--batch','--reject-file=-','--fuzz=0','--output=-','--input='+p,f],{timeout:5000});
   if(result.status!==0||sha(result.stdout)!==digests[i+1])throw Error('patch digest mismatch '+name);
   value=result.stdout;
  });
  sources.set(file,value.toString('utf8'));
 }
 return {sources,plugin:{name:'approved-campus-owner',setup(build){build.onLoad({filter:/world63-occupation-(?:duty-scene|duty-d1|pilot-scene|clinic-pilot)\.mjs$/},args=>sources.has(args.path)?{contents:sources.get(args.path),loader:'js',resolveDir:dirname(args.path)}:undefined)}}};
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
 const token=all[0][0];return replaceOnce(text,token,token+'-xl32-campus-'+sha(text).slice(0,12));
}
export function campusHostPatch(prior,expectedMain,expectedSociety,panel){
 if(sha(prior)!==expectedMain||prior.includes('_xlCampusTeam')||prior.includes('/pop-campus-team')||panel!==read(campusAssetSource))
  throw Error('exact unpatched Worker and panel required');
 const files=unpackAssets(prior),society='/city2d-society.js',city='/city2d.js',html='/open-world.html';
 const unpack=k=>gunzipSync(Buffer.from(files.get(k),'base64')).toString('utf8');
 const pack=s=>gzipSync(s,{level:9}).toString('base64');
 if(files.has(campusAssetPath)||sha(unpack(society))!==expectedSociety)throw Error('exact society asset required');
 const gatewayText=read(join(root,gateway));
 const guards=gatewayText.slice(gatewayText.indexOf('const bound='),gatewayText.indexOf('const actionsList='))
  .replace(/^export /gm,'');
 if(!guards.startsWith('const bound=')||!guards.includes('function campusPageEnabled')||!guards.includes('POP_CAMPUS_TEAM_'))
  throw Error('health gate source changed');
 const contract='const _xlCampusTeam=(()=>{const liveSchoolScopes='+JSON.stringify(liveSchoolScopes)+';\n'+guards+
  'return {bound,campusPageEnabled}})();';
 const patches=[];let body=prior;
 const change=(a,b)=>{if(prior.split(a).length!==2)throw Error('original delta anchor drift');patches.push([prior.indexOf(a),a.length,b]);body=replaceOnce(body,a,b)};
 change('function qc(e)',contract+'function qc(e)');
 const after=(a,b)=>change(a,a+b);
 after('if(i.pathname==="/api/world/world63/pop-pilot")return _xileProtectedPopPilot(r,o);',
  'if(i.pathname==="/api/world/world63/pop-campus-team"){if(!_xlCampusTeam.bound(o,Number(i.searchParams.get("campus"))))return cp();'+
  'try{const U=await A2(r,o);if(typeof U!=="string"||U!==o.WORLD63_POP_CAMPUS_TEAM_UID)return cp();'+
  'const M=await import("./'+moduleName+'");return await M.protectedCampusService({enabled:true,authorize:()=>U})(r,o)}'+
  'catch{return j0("六校区教学试点暂不可用。",503)}}');
 after('let w=!1,y=!1,','_xlCampusTeamPage=!1,');
 after('_xlServiceKind=_xileServicePilotContract.servicePageKind(p,m,D);',
  '_xlCampusTeamPage=_xlCampusTeam.campusPageEnabled(p,m,D);');
 after('${_xlServiceKind?" "+G+_xileServicePilotContract.serviceEndpoint(_xlServiceKind):""}',
  '${_xlCampusTeamPage?" "+G+"/api/world/world63/pop-campus-team":""}');
 const tag='if(E&&h&&_xlServiceKind)';
 change(tag,'if(E&&h&&_xlCampusTeamPage)E=(await new Response(E).text()).replace(/<body(?=\\s)/,'+
  JSON.stringify('<body '+campusBodyMarker)+');'+tag);
 const changed=[[society,integrateCampusHost(unpack(society))],
  [city,bust(unpack(city),/city2d-society\.js\?v=[A-Za-z0-9_.-]+/g)],
  [html,bust(unpack(html),/city2d\.js\?v=[A-Za-z0-9_.-]+/g)]];
 for(const [name,text] of changed){
  const key=JSON.stringify(name)+':',extra=name===society?','+JSON.stringify(campusAssetPath)+':'+JSON.stringify(pack(panel)):'';
  change(key+JSON.stringify(files.get(name)),key+JSON.stringify(pack(text))+extra);
 }
 const parse=spawnSync(process.execPath,['--input-type=module','--check'],{input:body,encoding:'utf8'});
 if(parse.status!==0)throw Error('invalid patched Worker syntax');
 const patched=unpackAssets(body),assetDelta=[...files.keys()].filter(k=>files.get(k)!==patched.get(k));
 if(patched.size!==files.size+1||!patched.has(campusAssetPath)||assetDelta.length!==3||changed.some(([k])=>!assetDelta.includes(k)))
  throw Error('unexpected asset delta');
 const delta=patches.sort((a,b)=>b[0]-a[0]);let reconstructed=prior;for(const [i,len,replacement] of delta)reconstructed=reconstructed.slice(0,i)+replacement+reconstructed.slice(i+len);if(reconstructed!==body)throw Error('delta mismatch');
 return {body,delta,report:{worker:sha(body),prior:expectedMain,priorSociety:expectedSociety,unchanged:files.size-3,
  changed:Object.fromEntries(changed.map(([k,v])=>[k,sha(v)])),added:{[campusAssetPath]:sha(panel)}}};
}
if(import.meta.main){
 const [dir,old,mainHash,societyHash]=process.argv.slice(2);
 if(!dir||![3,6].includes(process.argv.length))throw Error('new directory and optional pinned host required');
 const {code,panel,manifest}=await buildCampus(),files={[moduleName]:code,[panelName]:panel};
 if(old){
  const {body,report,delta}=campusHostPatch(read(old),mainHash,societyHash,panel);
  files['worker.mjs']=body;files['campus-delta.json']=JSON.stringify(delta);manifest.host=report;
 }
 files['campus-manifest.json']=JSON.stringify(manifest,null,2)+'\n';
 mkdirSync(dir,{mode:0o700});
 for(const [k,v] of Object.entries(files))writeFileSync(join(dir,k),v,{flag:'wx',mode:0o600});
 console.log(JSON.stringify({runtime:manifest.runtime,panel:manifest.panel,host:manifest.host}));
}
