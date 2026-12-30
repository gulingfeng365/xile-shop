import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../../../../site/city2d.js',import.meta.url),'utf8');
const meta=JSON.parse(readFileSync(new URL('./selected-door-cue-current.json',import.meta.url)));
test('only four old exact anchors, all inverse paths restore original text in current source',()=>{
 let before=src;
 for(const [a,b] of [...meta.patches].reverse()){assert.equal(before.split(b).length,2);before=before.replace(b,a);}
 let after=before;
 for(const [a,b] of meta.patches){assert.equal(after.split(a).length,2);after=after.replace(a,b);}
 assert.equal(after,src);
 const draw=src.indexOf('function draw(t){'),ring=src.indexOf('let selectedExteriorCue=null;',draw), late=src.indexOf('if(selectedExteriorCue)drawSelectedMapCue',ring);
 assert(draw>=0&&ring>draw&&late>ring);
 assert(src.slice(ring,late).includes('if(focus&&near()!==id)'));
 assert(src.indexOf('if(bridgeRide||sports.active())drawPlayer();',late)>late);
});
test('the exact guard affects only ordinary outdoor top-down map and not existing special scenes',()=>{
 const marker=src.match(/if\(([^\n]+)\)selectedExteriorCue=\[u,v\];/);assert(marker);
 const gate=new Function('indoor','scene','perspective','cab','bridgeRide','sports','return '+marker[1]);
 for(const x of ['ordinary','indoor','scene','perspective','cab','bridge','sport']){
  const value=gate(()=>x==='indoor',x==='scene',x==='perspective',x==='cab',x==='bridge',{active:()=>x==='sport'});assert.equal(value,x==='ordinary',x);
 }
});
