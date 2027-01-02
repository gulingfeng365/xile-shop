// Read-only static evidence assertions, no game runtime.
import {readFileSync} from 'node:fs';
import {strictEqual as eq,ok} from 'node:assert/strict';
import {hash} from './artifact.mjs';
import {reviewExactOriginalRingBlockers} from './old-ring-shopping-route-proposals.mjs';
import {reviewExactOriginalShoppingGatePassageAlternatives} from './existing-passage-route-alternatives.mjs';
const read=name=>JSON.parse(readFileSync(new URL('./review/evidence/'+name+'.json',import.meta.url)));
const r=read('exact-old-ring-new-solid-blockers-20270102'),g=read('exact-original-shopping-gate-negative-20270102');
for(const v of [r,g])eq(v.mayActivate,false);
for(const e of [r.v3,r.supplement]){
 eq(hash(e.rows),e.rowsDigest);eq(e.rows.length,e.counts.blocked);
 eq(e.rows.filter(x=>x.newSolidContacts.length).length,e.counts.actualNewSolid);
 eq(e.rows.filter(x=>x.candidatePhysicalClear).length,e.counts.actualCandidatePhysicalClear);
 ok(e.rows.every(x=>x.oldGeometryVerified&&!x.existingSource&&x.actualRoadAuthority===null&&/^[a-f0-9]{64}$/.test(x.originalGeometryDigest)));
}
eq(r.v3.digest,'465070d427dcef690a7a7e4696ecf88e56c49b0fbddb1b2cfd7a687db603e9eb');eq(r.v3.counts.blocked,113);eq(r.v3.counts.actualNewSolid,111);
eq(r.supplement.digest,'e847714889ad88a61d8460f0937ea008d7bd91639c25e1d5a9c43ad58a341529');eq(r.supplement.counts.blocked,38);eq(r.supplement.counts.actualNewSolid,38);
for(const e of [g.v3,g.supplement]){
 eq(hash(e.rows),e.rowsHash);eq(Object.values(e.failureGroups).reduce((a,b)=>a+b,0),e.counts.failed);
 const invalid=Object.entries(e.failureGroups).reduce((n,[k,count])=>{const x=JSON.parse(k);return n+(!x[5]||!x[6]?count:0)},0);eq(invalid,e.counts.invalidOriginalGate);
 eq(e.counts.existingExactGatePassage,0);eq(e.counts.wholeSameShopPurePassage,0);
}
eq(g.v3.digest,'c8c5fc92aa78ee5230b7030d25fb11db8bcd9b5e72bba7bcdade1b66409fa24f');eq(g.v3.counts.failed,90);
eq(g.supplement.digest,'68376e2b35411db13ae8b92bb6b32b95b52b38fca1256c23d7f4970c8fa246fe');eq(g.supplement.counts.failed,305);
eq(Object.entries(g.supplement.failureGroups).reduce((n,[k,count])=>{const x=JSON.parse(k);return n+(x[0]==='YD-XL-XLC-YX'&&(!x[5]||!x[6])?count:0)},0),201);
eq(Object.entries(g.supplement.failureGroups).reduce((n,[k,count])=>{const x=JSON.parse(k);return n+(x[1]==='xlt-31011606'?count:0)},0),36);
const [parentRoot,priorDraftRoot,supplementRoot]=process.argv.slice(2);
if(parentRoot||priorDraftRoot||supplementRoot){ok(parentRoot&&priorDraftRoot);const args={parentRoot,priorDraftRoot,supplementRoot:supplementRoot??null},key=supplementRoot?'supplement':'v3';
 eq(hash(reviewExactOriginalRingBlockers(args)),r[key].digest);eq(hash(reviewExactOriginalShoppingGatePassageAlternatives(args)),g[key].digest);}
console.log('PASS exact original road collision and negative original shopping gate evidence; no route authority');
