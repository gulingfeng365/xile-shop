import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {gunzipSync} from 'node:zlib';
import {spawnSync} from 'node:child_process';

const packed=spawnSync('python3',['tools/build-city2d-worker.py','--world63-owner-rollout'],{encoding:'utf8',maxBuffer:16*1024*1024});
assert.equal(packed.status,0,packed.stderr);
function asset(p){
 const match=packed.stdout.match(new RegExp(JSON.stringify(p)+'\\s*:\\s*"([^"]+)"'));
 assert.ok(match,'compiled official asset '+p);
 return gunzipSync(Buffer.from(match[1],'base64')).toString();
}
test('official cabinet thumbnails participate in their own card flow and keep the accessible 44 px close',()=>{
 const style=asset('/city2d.css'),bag=asset('/city2d-pocket.js');
 assert.match(style,/\.kitCatalogue \.cabinetThumbnail,#inventory \.cabinetThumbnail\{\s*position:static;inset:auto;display:block;flex:0 0 auto;width:46px;height:auto/);
 assert.match(style,/#inventory #mapKitCatalogue section button\{\s*min-width:0;min-height:58px;[^}]*display:flex/);
 assert.match(style,/#inventory \.inventoryHeading button\{\s*width:44px;min-width:44px;min-height:44px;padding:0;margin:0/);
 assert.match(bag,/variant==='map'\?'mapKitCatalogue':'kitCatalogue'/);
 assert.match(bag,/b\.disabled=!f;[\s\S]*?if\(!f\)return;close\(\);travel\(index,i\)/);
});

test('the official touch disclosure folds only camera controls; desktop keyboard and movement remain available',()=>{
 const map=asset('/open-world.html'),script=asset('/city2d.js'),style=asset('/city2d.css');
 for(const id of ['stick','thumb','run','jump','everyday','quick','bearing','trip','vehicle','pocket','zoom','orbit','eyeToggle','pin']){
  assert.ok(map.includes('id="'+id+'"'),id);
 }
 assert.match(script,/viewToggle\.setAttribute\('aria-controls','zoom orbit eyeToggle(?: mapPresentationEnter)?'\)/);
 assert.match(script,/viewToggle\.setAttribute\('aria-expanded',String\(open\)\)/);
 assert.match(script,/set\(false,true\)/);
 assert.match(style,/#viewToolsToggle,#mapToolsToggle\{display:none\}[\s\S]*@media \(max-width:680px\)/);
 assert.match(style,/\.world:not\(\.eye-level\):not\(\[data-view-tools-open\]\) :is\(#zoom,#orbit\)\{display:none\}/);
 assert.match(map,/<div id="tools">[\s\S]*id="eyeToggle"/);
 assert.doesNotMatch(style,/not\(\[data-view-tools-open\]\)[^{}]*#(?:stick|bearing|quick|run|trip)/);
 const ordinary=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 assert.match(ordinary,/worldViewport\.classList\.add\('eye-level'\)/);
});
