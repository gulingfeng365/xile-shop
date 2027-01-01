import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {openingPanelSource} from './compose-current-opening-release.mjs';
const str=(name,...args)=>({name,args});
function panel(report){
 const context={report,m:s=>Number.isSafeInteger(s)&&s>=0,p:s=>String(s),f:s=>String(s)+' 人',A:s=>String(s)+' ms',
   F:(...a)=>str('section',...a),M:(...a)=>str('header',...a),L:(...a)=>str('heading',...a),C:(...a)=>str('flag',...a),
   I:(...a)=>str('p',...a),_:(...a)=>str('element',...a),$:(...a)=>str('metric',...a)};
 return runInNewContext('('+openingPanelSource+')(report)',context,{timeout:500});
}
const original={asOf:{version:6601,elapsedMs:2564266675},anonymousCurrentOpeningModel:{
 ok:true,modelOnly:true,staticOpening:true,activationReady:false,formalWrites:0,executedEvents:0,priorHistoryReplayed:false,
 coverage:{completeSeal:true,districts:296},national:{population:25000000,households:13227834,assignedModelPosts:11791445},
 baseline:{version:6590,elapsedMs:2563276567},observedCurrent:{version:6601,elapsedMs:2564266675,baselineLagMs:990108},
 actual:{attendance:null,wages:null,assets:null,streetVisibleCount:null,formalActivity:null}
}};
test('existing owner panel renders static 25M model and explicitly unknown actual activity',()=>{
 const value=panel(original),text=JSON.stringify(value);
 assert.equal(value.name,'section');for(const token of ['全国当前匿名模型基线','静态模型 · 非正式在场','25000000 人','13227834 户','11791445 人','296 / 296 区','6590','6601','未核验'])assert.ok(text.includes(token),token);
 assert.ok(text.includes('非实际到岗'));assert.ok(text.includes('不是实时活动'));
});
test('absent, partial, stale, permission-changing or fabricated report never renders opening model',()=>{
 assert.equal(panel({}),null);
 const changes=[z=>z.coverage.completeSeal=false,z=>z.coverage.districts=295,z=>z.national.population=24999999,z=>z.activationReady=true,
   z=>z.formalWrites=1,z=>z.executedEvents=1,z=>z.priorHistoryReplayed=true,z=>z.actual.streetVisibleCount=123,
   z=>z.observedCurrent.version=6602,z=>z.observedCurrent.baselineLagMs=0,z=>z.actual.wages=0];
 for(const change of changes){const q=structuredClone(original);change(q.anonymousCurrentOpeningModel);assert.equal(panel(q),null)}
});
