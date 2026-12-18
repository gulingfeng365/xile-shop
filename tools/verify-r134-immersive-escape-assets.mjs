import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const recipe=JSON.parse(readFileSync(new URL('../development/release-checkpoints/r134-immersive-escape-assets.json',import.meta.url), 'utf8'));
const [mode,jsPath,htmlPath]=process.argv.slice(2);
assert.ok(recipe.modes[mode]&&jsPath&&htmlPath,'Usage: node tools/verify-r134-immersive-escape-assets.mjs r134-only|after-preview PATH_TO_JS PATH_TO_HTML');
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const count=(s,part)=>s.split(part).length-1;
const details=recipe.modes[mode].assets.map((spec,i)=>{
 const raw=readFileSync([jsPath,htmlPath][i]);assert.equal(sha(raw),spec.beforeSha256,'not the specified served base: '+spec.path);
 const before=raw.toString('utf8');assert.equal(sha(before),sha(raw),'expected byte-identical UTF-8');
 assert.equal(count(before,spec.old),1);assert.equal(count(before,spec.next),0);
 const after=before.replace(spec.old,spec.next);
 if(spec.afterSha256)assert.equal(sha(after),spec.afterSha256,'candidate bytes do not match preverified changed asset');
 assert.equal(count(after,spec.next),1);
 assert.equal(after.replace(spec.next,spec.old),before,'single-change reverse must recover exact base');
 if(mode==='after-preview'&&i===0){
  for(const guard of recipe.previewReadGuards){
   assert.equal(count(before,guard),1,'preview source already present');
   assert.equal(count(after,guard),1,'preview source untouched');
  }
 }
 return {path:spec.path,before:sha(raw),candidate:sha(after),reverseMatchesInput:true};
});
console.log(JSON.stringify({mode,details,workerBuilt:false,filesWritten:false,liveTested:false},null,2));
