import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {sandbox} from '../development/society/preview.mjs';
const [file,sha]=process.argv.slice(2),hash=x=>createHash('sha256').update(x).digest('hex');
assert.equal(hash(readFileSync(file)),sha);
const {default:app}=await import(pathToFileURL(file)),env=sandbox();
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1'});
const dir=mkdtempSync(join(tmpdir(),'perspective533-')),visited=new Set();
try{
 writeFileSync(join(dir,'package.json'),'{"type":"module"}');
 async function fetchModule(name){
  if(visited.has(name))return;
  assert.match(name,/^[\w.-]+\.m?js$/);visited.add(name);
  const r=await app.fetch(new Request('https://perspective-proof.invalid/world63-assets/'+name),env);
  assert.equal(r.status,200,name);const s=await r.text();writeFileSync(join(dir,name),s);
  for(const m of s.matchAll(/(?:from\s+|import\s*)['"]\.\/([\w.-]+\.m?js)(?:\?v=[\w.-]+)?['"]/g))await fetchModule(m[1]);
 }
 await fetchModule('city2d-perspective.js');
 const test=readFileSync(new URL('./xl32-perspective-door.test.mjs',import.meta.url),'utf8').replace('../site/city2d-perspective.js','./city2d-perspective.js');
 const file=join(dir,'actual-perspective.test.mjs');writeFileSync(file,test);
 assert.equal(spawnSync(process.execPath,['--test',file],{stdio:'inherit'}).status,0);
 console.log(JSON.stringify({staticHTTPModules:visited.size,assetSHA:hash(readFileSync(join(dir,'city2d-perspective.js')))}))
}finally{env.db.close();rmSync(dir,{recursive:true,force:true})}
