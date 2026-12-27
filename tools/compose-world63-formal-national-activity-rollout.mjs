// Pure exact source composition and off->on proposal. Does not deploy, bind,
// create cron, or authorize production operations.
import {createHash} from 'node:crypto';import {composeFormalInitialSimulationMain} from './compose-world63-formal-initial-simulation-main.mjs';
import {composeFormalWorldCatchupMain} from './compose-world63-formal-world-catchup-main.mjs';
import {composeFormalNationalActivityMain} from './compose-world63-formal-national-activity-main.mjs';
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),sha=x=>createHash('sha256').update(x).digest('hex');
const r641='1ec6d8e71b7c92842e2ccb7cd18a164a8eefa5470819d9fe33d3662c13f0b977',initOff='1a72d0040b7cf90a2587b0f174b1d8d498f0d9e56741b0b7f50bf7e513750df7',clockOff='ed1742a3af1eb3108c9972372da6a1b1df039972248db9fc9acba628ba1598b7',activityOff='a3d0a51af682972ae39ff17c766b0c6a495185a6c9bba034934970a382044814';
const aux={'pop-formal-initial-simulation-runtime.mjs':'d2d46ba65ca033b0dbf77fd9d85443394fc0cf5c1f18e95df44f94cbb67fda27','pop-formal-world-catchup-runtime.mjs':'5eab3e264db43bcf1d137d8e37597b4cf77786007685611785e35b3b09d940f3','pop-formal-national-activity-owner-runtime.mjs':'c2c5cbfd2fb95fa2df6ca3ba377b09af62e279ad33b5b960bfdd309e2e0718e2'};
export async function composeExactClosedR641ActivityRollout({main,liveModuleHashes,verifiedBindingCount,verifiedReleaseLock,verifiedBackup,expectedSourceManifest,runtimeSources}={}){
 if(verifiedReleaseLock!==true||verifiedBackup!==true||verifiedBindingCount!==63||sha(main)!==r641||expectedSourceManifest?.candidateFromProspectiveR641?.mainSha!==activityOff)throw Error('only exact current closed R641 source may be composed, not any historical/ON main');
 const previousModuleMap=expectedSourceManifest.candidateFromProspectiveR641.modules;
 if(!previousModuleMap||!['9af293e7f0f2810528ef69d0c0a194366787e10f9c80c9c797ca72aebbd165c5',aux['pop-formal-initial-simulation-runtime.mjs']].includes(previousModuleMap['pop-formal-initial-simulation-runtime.mjs']))throw Error('known exact initialization auxiliary proof required');
 if(!['1b3d13fe0ee2054c616921647fd71db0754617e75a38c94ca7fdfc4b6c2293dc',aux['pop-formal-national-activity-owner-runtime.mjs']].includes(previousModuleMap['pop-formal-national-activity-owner-runtime.mjs']))throw Error('known exact activity auxiliary proof required');
 const modules={...previousModuleMap,...aux},base=Object.fromEntries(Object.entries(modules).filter(([k])=>!Object.hasOwn(aux,k)));base['worker.js']=r641;
 if(!liveModuleHashes||Object.keys(liveModuleHashes).length!==31||Object.entries(base).some(([k,v])=>!H(v)||liveModuleHashes[k]!==v)||Object.keys(base).length!==31)throw Error('exact current 31 module hashes required');
 for(const [k,v] of Object.entries(aux))if(!runtimeSources||typeof runtimeSources[k]!=='string'||sha(runtimeSources[k])!==v)throw Error('auxiliary SHA mismatch '+k);
 const i=composeFormalInitialSimulationMain(main,r641,null);if(sha(i)!==initOff)throw Error('initializer OFF main mismatch');
 const c=await composeFormalWorldCatchupMain(i,runtimeSources['pop-formal-world-catchup-runtime.mjs'],{verifiedClosedMainSha:initOff,verifiedDefaultOff:true,includeScheduled:true});if(c.mainSha!==clockOff)throw Error('clock OFF main mismatch');
 const a=composeFormalNationalActivityMain(c.main,clockOff);if(a.mainSha!==activityOff||Object.keys(modules).length!==34)throw Error('activity OFF main mismatch');
 return {proposalOnly:true,deployed:false,worldClockWrites:0,cronChanged:false,main:a.main,mainSha:a.mainSha,moduleHashes:modules,bindingCount:63,auxiliarySources:runtimeSources,preActivityMain:c.main,preActivityMainSHA:clockOff,rollbackMainSHA:r641};
}
export function composeExactActivityActivation({actualClosedMain,preActivityMain,activityApproval,initializationApproval}={}){
 if(sha(actualClosedMain)!==activityOff||sha(preActivityMain)!==clockOff||composeFormalNationalActivityMain(preActivityMain,clockOff).main!==actualClosedMain)throw Error('exact currently deployed closed activity source and reversible base required');
 if(!activityApproval||!initializationApproval)throw Error('two independently verified immutable artifacts required');
 const on=composeFormalNationalActivityMain(preActivityMain,clockOff,{activityApproval,initializationApproval});
 if(on.defaultOff)throw Error('scope remains OFF');
 return {proposalOnly:true,deployed:false,main:on.main,mainSha:on.mainSha,priorMainSha:activityOff,rollbackMain:actualClosedMain,rollbackMainSha:activityOff};
}

// When combined R642 is already deployed OFF with the previous exact activity
// auxiliary, replace this module ONLY. Main and binding hashes must not move.
export function prepareExactHistoricalActivityAuxReplacement({actualMain,actualModuleHashes,verifiedBindingCount,verifiedReleaseLock,verifiedBackup,expectedSourceManifest,runtimeSource}={}){
 const k='pop-formal-national-activity-owner-runtime.mjs',old='1b3d13fe0ee2054c616921647fd71db0754617e75a38c94ca7fdfc4b6c2293dc';
 if(typeof actualMain!=='string'||sha(actualMain)!==activityOff||verifiedBindingCount!==63||verifiedReleaseLock!==true||verifiedBackup!==true||expectedSourceManifest?.candidateFromProspectiveR641?.mainSha!==activityOff||typeof runtimeSource!=='string'||sha(runtimeSource)!==aux[k])throw Error('exact currently serving verified OFF R642, release lock, backup and tested historical module required');
 const map={...expectedSourceManifest.candidateFromProspectiveR641.modules,...aux};const actual=actualModuleHashes?.[k];
 if(![old,aux[k]].includes(actual)||Object.keys(map).length!==34||Object.keys(actualModuleHashes??{}).length!==34||Object.entries(map).some(([n,h])=>n!==k&&actualModuleHashes[n]!==h))throw Error('unrelated module hash changed or unknown activity auxiliary');
 return {proposalOnly:true,deployed:false,alreadyExact:actual===aux[k],mainSha:activityOff,bindingCount:63,moduleName:k,previousSHA:actual,targetSHA:aux[k],moduleHashes:map,auxiliarySource:runtimeSource,rollbackSHA:actual,noClockBindingChange:true,noCronChange:true,noNewDDL:true};
}
