import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {sandbox} from '../development/society/preview.mjs';
const [file,expected,mode='fixed']=process.argv.slice(2);
const hash=x=>createHash('sha256').update(x).digest('hex');
assert.equal(hash(readFileSync(file)),expected);
const {default:app}=await import(pathToFileURL(file));
const env=sandbox();Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1'});
const dir=mkdtempSync(join(tmpdir(),'art514-'));
try{
 writeFileSync(join(dir,'package.json'),'{"type":"module"}');
 for(const name of ['city2d-build-art.js','city2d-build-model.js','city2d-home-interior.js','city2d.js']){
  const r=await app.fetch(new Request('https://art-qa.invalid/world63-assets/'+name),env);
  assert.equal(r.status,200);const s=await r.text();writeFileSync(join(dir,name),s);
  console.log(name,hash(s));
 }
 const {generate}=await import(pathToFileURL(join(dir,'city2d-build-model.js')));
 const {paintHome}=await import(pathToFileURL(join(dir,'city2d-build-art.js')));
 const plan=generate('art-0');plan.labels={'30_90':'卧室','288_90':'会客与用餐','30_308':'阅读角'};
 const labels=[];
 const ctx=new Proxy({fillText(s){labels.push(s)},createRadialGradient(){return{addColorStop(){}}}},{get:(o,k)=>o[k]??(()=>{})});
 if(mode==='old')assert.throws(()=>paintHome(ctx,plan),/suite is not defined/);
 else{
  paintHome(ctx,plan);assert.deepEqual(labels.filter(s=>s!=='出 门 ↓'),['卧室','会客与用餐','阅读角']);
  const test=readFileSync(new URL('city2d-team3-build-art.test.mjs',import.meta.url),'utf8').replaceAll('../site/','./');
  const testFile=join(dir,'actual-packed-art.test.mjs');writeFileSync(testFile,test);
  const p=spawnSync(process.execPath,['--test',testFile],{stdio:'inherit'});assert.equal(p.status,0);
 }
 console.log(mode+' official exact static-response exercise passed');
}finally{env.db.close();rmSync(dir,{recursive:true,force:true})}
