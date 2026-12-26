// R493 only. No network, remote handles, credentials, activation or database writes.
// CITY_NATIONAL=1 XILE_HEALTH_TOOLS=<pinned tools directory> node tools/xl32-g08-r493-stage.mjs MODE INPUT NEW_DIR
import {readFileSync,writeFileSync,mkdirSync,readdirSync,realpathSync,existsSync} from 'node:fs';
import {dirname,join,isAbsolute,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {gzipSync,gunzipSync} from 'node:zlib';
import {buildAcademic,academicHostPatch,sha} from './xl32-g08-academic-build.mjs';
import * as academicStore from './xl32-g08-academic-store.mjs';
import {academicScope} from '../development/society/world63-academic-service-plan.mjs';

const original={
 'worker.mjs':'d71b9c55e1d68f74a075590cc0145cc491bdda328a8a48ee965c914d84ef1962',
 'pop-lifecycle-pilot-runtime.mjs':'c74c373a3909955635659e242eb1e3794d31e7b5c725e42ee78a0c1c8fdfb035',
 'pop-named-market-runtime.mjs':'385ebef1ae9becbf3b7e5f912eff68d6734640e552c9e23468395d2d06a8baf8',
 'pop-pilot-runtime.mjs':'0c523b87806b466bb3d2266887cfeb465db5e31d1a041a83c877ab2ba3f56803',
 'pop-retail-pilot-runtime.mjs':'bafb9515349e165291d41c397690e87177c732599d7ed5d600b0fecf584f141c',
 'pop-service-pilot-runtime.mjs':'b75ab454bd50ba5b6de41c10469e416e1abba01686db0af837e9c45f3ed34eb5'
};
const society='ac19345df8387d2e756a5b1d94d28636cd22575f5c5e411ed48327d7a9e7f950';
const candidates={
 'health-v1-academic-v1':'ecb1ed7610b105009db3eece4e72bc6b616e13f8787a6cf077a2589dfaec5f5c',
 'health-v2-academic-v1':'0bd08587efc718b1ba5df729262e10a00cf30e9c4762c342ee4b2f3fa3fa34a7'
};
const academic={
 commit:'15644775d67efde4864d4891365bd04e1296ad41',pilotId:'trial-academic-city2',epoch:'synthetic.pop.academic.city2.v1',
 runtime:'a7884e76101d64d3542e79de05ee1bc880948efbffcafaaa6a30022155588e6c',
 panel:'e796bc18d3e6bb2f33333f2e12804ea3709c7df45bcfd4638c90fea6a0e328c4',
 schema:'b690343dfdd86b4c670ec6e35b98271fb4de0a9b747ca979953d3bd6f65dee1c',
 bootstrap:'80dd3c398512cfdd3a791193af9a6dda4793f74172f73e67d619f4fb3168b8b7',
 statements:95,paidStaff:4
};
const health={
 'health-v1-academic-v1':{
  commit:'4e79da1a9033bbe181a414cce95043bddce181dc',pilotId:'trial-health-city1',epoch:'synthetic.pop.health.city1.v1',
  runtime:'7889789f9ac45135a5403ada0a2dfc374d62c0e6da318ef61a5db2483fd5ead4',
  panel:'faaaf24d0ff6c5ae10befcc0d0e6b5793526d8087d5b6d0dceb96169c6234d82',
  schema:'78f79e17d72932e40fd8723432cbb2e3c62b87a2ed687fcc993b50d209163a02',
  bootstrap:'162723578b27737c159b4b773239f0344ed1a545cec0a4cb62f26318ff7adcce',
  statements:91,paidStaff:1
 },
 'health-v2-academic-v1':{
  commit:'5365434a83c43d71c949ac5c078ea83b6d0b1600',pilotId:'trial-health-city1',epoch:'synthetic.pop.health.city1.v2',
  runtime:'835739630f51f2a41d82920c40f7cc57d5bf782eaabb0e406eaa9b156915b9d9',
  panel:'8f556c961a1a44fe0e6d85ae746aed7b8095bd0fbb5d8e18167d113d4a28da5a',
  schema:'cceadfd54b1d8ec710539c17c4d55fe970b956405dbc906fd74ccfcc55936776',
  bootstrap:'188498129d292dbbf3ed459f247793b78fe4fdf01d3522b9cac75409dcb531d7',
  statements:95,paidStaff:11
 }
};
const read=(dir,name)=>readFileSync(join(dir,name),'utf8');
function requireMatch(ok,name){if(!ok)throw Error('R493 candidate mismatch: '+name)}
const dbMode='isolated-nonplayer-v1';
const ownTools=fileURLToPath(new URL('.',import.meta.url));
const root=name=>'../development/society/world63-'+name+'-service-';
const versions=mode=>{
 requireMatch(Object.hasOwn(health,mode),'choose health-v1-academic-v1 or health-v2-academic-v1');
 return {health:health[mode],academic};
};
function sourceCheck(kind,dir,version){
 requireMatch(sha(read(dir,root(kind)+'bootstrap.mjs'))===version.bootstrap,kind+' service version');
}
export async function loadSources(mode,dir=process.env.XILE_HEALTH_TOOLS){
 const pins=versions(mode);
 requireMatch(typeof dir==='string'&&isAbsolute(dir),'absolute XILE_HEALTH_TOOLS');
 sourceCheck('health',dir,pins.health);
 sourceCheck('academic',ownTools,pins.academic);
 const load=s=>import(pathToFileURL(join(dir,s)));
 const {healthScope}=await load(root('health')+'plan.mjs');
 const healthBuild=await load('xl32-g08-health-build.mjs');
 const healthStore=await load('xl32-g08-health-store.mjs');
 const trials={
  health:{scope:healthScope,store:healthStore,build:healthBuild.buildHealth,patch:healthBuild.healthHostPatch,
   schema:healthStore.healthSchema(),setup:healthStore.initializeApprovedHealthStore},
  academic:{scope:academicScope,store:academicStore,build:buildAcademic,patch:academicHostPatch,
   schema:academicStore.academicSchema(),setup:academicStore.initializeApprovedAcademicStore}
 };
 for(const [kind,v] of Object.entries(trials)){
  const p=pins[kind];
  requireMatch(v.scope.mode===dbMode&&v.scope.pilotId===p.pilotId&&v.scope.epoch===p.epoch,kind+' epoch');
  requireMatch(v.schema.length===p.statements&&sha(JSON.stringify(v.schema))===p.schema,kind+' database schema');
 }
 return trials;
}
function readModules(dir,pins){
 const files=readdirSync(dir).filter(n=>n.endsWith('.mjs'));
 requireMatch(files.length===Object.keys(pins).length&&files.every(n=>Object.hasOwn(pins,n)),'module set');
 const output={};
 for(const [name,digest] of Object.entries(pins)){
  const source=read(dir,name);
  requireMatch(sha(source)===digest,name);
  output[name]=source;
 }
 return output;
}
export function readCandidate(mode,dir){
 const pins=versions(mode);
 const expected={...original,'worker.mjs':candidates[mode],
  'pop-health-team-runtime.mjs':pins.health.runtime,'pop-academic-team-runtime.mjs':pins.academic.runtime};
 const files=readModules(dir,expected),manifest=JSON.parse(read(dir,'stage.json'));
 requireMatch(manifest.base==='R493'&&manifest.mode===mode&&manifest.localOnly===true&&manifest.requiresFreshIndependentStores===true&&
  JSON.stringify(manifest.versions)===JSON.stringify(pins)&&JSON.stringify(manifest.rollback)===JSON.stringify(original)&&
  JSON.stringify(manifest.modules)===JSON.stringify(expected),'recorded versions');
 return {files,manifest};
}
function assets(body){
 const all=[...body.matchAll(/"(\/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)];
 const table=new Map(all.map(row=>[row[1],row[2]]));
 requireMatch(all.length===table.size,'duplicate embedded assets');
 return table;
}
function assetDelta(before,after,pins){
 const a=assets(before),b=assets(after),changed={},added={};
 const digest=k=>sha(gunzipSync(Buffer.from(b.get(k),'base64')));
 requireMatch(a.size===186&&b.size===188,'asset count');
 for(const [k,v] of a)if(v!==b.get(k))changed[k]=digest(k);
 for(const k of b.keys())if(!a.has(k))added[k]=digest(k);
 requireMatch(Object.keys(changed).sort().join(',')==='/city2d-society.js,/city2d.js,/open-world.html','unrelated asset change');
 for(const [kind,pin] of Object.entries(pins))
  requireMatch(added['/city2d-'+kind+'-service-panel.js']===pin.panel,kind+' embedded panel');
 return {unchanged:a.size-Object.keys(changed).length,changed,added};
}
export async function compose(mode,input){
 const pins=versions(mode),files=readModules(input,original),prior=files['worker.mjs'];
 const trials=await loadSources(mode);
 let body=prior,mainHash=original['worker.mjs'],societyHash=society;
 for(const [kind,source] of Object.entries(trials)){
  const {code,panel,manifest}=await source.build(),pin=pins[kind];
  requireMatch(manifest.runtime.name==='pop-'+kind+'-team-runtime.mjs'&&sha(code)===pin.runtime&&sha(panel)===pin.panel,
   kind+' compiled output');
  const stage=source.patch(body,mainHash,societyHash,panel);
  body=stage.body;mainHash=stage.report.worker;societyHash=stage.report.changed['/city2d-society.js'];
  files[manifest.runtime.name]=code;
 }
 files['worker.mjs']=body;
 requireMatch(sha(body)===candidates[mode],'exact combined Worker');
 const manifest={base:'R493',mode,localOnly:true,requiresFreshIndependentStores:true,rollback:original,
  priorSociety:society,versions:pins,assets:assetDelta(prior,body,pins),
  modules:Object.fromEntries(Object.entries(files).map(([k,v])=>[k,sha(v)])),
  compressedBytes:Object.values(files).reduce((s,v)=>s+gzipSync(v).length,0)};
 return {manifest,files};
}
export async function stage(mode,input,output){
 requireMatch(!!input&&!!output&&!existsSync(output),'distinct input and new output required');
 const base=realpathSync(input),parent=realpathSync(dirname(output));
 requireMatch(parent!==base&&!parent.startsWith(base+sep),'do not write inside the original bundle');
 const {manifest,files}=await compose(mode,input);
 mkdirSync(output,{mode:0o700});
 for(const [name,source] of Object.entries({...files,'stage.json':JSON.stringify(manifest,null,2)+'\n'}))
  writeFileSync(join(output,name),source,{flag:'wx',mode:0o600});
 readCandidate(mode,output);
 return manifest;
}
if(import.meta.main){
 const [mode,input,output,...other]=process.argv.slice(2);
 requireMatch(!other.length,'unexpected arguments');
 const m=await stage(mode,input,output);
 console.log(JSON.stringify({mode,worker:m.modules['worker.mjs'],assets:m.assets,compressedBytes:m.compressedBytes}));
}
