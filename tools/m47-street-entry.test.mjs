// Source contracts only. These checks neither import a game module nor create a page.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=path=>readFileSync(new URL('../site/'+path,import.meta.url),'utf8');
const street=path=>read('three-walk/'+path);
test('street aliases share one set of controls and load room code only on demand',()=>{
 const html=street('index.html');
 assert.equal(read('explore.html').replace('<base href="/three-walk/">\n',''),html);
 const ids=Array.from(html.matchAll(/\bid="([^"]+)"/g),m=>m[1]);
 assert.equal(new Set(ids).size,ids.length);
 for(const id of ['interior-view','interior-world','interior-service','interior-exit',
    'interior-talk','interior-stick','interior-stick-thumb','weather-open','weather-panel','exp-weather-mount'])
   assert.ok(ids.includes(id),id);
 assert.doesNotMatch(html,/src="[^"]*interior\.js/);
 for(const tag of html.matchAll(/<(?:script|link)\b[^>]*(?:src|href)="([^"?]+)/g)){
   const path=tag[1];assert.ok(path.startsWith('/')?read(path.slice(1)):street(path));
 }
});
test('record a visit only for a live, successfully opened room',()=>{
 const script=street('walk.js');
 const start=script.indexOf('controller=module.openInterior(');
 const accept=script.indexOf('interior=controller;',start);
 const event=script.indexOf("new CustomEvent('xile:building-entered'");
 assert.ok(start>=0&&start<accept&&accept<event);
 assert.match(script.slice(start,accept),/openingRoom!==token/);
 assert.match(script,/nearbyPlace===place/);
 assert.match(script,/save\(interior.place.url,scene.pose,'three'\)/);
 assert.doesNotMatch(street('interior.js'),/forceContextLoss|XileWalkStick/);
 assert.match(street('interior.js'),/e.pointerId!==stickDrag\?\.id/);
 assert.match(street('interior.js'),/lostpointercapture/);
});
test('keep both sides of the route list, even when two doors share a service',()=>{
 const routes=street('route39.js');
 assert.match(routes,/Math.max\(west.length,east.length\)/);
 assert.match(routes,/option.dataset.placeId===goal\?\.placeId/);
 assert.match(routes,/door.id===planner.goal\(\)\?\.placeId/);
 assert.match(street('geometry.js'),/z\+d\/2>world.south/);
 assert.match(street('renderer.js'),/document.hidden.*dataset.interior/);
 assert.match(read('world-time.js'),/request === controller && !request.signal.aborted/);
});
