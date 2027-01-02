import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {spawnSync} from 'node:child_process';
import {composeR1263RouteScopeOptional} from './compose-r1263-route-scope-optional.mjs';
import {stageR1263CrossingRetain,newCaller,newProgress,trafficWaitHelper} from './stage-r1263-pedestrian-crossing-retain.mjs';
import {stageR1263ScopeWaitPromotion} from './stage-r1263-ordinary-scope-wait-promotion.mjs';
const [originalPath,parentPath]=process.argv.slice(2);
const original=readFileSync(originalPath,'utf8'),parent=readFileSync(parentPath,'utf8');
const q=await composeR1263RouteScopeOptional(original,parent);
const H=s=>createHash('sha256').update(s).digest('hex');
const leaf=(entry,name)=>{
 const k=JSON.stringify('/'+name)+':"',i=entry.indexOf(k);
 assert(i>=0&&i===entry.lastIndexOf(k));const a=i+k.length;
 return gunzipSync(Buffer.from(entry.slice(a,entry.indexOf('"',a)),'base64')).toString('utf8')
};
const city=leaf(original,'city2d.js'),guide=leaf(original,'city2d-rebuild-guide.js');
const crossing=stageR1263CrossingRetain(guide,city),scope=stageR1263ScopeWaitPromotion(city);
assert.equal(q.guide,crossing.guide);
const f=s=>s.slice(s.indexOf('function reviewedScopeFrame('),s.indexOf('function pauseReviewedFrontage('));
assert.equal(f(q.city),f(scope.city));
for(const span of [newCaller,newProgress,trafficWaitHelper]) {
 assert.equal(q.city.split(span).length,2);
 assert.equal(crossing.city.split(span).length,2);
}
const allSlots=entry=>new Map([...entry.matchAll(/"(\/[^"]+\.js)"\s*:\s*"([A-Za-z0-9+/=]{100,})"/g)].map(x=>[x[1],x[2]]));
const a=allSlots(parent),b=allSlots(q.entry);
assert.equal(a.size,b.size);
assert.deepEqual([...a.keys()].filter(k=>a.get(k)!==b.get(k)).sort(),['/city2d-rebuild-guide.js','/city2d.js']);
assert.equal(H(q.entry),'dfa339fb54e5470c8299847f7c9c83d8f8979fd8208315a1a3db263e686d71aa');
assert.equal(H(q.city),'2238264fb4dcf09b27de2778c92b4022edaa3f172628b0ace668364ac77ba35b');
assert.equal(q.proof.inverseExact,true);assert.equal(q.proof.sourceBothOrdersEqual,true);
await assert.rejects(()=>composeR1263RouteScopeOptional(original+' ',parent));
await assert.rejects(()=>composeR1263RouteScopeOptional(original,parent+' '));
await assert.rejects(()=>composeR1263RouteScopeOptional(original,q.entry));
for(const s of [q.entry,q.city,q.guide]) assert.equal(spawnSync(process.execPath,['--input-type=module','--check'],{input:s}).status,0);
console.log(JSON.stringify({...q.proof,packedSlots:a.size,unchangedPackedSlots:a.size-2,exactReviewedScopeFunction:true,exactReviewedCrossingGuideAndAnchors:true,negative3:true,syntax3:true}));
