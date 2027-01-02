import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {spawnSync} from "node:child_process";
import {stageAnonymousOpeningCoordinateLabels,replacements} from "./stage-r1268-anonymous-opening-coordinate-labels.mjs";
const raw=await readFile(process.argv[2],"utf8"),candidate=stageAnonymousOpeningCoordinateLabels(raw);
assert.throws(()=>stageAnonymousOpeningCoordinateLabels(raw+"\n"));
for(const s of [raw,candidate]){const q=spawnSync(process.execPath,["--input-type=module","--check"],{input:s,encoding:"utf8"});assert.equal(q.status,0,q.stderr)}
function panel(s){
 const a=s.indexOf("function xl5AnonymousCurrentOpeningPanel("),b=s.indexOf("function xl5HouseholdEvidencePanel(",a);
 assert(a>=0&&b>a);
 const inert=(...x)=>x,fmt=x=>String(x);
 return new Function("m","F","M","L","C","I","_","$","f","p","A",s.slice(a,b)+"return xl5AnonymousCurrentOpeningPanel;")(x=>Number.isSafeInteger(x)&&x>=0,...Array(7).fill(inert),fmt,fmt,fmt)
}
const previous=panel(raw),next=panel(candidate);
// Synthetic shape for source-only validation, not actual authoritative model or account.
const fixture=()=>({asOf:{version:7010,elapsedMs:17},anonymousCurrentOpeningModel:{ok:true,modelOnly:true,staticOpening:true,activationReady:false,formalWrites:0,executedEvents:0,priorHistoryReplayed:false,coverage:{completeSeal:true,districts:296},national:{population:25000000,households:13227834,assignedModelPosts:1500},baseline:{version:7000,elapsedMs:10},observedCurrent:{version:7010,elapsedMs:17,baselineLagMs:7},actual:{attendance:null,wages:null,assets:null,streetVisibleCount:null,formalActivity:null}}});
const q=fixture(),f=JSON.stringify(q),old=JSON.stringify(previous(q)),newer=JSON.stringify(next(q));
assert.notEqual(old,newer);let expected=old;for(const[a,b]of replacements){assert.equal(expected.split(a).length,2);expected=expected.replace(a,b)}assert.equal(newer,expected);assert.equal(JSON.stringify(q),f);
for(const [a]of replacements.slice(0,2))assert(!newer.includes(a));
assert(newer.includes("未核为权威连续累计游戏经过时长")&&newer.includes("静态模型 · 非正式在场")&&newer.includes("未核验")&&newer.includes("7000 · 10")&&newer.includes("7010 · 7"));
const negatives=[z=>z.ok=false,z=>z.modelOnly=false,z=>z.staticOpening=false,z=>z.activationReady=true,z=>z.formalWrites=1,z=>z.executedEvents=1,z=>z.priorHistoryReplayed=true,z=>z.coverage.completeSeal=false,z=>z.coverage.districts=295,z=>z.national.population=600000,z=>z.national.households=25000001,z=>z.national.assignedModelPosts=25000001,z=>z.observedCurrent.version=7009,z=>z.observedCurrent.elapsedMs=16,z=>z.baseline.elapsedMs=18,z=>z.observedCurrent.baselineLagMs=8,z=>z.actual.attendance=0,z=>z.actual.wages=0,z=>z.actual.streetVisibleCount=0,z=>z.actual.assets=0,z=>z.actual.formalActivity=0];
for(const mutate of negatives){const x=fixture();mutate(x.anonymousCurrentOpeningModel);assert.equal(previous(x),null);assert.equal(next(x),null)}
console.log(JSON.stringify({wholeNodeSyntax:2,exactStaticOldNewOutput:1,sourceGateNegatives:negatives.length,rawDataUnchanged:true,gameRun:false}));
