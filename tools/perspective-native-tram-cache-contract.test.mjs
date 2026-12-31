import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../site/'+p,import.meta.url),'utf8');
const city=read('city2d.js'),art=read('city2d-art.js'),eye=read('city2d-perspective.js');
const q=source=>source.match(/from '([^']*city2d-boulevard\.js\?v=[^']+)'/)?.[1];
test('ordinary native tram uses one exact cache-busted boulevard URL in city, original art and optional eye namespace',()=>{
 const url=q(city);assert.ok(url&&url.includes('nativeTramEye-v1910'));
 assert.equal(q(art),url);assert.equal(q(eye),url);
 assert.ok(/import \* as nativeTramGroundModule from '[^']*city2d-boulevard\.js\?v=/.test(eye));
 assert.ok(/import \{boulevard,trackScene\} from '[^']*nativeTramEye-v1910(?:-[^']*)?'/.test(art));
 assert.ok(/city2d-art\.js\?v=[^']*nativeTramEye-v1910(?:-[^']*)?'/.test(city));
 assert.ok(/import\('\.\/city2d-perspective\.js\?v=[^']*nativeTramEye-v1910(?:-[^']*)?'\)/.test(city));
});
test('old cached boulevard namespace without new ground export cannot fail module linking or draw a floating tram',()=>{
 assert.ok(/const hasNativeTramGround=typeof nativeTramGroundModule\.nativeTramTrackRects==='function';/.test(eye));
 assert.ok(/tramArt=indoor\|\|!hasNativeTramGround\?\[\]:civilTramArtwork\(civilTrams\)/.test(eye));
 assert.ok(/function nativeTramGround\(tile\)\{\s*if\(!hasNativeTramGround\)return;/.test(eye));
 assert.ok(!/import \{[^}]*nativeTramTrackRects[^}]*\} from/.test(eye));
});
test('new same version boulevard retains every original city and art named dependency',async()=>{
 const url=new URL('../site/'+q(city).slice(2),import.meta.url),mod=await import(url.href);
 for(const k of ['boulevard','bridgePoint','footbridge','subwayScene','trackScene','nativeTramTrackRects'])assert.equal(typeof mod[k],'function');
});
