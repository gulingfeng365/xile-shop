import assert from'node:assert/strict';import{readFileSync}from'node:fs';import{gunzipSync}from'node:zlib';import{createHash}from'node:crypto';import{prepareR1260ReviewedSceneV9}from'./compose-r1260-reviewed-scene-batch-v9.mjs';
// Pure static source/packed verification. Never run game/Worker/network.
const dir=process.argv[2];if(!dir)throw Error('exact actual R1260 and reviewed V8 source fixture directory required');
const r=f=>readFileSync(dir+'/'+f),s=f=>r(f).toString(),sha=x=>createHash('sha256').update(x).digest('hex');
const v8EvidenceBytes=r('r1260-reviewed-scene-v8-evidence.json'),v8=JSON.parse(v8EvidenceBytes),v8ChangesById=Object.fromEntries(v8.variants.map(q=>[q.id,Object.fromEntries(q.changed.map(j=>[j.name,s('v8-'+q.id+'-'+j.name)]))]));
const input={rosterBytes:r('r1260-official-module-roster.json'),v8EvidenceBytes,v8ChangesById,originalMapRuntime:s('r1260-current-map-runtime.mjs')},o=prepareR1260ReviewedSceneV9(input);assert.equal(o.variants.length,2);assert.equal(o.evidence.authorizesWrite,false);const[a,b]=o.variants;
assert.equal(a.evidence.packedSHA,'ef195db5e76c83b0fbb4460d5e446601cc29b5ff2197f90e59d562d83c9bb26d');assert.equal(b.evidence.packedSHA,'f7604fd71ed413b46124d70b919023bc0ac02fb5043cf8014b6e06939a26b0ce');
assert.equal(a.evidence.candidateRosterDigest,'10392346b3c2702182c36932897892c760143bc14dd7a3addbeb9bb179d2a39f');assert.equal(b.evidence.candidateRosterDigest,'84ce642f2ecd9197aac6ff130270276b85150b0e997463cb3a894fcfe251854e');
const unpack=e=>new Map([...e.matchAll(/"(\/[^"\n]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)].flatMap(m=>{try{return[[m[1],gunzipSync(Buffer.from(m[2],'base64')).toString()]]}catch{return[]}}));const actual=unpack(s('r1260-current-modern-entry.mjs'));assert.equal(actual.size,186);
const mn='world63-map296-runtime.mjs',en='world63-map296-entry.mjs';
for(const q of o.variants){
 const prior=v8.variants.find(v=>v.candidateRosterDigest===q.evidence.sourceBaseV8);assert.ok(prior);
 assert.equal(q.evidence.changed.length,9);assert.ok(q.evidence.completePackedInverse);assert.equal(q.evidence.mayDeploy,false);assert.equal(q.evidence.officialGameplayAcceptance,false);
 assert.equal(q.evidence.originalColdUnknownOwnerReceiptMissing,true);assert.equal(q.evidence.registeredDrivingMovingTailMissing,true);assert.equal(q.evidence.formalNewWageOwnerStillMissing,true);
 for(const [n,raw] of Object.entries(q.changes))if(n!==en&&n!==mn)assert.equal(raw,v8ChangesById[prior.id][n]);
 const map=q.changes[mn];assert.equal(sha(map),'6489bcaf2098a2a0d1aea3f70c4d3da8dc079daa15684a2091e27fbe79082dd9');
 const old='throw Error("district directory changed");let c=lM(',next='throw Error("district directory changed");if(o.has(r))return o.get(r);let c=lM(';assert.equal(map.split(next).length,2);assert.equal(map.replace(next,old),input.originalMapRuntime);
 for(const key of ['interior','interior3d']){assert.equal(q.evidence.futureFixtureOrientation[key].formalFixtures,0);assert.equal(q.evidence.futureFixtureOrientation[key].mayActivate,false);assert.ok(q.leaves[key].includes("bowlFacing==='S'"));}
 const current=unpack(q.changes[en]),previous=unpack(v8ChangesById[prior.id][en]);assert.equal(current.size,186);assert.equal(previous.size,186);const changed=[...current].filter(([n,x])=>x!==actual.get(n)).map(([n])=>n);assert.equal(changed.length,22);
 // All changes outside two orientation leaves are exactly cache-tag replacements.
 for(const [n,x] of current)if(n!=='/city2d-rebuild-interior.js'&&n!=='/city2d-rebuild-interior3d.js')assert.equal(x.split(q.evidence.tag).join(prior.tag),previous.get(n));
 let imports=0,tagged=0,missing=[];for(const[k,x]of current)for(const leaf of changed){const name=leaf.slice(1).replaceAll('.','\\.');const re=new RegExp('(?:from\\s*|import\\s*\\(\\s*|import\\s*)[\'\"](?:\\./)?'+name+'(?:\\?[^\'\"]*)?[\'\"]','g');for(const m of x.matchAll(re)){imports++;if(m[0].includes(q.evidence.tag))tagged++;else missing.push([k,leaf,m[0]])}}
 assert.equal(imports,27);assert.equal(tagged,26);assert.equal(q.evidence.edges.length,24);assert.deepEqual(missing,[['/city2d-society.js','/city2d-employment.js',"from './city2d-employment.js?v=w63owner2-r149-pr71-g10fc-exam-v1-new-wage-unverified-190a1d4179e2'"]]);
 assert.ok(q.prs.includes(2689)&&q.prs.includes(2691));for(const n of [2656,2658,2662,2666,2674,2675,2681,2684,2686,2688,2692])assert.ok(!q.prs.includes(n));
}
assert.ok(!a.prs.includes(2667)&&b.prs.includes(2667));assert.throws(()=>prepareR1260ReviewedSceneV9({...input,originalMapRuntime:input.originalMapRuntime+'x'}));assert.throws(()=>prepareR1260ReviewedSceneV9({...input,v8EvidenceBytes:Buffer.from('{}')}));
console.log('V9 exact 72 modules / 9 replacements, same validated completed index and independent reads, N/S fixture facing only, 186 assets / 22 changed / 26 common import edges; no game or write.');
