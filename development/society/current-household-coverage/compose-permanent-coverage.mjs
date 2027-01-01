// Source-only uniquely reversible composer for permanent 6d7fbd41-889a-44e2-8f30-68c99e2ddd4f.
// No network, uploads, deployment, bindings, clock changes or route additions.
const MAIN='8eaf10c330762a77c7f79b56086ecac9ac826b8404f36875eec75d5a12e9c8f4';
const STATS='7b64dcde4eb6979aa91ac4494ffd6c35f9c5bb346dbb8e1ed7f90f88f88dd5f1';
const OPENING='6964c392a21d434454506e9a48961b11ebae879713bc193c3655d6e99aa3c62e';
const INCOME='2d951230dd4773b13d72d01c7e31427d89391778dff46a6f37ff98e10f45f956';
const moduleName='current-household-coverage-reader.mjs';
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),n=>n.toString(16).padStart(2,'0')).join('');
const once=(source,before,after)=>{if(source.split(before).length!==2)throw Error('release anchor not unique');return source.replace(before,()=>after)};
const mainAnchor='return Response.json({...__xOpeningBody,anonymousCurrentOpeningModel:__xOpeningView},{status:__xOpeningReport.status,headers:__xOpeningHeaders})';
const mainReplacement='let __xHouseholdCoverage=null;try{const H=await import("./'+moduleName+'");const T=H.createHouseholdCoverageReader({authorize:A2,readProcessedHead:async e=>(await XileFormalWorldCatchup()).inspect(e),openingReader:{forStatistics:async()=>__xOpeningView},readIncomeSource:async env=>{const C=await XileFormalC38(),Q=await C.readFormalC38Bridge(env),c38Summary=await Q?.bridge?.readVerifiedManifestSummary(C.identityBridgeAuthority);if(c38Summary){const {initialIncomeEncoded:incomeEncoded}=await import("./pop-formal-income-runtime.mjs");return {c38Summary,incomeEncoded}}}},H.householdCoverageAuthority);__xHouseholdCoverage=await T.forStatistics({request:r,env:o,actor:__xOpeningActor,report:__xOpeningBody})}catch{}return Response.json({...__xOpeningBody,anonymousCurrentOpeningModel:__xOpeningView,...(__xHouseholdCoverage?{formalHouseholdEvidenceCoverage:__xHouseholdCoverage}:{})},{status:__xOpeningReport.status,headers:__xOpeningHeaders})';
const uiAnchor='}function xl5RetailSettlementPanel(s){';
const appendAnchor='const __xileOpeningPanel=xl5AnonymousCurrentOpeningPanel(s);a.replaceChildren(...(__xileOpeningPanel?[__xileOpeningPanel]:[]),';
const appendReplacement='const __xileOpeningPanel=xl5AnonymousCurrentOpeningPanel(s),__xileHomePanel=xl5HouseholdEvidencePanel(s);a.replaceChildren(...(__xileOpeningPanel?[__xileOpeningPanel]:[]),...(__xileHomePanel?[__xileHomePanel]:[]),';
export const householdPanelSource=`function xl5HouseholdEvidencePanel(s){
 const z=s?.formalHouseholdEvidenceCoverage,x=z?.national,h=x?.formalRegistrationEvidence,mo=x?.modelOpening,v=z?.formalVehicleEvidence,k=z?.historicalIncomeReference;
 if(z?.ok!==true||z.readOnly!==true||z.writes!==0||z.modelOnlyComparison!==true||z.observedCurrent?.version!==s.asOf?.version||
 z.observedCurrent?.elapsedMs!==s.asOf?.elapsedMs||mo?.population!==25000000||mo.households!==13227834||
 !h||!["registeredUnits","verifiedSleepingPlaces","assignmentRecords","assignedMembers","singleAssignments","multiAssignments"].every(q=>m(h[q]))||
 x.actualTenantHouseholds!==null||x.actualOwnerOccupiedHouseholds!==null||x.actualHousingShortage!==null||x.actualVacancy!==null||x.actualOccupancy!==null||
 x.authorizesAllocation!==false||v?.authorizesPurchase!==false||!m(v.purchaseRecords)||!m(v.currentParkingEvidenceRecords)||
 v.actualOwnership!==null||v.actualParkingCapacity!==null||z.currentFormalIncome!==null||z.actualWages!==null)return null;
 const rows=[L("全国住房、家庭车辆与收入证据"),C("模型与正式登记分别显示"),
 I("住宅覆盖只反映已正式登记的地址和床位，不代表当前实际空置或住房短缺。","fine"),
 _("dl","", $("模型家庭",p(mo.households)+" 户"), $("正式登记住宅",p(h.registeredUnits)+" 套"), $("已验证床位",p(h.verifiedSleepingPlaces)),
 $("正式家庭分配记录",p(h.assignmentRecords)+" 户"), $("单人 / 多人分配记录",p(h.singleAssignments)+" / "+p(h.multiAssignments)),
 $("已分配记录成员",f(h.assignedMembers)), $("正式家庭购车回执",p(v.purchaseRecords)), $("当前有效停车权利记录",p(v.currentParkingEvidenceRecords)),
 $("实际租住 / 自有 / 入住 / 空置", "未核验"), $("实际车队 / 停车容量", "未核验"))];
 const a=k?.national,g=a?.groups;
 if(k?.scope==="historical-C38-projected-household-income-not-current-paid-income"&&k.actualIncome===null&&k.actualRent===null&&k.authorizesPay===false&&a?.people===25000000&&a.households===13227834&&m(a.singleHouseholds)&&m(a.multiHouseholds)&&a.singleHouseholds+a.multiHouseholds===a.households&&Array.isArray(g)&&g.length===6&&g.every(q=>typeof q.name==="string"&&m(q.households)&&m(q.singleHouseholds)&&m(q.multiHouseholds)&&q.singleHouseholds+q.multiHouseholds===q.households)&&Number.isFinite(k.calibration?.gini)){
 rows.push(L("历史C38家庭收入模型参考（非现时工资）"),I("波兰校准的家庭收入差距和可负担租金预算属于模型，不能据此发工资、购车或分配住房。","fine"),
 _("dl","", $("基尼系数（模型）",k.calibration.gini.toFixed(4)), $("模型单人 / 多人家庭",p(a.singleHouseholds)+" / "+p(a.multiHouseholds)),
 ...g.map(q=>$(q.name,p(q.households)+" 户 · 单人 "+p(q.singleHouseholds)+" / 多人 "+p(q.multiHouseholds)))));
 }else rows.push(I("历史C38收入档案本次未核验。","fine"));
 return F(...rows);
}`;
export async function composeHouseholdCoverage({main,statisticsSource,openingSource,incomeSource,candidate}={}){
 if(![main,statisticsSource,openingSource,incomeSource,candidate].every(s=>typeof s==='string')||
 await sha(candidate)!=='7b86fe912b55eccdbc9666e0c2aa0b2746acfa288cd890fa2011e7afd8f4be79'||await sha(main)!==MAIN||await sha(statisticsSource)!==STATS||await sha(openingSource)!==OPENING||await sha(incomeSource)!==INCOME||
 main.includes(moduleName)||statisticsSource.includes('xl5HouseholdEvidencePanel')||
 !main.includes('const __xOpeningView=await __xOpeningReader.forStatistics({request:r,env:o,actor:__xOpeningActor,report:__xOpeningBody});if(__xOpeningView)')||
 !incomeSource.includes('export async function readIncomeAggregate(')||!incomeSource.includes('export function pickIncomeProjection(')||!incomeSource.includes('export const TARGET='))throw Error('exact permanent deployment sources required');
 const upstreamOpening="import {currentOpeningPin} from '../current-opening-r2/national-opening-r2-reader.mjs';";
 const upstreamIncome="import {readIncomeAggregate} from '../pop-formal-income-runtime.mjs';\nimport {pickIncomeProjection,TARGET} from '../world63-c38-income-distribution.mjs';";
 const packed=once(once(candidate,upstreamOpening,"import {currentOpeningPin} from './national-opening-r2-reader.mjs';"),upstreamIncome,"import {readIncomeAggregate,pickIncomeProjection,TARGET} from './pop-formal-income-runtime.mjs';");
 const mainNext=once(main,mainAnchor,mainReplacement);
 const panelReplacement='}'+householdPanelSource+'function xl5RetailSettlementPanel(s){';
 const statsNext=once(once(statisticsSource,uiAnchor,panelReplacement),appendAnchor,appendReplacement);
 if(once(mainNext,mainReplacement,mainAnchor)!==main||once(once(statsNext,panelReplacement,uiAnchor),appendReplacement,appendAnchor)!==statisticsSource)throw Error('unrelated bytes changed');
 return {main:mainNext,statisticsSource:statsNext,moduleName,moduleSource:packed,mainSHA:await sha(mainNext),statisticsSHA:await sha(statsNext),moduleSHA:await sha(packed),
 originalMainSHA:MAIN,originalStatisticsSHA:STATS,openingSourceSHA:OPENING,incomeSourceSHA:INCOME,sourceOnly:true,originalBindingsPreserved:true,originalCronPreserved:true,extraDefaultMapReads:0};
}
