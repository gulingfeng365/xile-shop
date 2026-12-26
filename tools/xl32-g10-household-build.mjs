// Offline, additive candidate for #32. No deployment and no edits to the
// existing Worker, world, bindings or shared sources. Pin both host digests.
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {householdAssetPath,householdBodyMarker,integrateHouseholdHost} from './xl32-g10-household-host.mjs';
import {householdScope,householdBinding,householdPage} from '../development/society/world63-household-demand-gateway.mjs';
import {householdExperiencePath} from '../development/society/world63-household-demand-experience.mjs';

const root=fileURLToPath(new URL('../',import.meta.url)),name='development/society/world63-household-demand-';
export const sha=value=>createHash('sha256').update(value).digest('hex');
export const moduleName='pop-household-pilot-runtime.mjs',panelName=householdAssetPath.slice(1);
export async function buildHousehold(){
 const compiler=await import(process.env.XILE_SERVICE_ESBUILD_MODULE??process.env.ESBUILD_PACKAGE??'esbuild-service');
 if(compiler.version!=='0.28.2'||process.env.CITY_NATIONAL!=='1')throw Error('requires esbuild 0.28.2 and CITY_NATIONAL=1');
 const inputs=new Set();
 async function compile(file){
  const result=await compiler.build({absWorkingDir:root,entryPoints:[name+file+'.mjs'],bundle:true,write:false,metafile:true,
   platform:'browser',format:'esm',target:'es2022',charset:'utf8',minify:true,treeShaking:true,
   define:{'globalThis.process':'{"env":{"CITY_NATIONAL":"1"}}'}});
  if(result.outputFiles.length!==1||Object.values(result.metafile.outputs).some(o=>o.imports.length))throw Error('external dependency');
  for(const path of Object.keys(result.metafile.inputs)){
   if(path==='<define:globalThis.process>')continue;
   const clean=path.replace(/\?v=[A-Za-z0-9_.-]+$/,'');
   if(clean!=='development/freedom/mind/relationship.mjs'&&!/^(development\/(society|freedom\/shark)|site)\//.test(clean)||/\.test\.|-fixture\.|preview\.mjs|node:/.test(clean))
    throw Error('unexpected input '+clean);
   inputs.add(clean);
  }
  const text=result.outputFiles[0].text;
  if(/qa-isolated=|employment-fixture|temporary-household-bootstrap/.test(text))throw Error('test-only content');
  return text;
 }
 const code=await compile('gateway'),panel=await compile('panel');
 const item=(name,s)=>({name,sha256:sha(s),bytes:Buffer.byteLength(s),gzip:gzipSync(s).length});
 return {code,panel,manifest:{compiler:'esbuild@'+compiler.version,mode:'CITY_NATIONAL=1',
  inputs:Object.fromEntries([...inputs].sort().map(f=>[f,sha(readFileSync(join(root,f)))])),
  runtime:item(moduleName,code),panel:item(panelName,panel)}};
}

function assets(s){
 const pairs=[...s.matchAll(/"(\/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)];
 const map=new Map(pairs.map(x=>[x[1],x[2]]));
 if(!map.size||pairs.length!==map.size)throw Error('ambiguous asset map');
 return map;
}
function once(s,anchor,replacement){
 if(!anchor||s.split(anchor).length!==2)throw Error('household host anchor changed '+anchor?.slice(0,40));
 return s.replace(anchor,()=>replacement);
}
function fresh(s,pattern){
 const matches=[...s.matchAll(pattern)];
 if(matches.length!==1)throw Error('ambiguous cache key');
 const token=matches[0][0];return once(s,token,token+'-xl32-household-v1');
}

export function householdHostPatch(prior,expectedMain,expectedSociety,panel,expectedPanel){
 if(sha(prior)!==expectedMain||sha(panel)!==expectedPanel||prior.includes('_xlHousehold')||prior.includes(householdExperiencePath))
  throw Error('exact, unpatched host and panel required');
 const old=assets(prior),dialog='/city2d-society.js',city='/city2d.js',html='/open-world.html';
 const unpack=k=>gunzipSync(Buffer.from(old.get(k),'base64')).toString('utf8');
 const pack=s=>gzipSync(s,{level:9}).toString('base64');
 if(old.has(householdAssetPath)||sha(unpack(dialog))!==expectedSociety)throw Error('exact unused society host required');
 const gate='const _xlHousehold=(()=>{const householdScope='+JSON.stringify(householdScope)+';'+householdBinding.toString()+
  householdPage.toString()+';return {householdBinding,householdPage}})();';
 let body=once(prior,'function qc(e)',gate+'function qc(e)');
 const after=(anchor,added)=>{body=once(body,anchor,anchor+added)};
 after('if(i.pathname==="/api/world/world63/pop-pilot")return _xileProtectedPopPilot(r,o);',
  'if(i.pathname==="'+householdExperiencePath+'"){const B=_xlHousehold.householdBinding(o);if(!B)return cp();'+
  'try{const U=await A2(r,o);if(typeof U!=="string"||U!==B.uid)return cp();'+
  'const M=await import("./'+moduleName+'");return await M.createProtectedHouseholdPilot({enabled:true,authorize:()=>U})(r,o)}'+
  'catch{return j0("家庭试点暂不可用。",503)}}');
 after('let w=!1,y=!1,','_xlHouseholdPage=!1,');
 after('_xlServiceKind=_xileServicePilotContract.servicePageKind(p,m,D);','_xlHouseholdPage=_xlHousehold.householdPage(p,m,D);');
 after('${_xlServiceKind?" "+G+_xileServicePilotContract.serviceEndpoint(_xlServiceKind):""}',
  '${_xlHouseholdPage?" "+G+"'+householdExperiencePath+'":""}');
 const tag='if(E&&h&&_xlServiceKind)';
 body=once(body,tag,'if(E&&h&&_xlHouseholdPage)E=(await new Response(E).text()).replace(/<body(?=\\s)/,'+
  JSON.stringify('<body '+householdBodyMarker)+');'+tag);
 const changed=[[dialog,integrateHouseholdHost(unpack(dialog))],
  [city,fresh(unpack(city),/city2d-society\.js\?v=[A-Za-z0-9_.-]+/g)],
  [html,fresh(unpack(html),/city2d\.js\?v=[A-Za-z0-9_.-]+/g)]];
 for(const [name,s] of changed){
  const key=JSON.stringify(name)+':',extra=name===dialog?','+JSON.stringify(householdAssetPath)+':'+JSON.stringify(pack(panel)):'';
  body=once(body,key+JSON.stringify(old.get(name)),key+JSON.stringify(pack(s))+extra);
 }
 const check=spawnSync(process.execPath,['--input-type=module','--check'],{input:body,encoding:'utf8'});
 if(check.status!==0)throw Error('invalid candidate syntax');
 const next=assets(body),delta=[...old.keys()].filter(k=>next.get(k)!==old.get(k));
 if(next.size!==old.size+1||!next.has(householdAssetPath)||delta.length!==3||changed.some(([k])=>!delta.includes(k)))
  throw Error('unexpected delta');
 return {body,report:{prior:expectedMain,priorSociety:expectedSociety,worker:sha(body),unchanged:old.size-3,
  changed:Object.fromEntries(changed.map(([k,s])=>[k,sha(s)])),added:{[householdAssetPath]:sha(panel)}}};
}
if(import.meta.main){
 const [out,old,mainHash,societyHash]=process.argv.slice(2);
 if(!out||![3,6].includes(process.argv.length))throw Error('new directory and optional pinned host required');
 const {code,panel,manifest}=await buildHousehold(),files={[moduleName]:code,[panelName]:panel};
 if(old){
  const {body,report}=householdHostPatch(readFileSync(old,'utf8'),mainHash,societyHash,panel,manifest.panel.sha256);
  files['worker.mjs']=body;manifest.host=report;
 }
 files['household-manifest.json']=JSON.stringify(manifest,null,2)+'\n';
 mkdirSync(out,{mode:0o700});
 for(const [k,v] of Object.entries(files))writeFileSync(join(out,k),v,{flag:'wx',mode:0o600});
 console.log(JSON.stringify({runtime:manifest.runtime,panel:manifest.panel,host:manifest.host}));
}
