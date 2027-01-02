import assert from'node:assert/strict';import{readFileSync}from'node:fs';import{gunzipSync}from'node:zlib';import{createHash}from'node:crypto';import{prepareR1260ReviewedSceneV11}from'./compose-r1260-reviewed-scene-batch-v11.mjs';
// Pure source/packed verification. No game or Worker execution.
const dir=process.argv[2];if(!dir)throw Error('exact actual R1260 and reviewed V10 source fixture directory required');
const r=f=>readFileSync(dir+'/'+f),s=f=>r(f).toString(),sha=x=>createHash('sha256').update(x).digest('hex'),v10EvidenceBytes=r('r1260-reviewed-scene-v10-evidence.json'),v10=JSON.parse(v10EvidenceBytes),v10ChangesById=Object.fromEntries(v10.variants.map(q=>[q.id,Object.fromEntries(q.changed.map(j=>[j.name,s('v10-'+q.id+'-'+j.name)]))]));
const input={rosterBytes:r('r1260-official-module-roster.json'),v10EvidenceBytes,v10ChangesById,originalEntry:s('r1260-current-modern-entry.mjs')},o=prepareR1260ReviewedSceneV11(input);assert.equal(o.variants.length,2);assert.equal(o.evidence.authorizesWrite,false);const[a,b]=o.variants;
assert.equal(a.evidence.packedSHA,'d98eaeca49e22d2019d27488396e9bfff90fc234451f8fec49b7f816f632d4ed');assert.equal(b.evidence.packedSHA,'74b97deccdf67377db01070afe5c70d9db134b50f79b071860e1d2277ef2dfbe');
assert.equal(a.evidence.candidateRosterDigest,'5990ba6d8bfa01fe944bc7e312928292a7e74dfe1805b4ff0c2ca909d89d5172');assert.equal(b.evidence.candidateRosterDigest,'999780ca3301cc3b11e78d27a8c197c120d6a416158fd198592e4bc2a98df1a4');
const unpack=e=>new Map([...e.matchAll(/"(\/[^"\n]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)].flatMap(m=>{try{return[[m[1],gunzipSync(Buffer.from(m[2],'base64')).toString()]]}catch{return[]}}));const actual=unpack(input.originalEntry);assert.equal(actual.size,186);const en='world63-map296-entry.mjs';
for(const q of o.variants){
 const prior=v10.variants.find(v=>v.candidateRosterDigest===q.evidence.sourceBaseV10);assert.ok(prior);
 assert.equal(q.evidence.changed.length,10);assert.ok(q.evidence.completePackedInverse);assert.equal(q.evidence.mayDeploy,false);assert.equal(q.evidence.officialGameplayAcceptance,false);
 assert.equal(q.evidence.originalColdUnknownOwnerReceiptMissing,true);assert.equal(q.evidence.registeredDrivingMovingTailMissing,true);assert.equal(q.evidence.formalNewWageOwnerStillMissing,true);
 for(const [n,raw] of Object.entries(q.changes))if(n!==en)assert.equal(raw,v10ChangesById[prior.id][n]);
 assert.equal(q.evidence.societyEdits.all24OrdersIdentical,true);assert.equal(q.evidence.societyEdits.formalSalaryQuote,null);assert.equal(q.evidence.societyEdits.privateRegionAmountsPublic,false);assert.equal(q.evidence.societyEdits.publicModelReference,3);assert.equal(q.evidence.societyEdits.actualCommercialRentalAuthority,null);
 assert.equal(sha(q.leaves.society.split('-'+q.evidence.tag).join('')),'0fedf880d2fbdd17d18559b2dfc1d52f9995079a3d6e42475c350a727edec1ba');
 assert.ok(q.leaves.society.includes('历史C38开点收入分组与贫富差距'));assert.ok(q.leaves.society.includes('只看当前最低价（含并列）'));assert.ok(q.leaves.society.includes('筛选'));
 assert.ok(q.leaves.society.includes('新办企业')&&q.leaves.society.includes('房东')&&q.leaves.society.includes('商业产权'));
 const current=unpack(q.changes[en]),previous=unpack(v10ChangesById[prior.id][en]);assert.equal(current.size,186);assert.equal(previous.size,186);const changed=[...current].filter(([n,x])=>x!==actual.get(n)).map(([n])=>n);assert.equal(changed.length,23);
 for(const [n,x]of current)if(n!=='/city2d-society.js')assert.equal(x.split(q.evidence.tag).join(prior.tag),previous.get(n));
 let imports=0,tagged=0,missing=[];for(const[k,x]of current)for(const leaf of changed){const name=leaf.slice(1).replaceAll('.','\\.');const re=new RegExp('(?:from\\s*|import\\s*\\(\\s*|import\\s*)[\'\"](?:\\./)?'+name+'(?:\\?[^\'\"]*)?[\'\"]','g');for(const m of x.matchAll(re)){imports++;if(m[0].includes(q.evidence.tag))tagged++;else missing.push([k,leaf,m[0]])}}
 assert.equal(imports,28);assert.equal(tagged,27);assert.equal(q.evidence.edges.length,25);assert.deepEqual(missing,[['/city2d-society.js','/city2d-employment.js',"from './city2d-employment.js?v=w63owner2-r149-pr71-g10fc-exam-v1-new-wage-unverified-190a1d4179e2'"]]);
 for(const n of [2706,2710,2711,2712])assert.ok(q.prs.includes(n));for(const n of [2656,2658,2662,2666,2674,2675,2681,2684,2686,2688,2692,2698])assert.ok(!q.prs.includes(n));
}
assert.ok(!a.prs.includes(2667)&&b.prs.includes(2667));assert.throws(()=>prepareR1260ReviewedSceneV11({...input,originalEntry:input.originalEntry+'x'}));assert.throws(()=>prepareR1260ReviewedSceneV11({...input,v10EvidenceBytes:Buffer.from('{}')}));
console.log('V11 exact 72 modules/10 replacements, only society semantic edits (13+8+2+3), all 24 order combinations exact, 186 assets/23 changed/27 common imports, no game or write.');
