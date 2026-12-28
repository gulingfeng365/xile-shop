// Node-only build/test of the six PRs. Read pinned files from local Git,
// never check out another branch or modify any release or application file.
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {copyFileSync,existsSync,lstatSync,mkdirSync,mkdtempSync,readdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const root=fileURLToPath(new URL('../../',import.meta.url)),dir='development/society';
const sources=[
 [685,'e9896873580eb6fefc367a0ddf87145dcd2eefe3',['pop-formal-generated-household.mjs','pop-formal-generated-household.test.mjs']],
 [762,'68bac63f09dadce35b9c17d0cf348750c329e68c',['formal-npc-day-plan.mjs','formal-npc-day-plan-candidate.sql','formal-npc-day-plan.test.mjs']],
 [849,'1dc961801c09752931ad281c81eb80eecd8af0c2',['formal-job-assessment-batch.mjs','formal-job-assessment-batch-candidate.sql',
  'formal-job-assessment-batch-native.test.mjs','formal-job-assessment-batch-workerd.test.mjs']],
 [986,'256c0b6a03cfb86e66f844d7e5f287069900c6cb',['formal-funded-vacancy-provider.mjs','formal-funded-vacancy-evidence-candidate.sql',
  'formal-funded-vacancy-native.test.mjs']],
 [992,'74129549e08d1eb58b6df39e75c7e21b46f76d34',['formal-regional-sweep-provider.mjs','formal-regional-parked.test.mjs',
  'formal-regional-sweep-native.test.mjs','formal-routine-owner-sample.mjs',
  'formal-routine-owner-sample-browser.test.py','formal-routine-current-guard-schema.sql']],
 [1021,'fa189dd275a749da2d68c5171ed6305d295b2de6',['pop-activity-incremental-queue.mjs','pop-activity-incremental-directory.mjs',
  'pop-activity-incremental-candidate.sql','pop-activity-incremental-directory-candidate.sql',
  'pop-activity-incremental-directory.test.mjs','pop-activity-incremental-native.test.mjs']]
];

const git=(...args)=>execFileSync('git',args,{cwd:root,maxBuffer:16*1024*1024,env:{...process.env,GIT_NO_LAZY_FETCH:'1'}});
function stage(folder){
 const files=git('ls-files','-z','--','development','site','database','design/world','package.json').toString().split('\0');
 for(const file of files){
  if(!/\.(?:m?js|json|sql|b64)$/.test(file))continue;
  const src=join(root,file),dest=join(folder,file);
  if(!existsSync(src)||!lstatSync(src).isFile())continue;
  mkdirSync(dirname(dest),{recursive:true});
  copyFileSync(src,dest);
 }
 const cwd=join(folder,dir);
 for(const [number,hash,files] of sources){
  for(const suffix of files){
   const name='world63-'+suffix;
   let body;
   try{body=git('show',hash+':'+dir+'/'+name)}
   catch{throw Error('Missing pinned object for #'+number+' at '+hash+' ('+name+'). Fetch that PR before composing.')}
   const target=join(cwd,name);
   if(existsSync(target)){
    if(!readFileSync(target).equals(body))throw Error('Conflicting source for #'+number+' '+name);
   }else writeFileSync(target,body,{flag:'wx'});
  }
  console.log('#'+number+' '+hash+' ('+files.length+' files)');
 }
 return cwd;
}

const entry=`
import * as household from './world63-pop-formal-generated-household.mjs';
import * as daily from './world63-formal-npc-day-plan.mjs';
import * as assessment from './world63-formal-job-assessment-batch.mjs';
import * as funded from './world63-formal-funded-vacancy-provider.mjs';
import * as regional from './world63-formal-regional-sweep-provider.mjs';
import * as directory from './world63-pop-activity-incremental-directory.mjs';
import * as queue from './world63-pop-activity-incremental-queue.mjs';
import {assembleNationalWork,nationalAssemblyAuthority} from './world63-national-assembly.mjs';
const modules=Object.freeze({household,daily,assessment,funded,regional,directory,queue});
export {nationalAssemblyAuthority};
export {bindClockedNationalLife} from './world63-national-assembly.mjs';
export {nationalWorkDispatchAuthority,createBakeryDutyOwner} from './world63-national-work-dispatch.mjs';
export {nationalEmploymentAuthority,nationalEmploymentReaders,readNationalEmployment,readEmploymentForWorkday} from './world63-national-employment.mjs';
export function createNationalWorkRuntime(env,options,authority){
 return assembleNationalWork(env,modules,options,authority);
}
`;
const sample=`
export {createRoutineOwnerSample,routineSampleFeed,routineSampleScopeDigest} from './world63-formal-routine-owner-sample.mjs';
export {createFormalRegionalSweepProvider} from './world63-formal-regional-sweep-provider.mjs';
`;
async function bundle(cwd,contents,name){
 const {build}=process.env.ESBUILD_MODULE?await import(pathToFileURL(process.env.ESBUILD_MODULE)):await import('esbuild');
 const outfile=join(cwd,name+'.mjs');
 // Canonical browser imports carry long revision strings in ?v=. These
 // are cache keys, not filenames or module variants in the isolated bundle.
 const versionedSite={name:'site-revisions',setup(builder){
  builder.onResolve({filter:/^\.{1,2}\/.*\.m?js\?v=/},({path,resolveDir})=>({path:join(resolveDir,path.split('?')[0])}));
 }};
 const r=await build({plugins:[versionedSite],stdin:{contents,sourcefile:name+'.js',resolveDir:cwd},bundle:true,platform:'browser',format:'esm',target:'es2022',
  minify:true,metafile:true,define:{'globalThis.process.env.CITY_NATIONAL':'"1"'},outfile});
 if(Object.values(r.metafile.outputs).some(o=>o.imports.length))throw Error('Incomplete Worker build');
 console.log(name,Object.values(r.metafile.outputs)[0].bytes,'bytes');
 return outfile;
}
function verify(cwd,env,names){
 execFileSync(process.execPath,['--test','--test-isolation=none',...names],
  {cwd,env,stdio:'inherit'});
}
async function main(){
 const tmp=mkdtempSync(join(tmpdir(),'national-work-'));
 try{
  const cwd=stage(tmp);
  const env={CITY_NATIONAL:'1',NATIONAL_WORK_UPSTREAM:'1',NATIONAL_SCHEDULER_UPSTREAM:'1',
   PATH:process.env.PATH,HOME:process.env.HOME,TMPDIR:tmp};
  if(process.argv.includes('--all-districts'))env.NATIONAL_ALL_DISTRICTS='1';
  const native=process.argv.includes('--native');
  const emit=process.argv.indexOf('--build'),out=emit<0?null:process.argv[emit+1];
  if(emit>=0&&(!out||out.startsWith('-')||existsSync(out)))throw Error('--build needs a new output directory');
  if(native){
   if(!process.env.MINIFLARE_MODULE||!process.env.CHROMIUM_PATH)throw Error('Set MINIFLARE_MODULE and CHROMIUM_PATH for --native');
   env.MINIFLARE_MODULE=env.MINIFLARE_PACKAGE=process.env.MINIFLARE_MODULE;
   env.CHROMIUM_PATH=process.env.CHROMIUM_PATH;
   env.FORMAL_ROUTINE_SAMPLE_RUNTIME=await bundle(cwd,sample,'regional-sample');
   env.NATIONAL_WORK_BUNDLE=await bundle(cwd,entry,'work-candidate');
  }else{
   env.QUEUE_NATIVE_SQLITE='1';
   if(out)env.NATIONAL_WORK_BUNDLE=await bundle(cwd,entry,'work-candidate');
   else{
    env.NATIONAL_WORK_BUNDLE=join(cwd,'work-candidate.mjs');
    writeFileSync(env.NATIONAL_WORK_BUNDLE,entry,{flag:'wx'});
   }
  }
  const tests=readdirSync(cwd).filter(x=>/^world63-national-(assembly|employment|scheduler|work-).*\.test\.mjs$/.test(x));
  tests.push(...['pop-formal-generated-household','formal-job-assessment-batch-native',
   'formal-regional-parked','pop-activity-incremental-directory','pop-activity-incremental-native'].map(x=>'world63-'+x+'.test.mjs'));
  if(native)tests.push('world63-formal-npc-day-plan.test.mjs','world63-formal-job-assessment-batch-workerd.test.mjs',
   'world63-formal-funded-vacancy-native.test.mjs','world63-formal-regional-sweep-native.test.mjs');
  verify(cwd,env,tests);
  // Package only the exact module that passed assembly tests. No external
  // service, HTTP entry point, scheduled event or automatic binding.
  if(out){
   const data=readFileSync(env.NATIONAL_WORK_BUNDLE);
   const manifest={kind:'national-work-owners-v1',active:false,
    sourceBase:git('rev-parse','HEAD').toString().trim(),
    sourceModified:!!git('status','--porcelain','--',dir,'site','design/world').length,
    sources:sources.map(([pr,commit])=>({pr,commit})),
    module:'national-work.mjs',length:data.length,sha256:createHash('sha256').update(data).digest('hex')};
   mkdirSync(out);
   writeFileSync(join(out,manifest.module),data,{flag:'wx'});
   writeFileSync(join(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
   console.log(JSON.stringify(manifest));
  }
 }finally{rmSync(tmp,{recursive:true,force:true})}
}
if(import.meta.main)await main();
