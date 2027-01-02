// Source-only exact evidence. Optional full replay requires actual unsigned
// candidate directories and original signed parent; never launches a game.
import {readFileSync} from 'node:fs';
import {deepStrictEqual as equal,strictEqual as eq,ok} from 'node:assert/strict';
import {hash} from './artifact.mjs';
import {reviewExactOriginalPassageAlternatives} from './existing-passage-route-alternatives.mjs';
const e=JSON.parse(readFileSync(new URL('./review/evidence/existing-underpass-route-alternatives-20270102.json',import.meta.url)));
eq(e.actualTravel,null);eq(e.mayActivate,false);
for(const [k,d] of [['v3',e.v3],['supplement',e.supplement]]){
 eq(hash(d.rec),d.rowsDigest);
 eq(d.rec.transfers.length,d.counts.transfers);
 eq(d.rec.shopping.length,d.counts.shoppingFailedDirect);
 eq(d.rec.blockedPassages.length,d.counts.nativePassagesBlocked);
 for(const r of [...d.rec.transfers,...d.rec.shopping]){
  ok(r.pureFootway&&r.originalDirect===false);
  ok(r.pureFootway.forwardM>0&&r.pureFootway.forwardM<=800&&r.pureFootway.returnM>0&&r.pureFootway.returnM<=800);
  ok(r.pureFootway.uses.length>0&&r.pureFootway.uses.every(x=>x.startsWith('xlp-')));
  ok([r.digest,r.originalRecordDigest,r.pureFootway.forwardDigest,r.pureFootway.returnDigest].every(x=>/^[a-f0-9]{64}$/.test(x)));
  if(r.original){eq(hash(r.original),r.originalRecordDigest);eq(r.exactCoordinatesUnchanged,true);eq(r.originalTransferOwnerRequired,true);equal(r.candidateCurrentDoor,[r.original.start,r.original.end]);}
  else {eq(hash(r.originalPair),r.originalRecordDigest);eq(r.preservesOriginalHouseAndShop,true);eq(r.originalShoppingOwnerRequired,true);}
 }
}
eq(e.v3.digest,'fc3400c20fef2adb463493beb8dcf886bcdefce1a33ae5b8f17a6d4f275ecdcc');
eq(e.v3.counts.transfers,7);eq(e.v3.counts.transferWithPassage,7);eq(e.v3.counts.shoppingFailedDirect,57);eq(e.v3.counts.shoppingWithPassage,57);
eq(e.supplement.digest,'c9f62e21aa90d1c8afec4534b10c30cc6ae8603fe4a9097572c7c7934f8a04bf');
eq(e.supplement.counts.transfers,0);eq(e.supplement.counts.shoppingFailedDirect,0);
const [parentRoot,priorDraftRoot,supplementRoot]=process.argv.slice(2);
if(parentRoot||priorDraftRoot||supplementRoot){
 ok(parentRoot&&priorDraftRoot);
 const r=reviewExactOriginalPassageAlternatives({parentRoot,priorDraftRoot,supplementRoot:supplementRoot??null});
 eq(hash(r),e[supplementRoot?'supplement':'v3'].digest);
 equal(r.counts,e[supplementRoot?'supplement':'v3'].counts);
 eq(r.mayActivate,false);eq(r.actualTravel,null);
}
console.log('PASS exact existing public passage evidence; no official movement or authorization');
