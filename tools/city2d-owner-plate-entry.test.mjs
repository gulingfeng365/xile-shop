import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';

test('both release asset templates embed exactly one empty owner-plate output in the actual dashboard',()=>{
 // Same generator and flag used by build-world63-cutover.sh.
 const cwd=fileURLToPath(new URL('..',import.meta.url));
 const source=execFileSync('python',['tools/build-city2d-worker.py','--world63-owner-rollout'],{cwd,encoding:'utf8',maxBuffer:10*1024*1024});
 const first=source.split('\n')[0];
 assert.match(first,/^const files = \{.*\};$/);
 const files=JSON.parse(first.slice('const files = '.length,-1));
 assert.equal(files['/city2d.html'],undefined,'national Worker aliases /city2d, it does not serve the legacy template');
 for(const path of ['/open-world.html','/city2d.html']){
  const bundled=path==='/open-world.html';
  const html=bundled?gunzipSync(Buffer.from(files[path],'base64')).toString():
   readFileSync(new URL('../site/city2d.html',import.meta.url),'utf8');
  assert.equal((html.match(/id="vehiclePlate"/g)??[]).length,1,path);
  if(bundled&&process.env.WORLD63_BUILT_WORKER)assert.ok(readFileSync(process.env.WORLD63_BUILT_WORKER,'utf8').includes(files[path]),path+' missing from built Worker');
  assert.match(html,/<div id="dashboard" hidden><output id="speedometer"><\/output><output id="vehiclePlate" aria-label="本车正式车牌" hidden><\/output>/,path);
  if(path==='/open-world.html'){
   assert.match(html,/<body data-world63-owner-play data-world63-map-loading>/);
   assert.match(html,/\/world63-assets\/city2d\.js\?v=/);
  }
 }
});
