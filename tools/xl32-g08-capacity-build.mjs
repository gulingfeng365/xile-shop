// Offline ESM only. It has no route, bindings, secret or deployment path.
// To test adjacent independent branches without copying their source, the
// operator can supply the exact health plan and #550 workplace entry paths.
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync,writeFileSync,mkdirSync} from 'node:fs';
import {dirname,join,resolve,basename} from 'node:path';
import {fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';

const root=fileURLToPath(new URL('../',import.meta.url));
const society=join(root,'development/society'),cities=join(root,'design/world/cities');
const hash=s=>createHash('sha256').update(s).digest('hex');
const read=p=>readFileSync(p,'utf8');
const pick=(row,keys)=>Object.fromEntries(keys.map(k=>[k,row[k]]));
const fields=['population','pupilDemand','clinicDemand','schoolSeats','clinicVisitsDay','sharedSchools','sharedClinics'];
const files=()=>readdirSync(cities).filter(n=>n.endsWith('.json')).sort();
function reduced(name){
 const src=JSON.parse(read(join(cities,name)));
 return {version:src.version,status:src.status,city:pick(src.city,['id','ordinal','name',...fields]),
  districts:src.districts.map(d=>({...pick(d,['id','tier','cityId','parentId',...fields]),
   facilities:pick(d.facilities,['school','college','vocational','research','hospital','clinic'])}))};
}
function linkedModules(){
 const aliases=new Map();
 const link=(dir,base)=>{
  const path=join(dir,base);
  if(path!==join(society,base))aliases.set(base,path);
 };
 const health='world63-health-service-plan.mjs',work='world63-workplace-space.mjs';
 const path=(setting,name)=>{
  const file=resolve(setting??join(society,name));
  if(basename(file)!==name)throw Error('invalid linked module');
  return dirname(file);
 };
 link(path(process.env.XILE_HEALTH_PLAN,health),health);
 const workplace=path(process.env.XILE_WORKPLACE_MODULE,work);
 for(const base of [work,'world63-workplace-door.mjs','world63-workplace-layout.mjs'])link(workplace,base);
 return aliases;
}
export async function buildCapacity(){
 const compiler=await import(process.env.XILE_SERVICE_ESBUILD_MODULE??'esbuild-service');
 if(compiler.version!=='0.28.2'||process.env.CITY_NATIONAL!=='1')throw Error('requires CITY_NATIONAL=1 and esbuild 0.28.2');
 const names=files(),aliases=linkedModules();
 // Resolve all shared dependencies from THIS branch. Only these four
 // optional, separately reviewed files may come from a sibling worktree.
 const linked={name:'g08-linked-services',setup(build){
  build.onResolve({filter:/world63-(workplace-(layout|space|door)|health-service-plan)\.mjs$/},args=>{
   const base=basename(args.path);
   if(aliases.has(base))return {path:join(society,base)};
  });
  build.onLoad({filter:/world63-(workplace-(layout|space|door)|health-service-plan)\.mjs$/},args=>{
   const file=aliases.get(basename(args.path));
   if(file)return {contents:read(file),loader:'js',resolveDir:society};
  });
 }};
 const entry=`
 import {serviceCoverage} from './world63-academic-service-coverage.mjs';
 import {readTeamCapacity} from './world63-academic-service-capacity-d1.mjs';
 import {planServiceRound} from './world63-academic-service-capacity.mjs';
 import {attachCampusDuty} from './world63-academic-service-campus-duty.mjs';
 import {pilotSceneMap} from './world63-occupation-pilot-scene.mjs';
 import * as workplaces from './world63-workplace-space.mjs';
 import * as health from './world63-health-service-plan.mjs';
 let cached;
 const coverage=()=>cached??=serviceCoverage(${JSON.stringify(names.map(reduced))});
 export const demandTotals=()=>coverage().totals;
 export const trialCapacity=({scope,db,readApproval})=>readTeamCapacity({scope,db,readApproval,
  map:pilotSceneMap(),health,workplaces,coverage:coverage()});
 export const districtRound=input=>planServiceRound({...input,health,workplaces,coverage:coverage()});
 export const attachCampus=input=>attachCampusDuty({...input,workplaces});`;
 const result=await compiler.build({absWorkingDir:root,stdin:{contents:entry,loader:'js',resolveDir:society},plugins:[linked],
  bundle:true,platform:'browser',format:'esm',target:'es2022',treeShaking:true,write:false,metafile:true,
  charset:'utf8',minify:true,define:{'globalThis.process':'{"env":{"CITY_NATIONAL":"1"}}'}});
 const code=result.outputFiles[0].text;
 if(result.outputFiles.length!==1||Object.values(result.metafile.outputs).some(x=>x.imports.length)||
  /node:sqlite|qa-isolated|\.test\.mjs|new-synthetic-(academic|health)-database-only/.test(code))
   throw Error('unexpected capacity runtime input');
 const inputs=[...new Set(Object.keys(result.metafile.inputs).filter(k=>!k.startsWith('<'))
  .map(k=>k.replace(/\?v=[A-Za-z0-9_.-]+$/,'')))].sort();
 if(inputs.some(k=>!/^((development\/society)|site)\//.test(k)))throw Error('non-project module');
 const manifest={compiler:'esbuild@'+compiler.version,runtime:{name:'pop-service-capacity.mjs',sha256:hash(code),
  bytes:Buffer.byteLength(code),gzip:gzipSync(code).length},
  geo:Object.fromEntries(names.map(n=>[n,hash(read(join(cities,n)))])),
  inputs:Object.fromEntries(inputs.map(k=>[k,hash(read(aliases.get(basename(k))??join(root,k)))]))};
 return {code,manifest};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(!process.argv[2])throw Error('new local output directory required');
 const {code,manifest}=await buildCapacity();
 mkdirSync(process.argv[2]);
 writeFileSync(join(process.argv[2],manifest.runtime.name),code,{flag:'wx'});
 writeFileSync(join(process.argv[2],'capacity-manifest.json'),JSON.stringify(manifest,null,2),{flag:'wx'});
 console.log(manifest.runtime);
}
