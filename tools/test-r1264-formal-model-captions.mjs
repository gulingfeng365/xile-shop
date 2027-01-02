import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {labelEdits,composeFormalModelCaptions} from './compose-r1264-formal-model-captions.mjs';
const pickSource=labelEdits[3][1].split('  let perspectiveStreetModels=')[0];
const pick=new Function('formalLabels','w','h',pickSource);
const make=(ordinal,left,right,top,bottom,waiting=false)=>({q:{ordinal,waiting},visible:false,left,right,top,bottom});
const a=make(19367692,100,180,80,100),b=make(19367693,140,220,80,100),c=make(19367694,240,320,80,100),d=make(19367695,-1,90,80,100,true);
pick([b,c,a,d],1363,936);assert.deepEqual([a,b,c,d].map(x=>x.visible),[true,false,true,false]);
for(const x of [a,b,c,d])x.visible=false;pick([d,a,c,b],1363,936);assert.deepEqual([a,b,c,d].map(x=>x.visible),[true,false,true,false]);
assert.equal(a.q.ordinal,19367692);assert.equal(b.q.ordinal,19367693);assert.match(labelEdits[2][1],/if\(label.visible\)/);assert.doesNotMatch(labelEdits[2][1],/ordinal/);assert.match(labelEdits[1][1],/日程推演·等候.*日程推演·步行/);assert.match(labelEdits[1][1],/formalVisualCount\+\+/);
if(process.argv[2]){const original=readFileSync(process.argv[2],'utf8');const candidate=composeFormalModelCaptions(original);assert.throws(()=>composeFormalModelCaptions(original+' '));assert.equal(typeof candidate,'string');}
console.log('Source-only caption tests passed; no game run.');
