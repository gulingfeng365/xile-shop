import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {sandbox} from '../development/society/preview.mjs';
const [file,sha,mode='fixed']=process.argv.slice(2),hash=x=>createHash('sha256').update(x).digest('hex');
assert.equal(hash(readFileSync(file)),sha);
const {default:app}=await import(pathToFileURL(file)),env=sandbox();
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1'});
const dir=mkdtempSync(join(tmpdir(),'stick533-'));
try{
 const read=async name=>{const r=await app.fetch(new Request('https://stick-proof.invalid/world63-assets/'+name),env);assert.equal(r.status,200);return r.text()};
 const module=await read('city2d-map-hud.js'),p=join(dir,'hud.mjs');writeFileSync(p,module);
 const {stickFromDelta,stickGeometry}=await import(pathToFileURL(p));
 const g=stickGeometry(72),jump=Math.hypot(stickFromDelta(g.deadzone+.01,0,g).x);
 if(mode==='old')assert.ok(jump>.25);
 else{
  assert.ok(jump<.001);assert.equal(hash(module),hash(readFileSync(new URL('../site/city2d-map-hud.js',import.meta.url))));
  const drive=await read('city2d-drive-practice.js'),city=await read('city2d.js');
  assert.match(drive,/city2d-map-hud\.js\?v=[\w.-]+-stick533-/);
  assert.match(city,/city2d-map-hud\.js\?v=[\w.-]+-stick533-/);
  assert.match(city,/city2d-drive-practice\.js\?v=[\w.-]+-stick533-/);
  const test=readFileSync(new URL('./xl32-stick-deadzone.test.mjs',import.meta.url),'utf8').replace('../site/city2d-map-hud.js',pathToFileURL(p).href);
  const file=join(dir,'actual-hud.test.mjs');writeFileSync(file,test);
  assert.equal(spawnSync(process.execPath,['--test',file],{stdio:'inherit'}).status,0);
 }
 console.log(JSON.stringify({mode,moduleHash:hash(module),deadzoneBoundarySpeed:jump}));
}finally{env.db.close();rmSync(dir,{recursive:true,force:true})}
