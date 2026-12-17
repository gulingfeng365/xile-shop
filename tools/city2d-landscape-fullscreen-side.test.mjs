import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';

test('short coarse landscape fullscreen keeps all four strips alongside the full-height map',async()=>{
 const css=await readFile(new URL('../site/city2d.css',import.meta.url),'utf8');
 const rule=css.slice(css.indexOf('/* Keep short horizontal fullscreen'));
 assert.match(rule,/@media\(pointer:coarse\) and \(orientation:landscape\) and \(max-height:500px\)/);
 assert.match(rule,/grid-template-areas:"map exit" "map task" "map play" "map transit"/);
 assert.match(rule,/grid-template-rows:44px auto minmax\(0,1fr\) auto/);
 assert.match(rule,/\.frame\[data-map-presentation\] > main\{display:contents\}/);
 assert.match(rule,/#mapPresentationExit:not\(\[hidden\]\)\{\s*grid-area:exit;position:static/);
 assert.match(rule,/#play\{\s*grid-area:play;min-height:0;align-self:stretch;overflow:auto/);
 assert.match(rule,/#world63TransitDock\{\s*grid-area:transit;max-height:min\(40dvh,calc\(100dvh - 106px\)\)/);
 assert.match(rule,/#world63TransitDock button\{\s*min-height:44px;width:100%/);
 assert.match(rule,/:has\(> main > #play > #dashboard:not\(\[hidden\]\)\) \.world #mapDrivingReadout\{\s*display:none/);
 assert.match(css.slice(0,css.indexOf(rule)),/\.frame\[data-map-presentation\] > #world63TransitDock\{\s*order:1/);
 // Static minimum-width and clear-height checks; no simulated browser.
 for(const [width,height] of [[568,320],[640,360],[740,390],[844,390]]){
  const side=Math.max(126,Math.min(width*.23,184));
  assert.ok(width-side-2>=400,width+'x'+height);
  assert.ok(Math.min(height*.4,height-106)>=2*44,width+'x'+height);
 }
});
