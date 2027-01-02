// Pure static metadata contracts. No real owner, DB, SQL, game or test account.
import assert from "node:assert/strict";
import {categories,requiredOriginalStages,nativeFreightOwnerReady,reviewNativeFreightPrecommitMetadata} from "./native-freight-precommit-contract.mjs";
const h="a".repeat(64),h2="b".repeat(64),h3="c".repeat(64);
const scope={epochId:"fixture-epoch",epochAt:1,worldVersion:9,worldMs:10,city:0,manifestDigest:h,releaseDigest:h2,clockRevision:2,fromRealMs:100,throughRealMs:200,fromMotionMs:10,motionMs:20};
const bounds=[810,100,840,130],cells=[{cellKey:"10",bounds:[0,0,840,560]},{cellKey:"11",bounds:[840,0,1680,560]}];
const stage={actor:"fixture",cid:"fixture-life",generation:1,vehicleInstanceId:"fixture-car",plate:"fixture-plate",purchased:1,model:1,city:0,requestId:"fixture-claim",op:"preparePickup",
 priorWorldVersion:9,pendingReceiptVersion:10,pendingReceiptDelta:0,pendingReceiptAlreadyAccepted:false,pendingEntityRevision:10,pendingWorldHead:10,
 actualFootReceiptDigest:h,originalMotionTopologyHash:h3,stageOrder:[...requiredOriginalStages]};
const geometry={manifestDigest:h,releaseDigest:h2,city:0,doorId:"district-0-8",bayOrdinal:1,bayId:"bay/district-0-8/1",district:"fixture-district",geometryDigest:h,
 originalHullReceiptDigest:h,originalSideDoorReceiptDigest:h2,requiredBounds:bounds,footprintBounds:[810,100,830,130],doorApproachBounds:[820,105,840,125],accessPathBounds:[810,105,840,120]};
const frame=c=>({cellKey:c.cellKey,bounds:c.bounds,scope,revision:1,frameHash:h,valid:true});
const mark=(c,category)=>{
 const m={cellKey:c.cellKey,category,bounds:c.bounds,scope,sourceOwner:"fixture-owner:"+category,sourceRevision:5,receiptId:"fixture-receipt",sourceDigest:h,
 complete:true,valid:true,unknownUnlocated:0,unknownInvalid:0,rejectedCandidates:0,saturated:false,positiveCount:0,indexedAllCount:0};
 if(category==="registered-parked"){
  const e={scope,cellKey:c.cellKey,bounds:c.bounds,generation:5,fullSourceDigest:h,unknownUnlocated:0,unknownInvalid:0,rejectedCandidates:0,saturated:false,fullCellVerified:true,positiveCount:0,indexedAllCount:0};
  m.start={...e,sourceReceiptHash:h,realMs:100,motionMs:10};m.end={...e,sourceReceiptHash:h2,realMs:200,motionMs:20};
 }
 return m;
};
const input={scope,stage,geometry,requiredBounds:bounds,cells,frames:cells.map(frame),watermarks:cells.flatMap(c=>categories.map(k=>mark(c,k))),activeOtherLeaseCount:0};
assert.equal(nativeFreightOwnerReady(),false);
const r=reviewNativeFreightPrecommitMetadata(input);
assert.equal(r.metadataMatches,true);assert.equal(r.canCompose,false);assert.equal(r.committable,false);assert.equal(r.authorized,false);assert.equal(r.statementPlan,null);assert.equal(r.writes,0);
const mutants=[
 x=>{x.stage.pendingReceiptVersion++},x=>{x.stage.pendingEntityRevision--},x=>{x.stage.pendingWorldHead--},x=>{x.stage.pendingReceiptDelta=1},x=>{x.stage.pendingReceiptAlreadyAccepted=true},
 x=>{x.stage.vehicleInstanceId=null},x=>{x.stage.stageOrder.reverse()},x=>{x.stage.actualFootReceiptDigest=null},
 x=>{x.geometry.releaseDigest=h3},x=>{x.geometry.bayId="wrong"},x=>{x.geometry.originalHullReceiptDigest=null},x=>{x.geometry.accessPathBounds[0]--},
 x=>{x.cells.pop()},x=>{x.cells[1].bounds=[840,561,1680,1121]},x=>{x.cells[1].cellKey=x.cells[0].cellKey},x=>{x.cells[1].bounds=[0,0,840,560]},x=>{x.frames.pop()},
 x=>{x.frames[1].valid=false},x=>{x.frames[1].scope={...x.scope,clockRevision:3}},x=>{x.activeOtherLeaseCount=1},x=>{x.watermarks.pop()},x=>{x.watermarks[1].category=x.watermarks[0].category},
 x=>{x.watermarks[1].unknownUnlocated=1},x=>{x.watermarks[1].unknownInvalid=1},x=>{x.watermarks[1].rejectedCandidates=1},x=>{x.watermarks[1].saturated=true},
 x=>{x.watermarks[1].indexedAllCount=1},x=>{x.watermarks[1].complete=false},x=>{x.watermarks[1].receiptId=null},
 x=>{x.watermarks.find(m=>m.category==="registered-parked").end.generation++},x=>{x.watermarks.find(m=>m.category==="registered-parked").end.sourceReceiptHash=h},
 x=>{x.watermarks.find(m=>m.category==="registered-parked").start.fullCellVerified=false},x=>{x.watermarks.find(m=>m.category==="registered-parked").end.unknownUnlocated=1},
 x=>{x.watermarks.find(m=>m.category==="registered-parked").end.realMs--},x=>{x.watermarks.find(m=>m.category==="registered-parked").end.fullSourceDigest=h3},
 x=>{x.scope.throughRealMs=3000}
];
for(const mutate of mutants){
 const x=JSON.parse(JSON.stringify(input));mutate(x);const result=reviewNativeFreightPrecommitMetadata(x);
 assert.equal(result.metadataMatches,false,mutate.toString());assert.equal(result.committable,false);assert.equal(result.statementPlan,null);
}
let touched=false;const bad=JSON.parse(JSON.stringify(input));Object.defineProperty(bad,"scope",{enumerable:true,get(){touched=true;return scope}});
assert.equal(reviewNativeFreightPrecommitMetadata(bad).metadataMatches,false);assert.equal(touched,false);
console.log("pure source metadata: complete fixture remains unauthorized; "+(mutants.length+1)+" negative/unknown/accessor cases");
