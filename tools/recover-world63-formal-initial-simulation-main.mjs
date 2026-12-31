// Pure source reconstruction from authorized stale generic content main.
// No API, player data, deployment or authorization generation.
import {readFileSync,writeFileSync} from 'node:fs';import {createHash} from 'node:crypto';
import {composeFormalBulkSchedulerPilotMain} from './compose-world63-formal-bulk-scheduler-pilot-main.mjs';
import {composeFormalNational600kMain} from './compose-world63-formal-national-600k-main.mjs';
import {composeFormalInitialSimulationMain} from './compose-world63-formal-initial-simulation-main.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
export function recoverInitialSimulationClosedMain(stale,baseline='R640'){
 const staleHash='9c68f401e48cacd36d17e8a9fdfb2071be06828c91c1d657e77b04552856c050',r639='fe7f883b926b1fff3a4c3552bff8164d1ae578e26cc5df3c4733adb322a5c16c',r640='0b7df19157f514a38bae786ca58192944a0e443ac940c26b9e8174bb30cff447',r641='1ec6d8e71b7c92842e2ccb7cd18a164a8eefa5470819d9fe33d3662c13f0b977';
 const prefix='let XileFormalBulkSchedulerPilotPromise;const XileFormalBulkSchedulerPilot=()=>XileFormalBulkSchedulerPilotPromise??=';
 if(sha(stale)!==staleHash)throw Error('stale generic main mismatch');
 const start=stale.indexOf(prefix),hit=stale.slice(start,start+3000).match(/Object\.freeze\((\{[^{}]*\})\)\}\)\);/);if(start<0||!hit)throw Error('stale pin anchor missing');
 const pin=Object.freeze(JSON.parse(hit[1])),oldOff='if(true||!o.WORLD63_POP_FORMAL_SIMULATION_ADMISSION_PILOT_SCOPE||o.WORLD63_POP_FORMAL_SIMULATION_ADMISSION_PILOT_SCOPE==="disabled")';
 const factory='let XileFormalPopulationReviewInspectionPromise;const XileFormalPopulationReviewInspection=()=>XileFormalPopulationReviewInspectionPromise??=Promise.all([import("./pop-formal-population-review-inspection-runtime.mjs"),XileFormalC38()]).then(([M,C])=>M.createFormalPopulationReviewInspection({authorize:A2,readClock:m2,c38:C,populationIndexInfo:XileFormalPop657.populationIndexInfo}));';
 const get='if(s&&r.method==="GET"&&i.searchParams.get("feed")==="occupation-population-review-inspection"&&i.searchParams.get("view")==="control"&&i.searchParams.getAll("feed").length===1&&i.searchParams.getAll("view").length===1&&[...i.searchParams.keys()].length===2){';
 const post='const _xileOccupationFeeds=s?i.searchParams.getAll("feed"):[];';
 const skeleton=oldOff+oldOff+'/*init-A*/'+factory+'/*init-B*/'+get+'/*init-C*/'+post+'/*init-D*/',expanded=composeFormalBulkSchedulerPilotMain(skeleton,pin);
 const additions=[expanded.split('/*init-A*/')[1].split('/*init-B*/')[0].replace(factory,''),expanded.split('/*init-B*/')[1].split('/*init-C*/')[0].replace(get,''),expanded.split('/*init-C*/')[1].split('/*init-D*/')[0].replace(post,'')];
 let intermediate=stale;for(const x of additions){if(!x||intermediate.split(x).length!==2)throw Error('exact reversal mismatch');intermediate=intermediate.replace(x,'')}
 if(sha(intermediate)!==r639||composeFormalBulkSchedulerPilotMain(intermediate,pin)!==stale)throw Error('R639 recovery mismatch');
 const base640=composeFormalBulkSchedulerPilotMain(intermediate,null);if(sha(base640)!==r640)throw Error('actual R640 main mismatch');
 const base641=composeFormalNational600kMain(base640,null);if(sha(base641)!==r641)throw Error('prospective R641 main mismatch');
 if(!['R640','R641-prospective-OFF'].includes(baseline))throw Error('explicit baseline');
 const base=baseline==='R640'?base640:base641,hash=baseline==='R640'?r640:r641;
 return composeFormalInitialSimulationMain(base,hash,null);
}
if(process.argv.length>2){const [input,baseline,output]=process.argv.slice(2);if(!input||!baseline||!output)throw Error('explicit stale main, baseline and output');const result=recoverInitialSimulationClosedMain(readFileSync(input,'utf8'),baseline);const expected=baseline==='R640'?'f0e4405c61ba28401d871f75415427c5bff2525d1abefdac4977b8131fbafee8':'1a72d0040b7cf90a2587b0f174b1d8d498f0d9e56741b0b7f50bf7e513750df7';if(sha(result)!==expected)throw Error('closed candidate hash differs');writeFileSync(output,result,{flag:'wx'});console.log(JSON.stringify({baseline,closedMainSha:expected,closedMainBytes:Buffer.byteLength(result),sourceOnly:true}))}
