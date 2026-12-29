// Source-only exact release composer for the existing protected national-statistics
// owner economy read + existing protected population factory. No deployment,
// binding writes, R2 writes, clock writes, new route or production permission.
// Current resource bindings and schedule MUST be read from the actual active
// version and preserved externally. Do not reconstruct old R898 control bindings.
import {composeR898CurrentOpeningReader} from './compose-r898-opening-reader.mjs';
const sha=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),b=>b.toString(16).padStart(2,'0')).join('');
const MAIN='3544d0f03cf2b0ac4893cd3374ddc04e44084584cced3dcd25bb2fac9155a4db';
const STATS='84efdbf0cb5ddd99cf8e8f5e665147ede89627d449ae135de6252ee9d2f86abf';
// Exact independent anchor from #1627 at 0710bb42 / 863bda5f.
// The original protected route remains byte-identical. No scope is generated here.
const POP_ORIGINAL='let XileFormalNationalContinuousPromise;const XileFormalNationalContinuous=()=>XileFormalNationalContinuousPromise??=Promise.all([import("./pop-formal-national-activity-owner-runtime.mjs"),import("./pop-formal-national-activation-private.mjs"),XileFormalC38()]).then(([M,A,C])=>A.nationalPin?.verified===true?M.createFormalNationalContinuousActivityRuntime({authorize:A2,c38:C,readClock:m2,readProcessedClock:async e=>(await XileFormalWorldCatchup()).inspect(e),initializationDeploymentApproval:XileFormalFirstContinuousInitializationPin,nationalPin:A.nationalPin,nationalItems:A.nationalItems,firstScopeRaw:A.firstScopeRaw,firstDeploymentPin:A.firstDeploymentPin}):null);';
const POP_ENABLED='let XileFormalNationalContinuousPromise;const XileFormalNationalContinuous=()=>XileFormalNationalContinuousPromise??=Promise.all([import("./pop-formal-current-activity-owner-runtime.mjs"),import("./pop-formal-current-activity-private.mjs"),XileFormalC38()]).then(([M,A,C])=>M.createCurrentModelSegmentRuntime({authorize:A2,c38:C,readClock:m2,readProcessedClock:async e=>(await XileFormalWorldCatchup()).inspect(e),initializationDeploymentApproval:XileFormalFirstContinuousInitializationPin,privateScopeJson:A.scopeJson,deploymentApproval:A.deploymentApproval,physicalBindingProof:A.physicalBindingProof}));';
const READ_ORIGINAL='if(s&&i.searchParams.getAll("feed").includes("national-statistics")){try{const M=await import("./world63-statistics-runtime.mjs");return await M.fetchNationalStatistics(r,o,{authorize:A2,readClock:m2,readIncome:async env=>{const C=await XileFormalC38(),H=await C.readFormalC38Bridge(env),c38Summary=await H?.bridge?.readVerifiedManifestSummary(C.identityBridgeAuthority);if(c38Summary){const {initialIncomeEncoded:incomeEncoded}=await import("./pop-formal-income-runtime.mjs");return {c38Summary,incomeEncoded}}}})}catch{return Response.json({ok:false,error:"统计局暂不可用。"},{status:503,headers:{"Cache-Control":"private, no-store"}})}}';
const UI_START='function w4(s){function xl5RetailSettlementPanel(s){';
const UI_APPEND=String.raw`a.replaceChildren(Y("breakhead",L("\u5B9E\u9645\u8BB0\u5F55\u4E0E\u6837\u672C"),b("\u5404\u9879\u5206\u6BCD\u72EC\u7ACB"))`;
const once=(source,before,after)=>{if(source.split(before).length!==2)throw Error('exact independent anchor not unique');return source.replace(before,()=>after)};
export const openingPanelSource=`function xl5AnonymousCurrentOpeningPanel(s){
 const z=s?.anonymousCurrentOpeningModel,n=z?.national,a=z?.actual,b1=z?.baseline,h1=z?.observedCurrent,cv=z?.coverage;
 if(z?.ok!==true||z.modelOnly!==true||z.staticOpening!==true||z.activationReady!==false||z.formalWrites!==0||z.executedEvents!==0||z.priorHistoryReplayed!==false||
    cv?.completeSeal!==true||cv.districts!==296||n?.population!==25000000||!m(n.households)||n.households>n.population||
    !m(n.assignedModelPosts)||n.assignedModelPosts>n.population||!m(b1?.version)||!m(b1.elapsedMs)||!m(h1?.version)||!m(h1.elapsedMs)||
    h1.version!==s.asOf?.version||h1.elapsedMs!==s.asOf?.elapsedMs||h1.version<b1.version||h1.elapsedMs<b1.elapsedMs||
    h1.baselineLagMs!==h1.elapsedMs-b1.elapsedMs||!a||!["attendance","wages","assets","streetVisibleCount","formalActivity"].every(k=>a[k]===null))return null;
 return F(M(L("全国当前匿名模型基线"),C("静态模型 · 非正式在场")),
  I("原模型全量检查点已封存核验；这是当前基线的初始模拟状态，不是实时活动、正式人口登记或资产权益。","fine"),
  _("dl","", $("模型人口",f(n.population)), $("模型家庭",p(n.households)+" 户"), $("模型分配岗位（非实际到岗）",f(n.assignedModelPosts)),
   $("封存覆盖",p(cv.districts)+" / 296 区"), $("基线结算版本 / 已过时长",p(b1.version)+" · "+A(b1.elapsedMs)),
   $("当前正式结算版本 / 基线滞后",p(h1.version)+" · "+A(h1.baselineLagMs)), $("实际街面 / 到岗 / 工资 / 资产","未核验")),
  I("未核验的正式活动不补零，不以历史模型或初始化人数替代。","fine"));
}`;
export async function composeExactOpeningPanel(statisticsSource){
 if(typeof statisticsSource!=='string'||await sha(statisticsSource)!==STATS||statisticsSource.includes('xl5AnonymousCurrentOpeningPanel'))throw Error('exact original statistics module required');
 const newStart='function w4(s){'+openingPanelSource+'function xl5RetailSettlementPanel(s){';
 const newAppend='const __xileOpeningPanel=xl5AnonymousCurrentOpeningPanel(s);a.replaceChildren(...(__xileOpeningPanel?[__xileOpeningPanel]:[]),'+UI_APPEND.slice('a.replaceChildren('.length);
 const next=once(once(statisticsSource,UI_START,newStart),UI_APPEND,newAppend);
 if(once(once(next,newStart,UI_START),newAppend,UI_APPEND)!==statisticsSource)throw Error('unrelated statistics bytes changed');
 return {source:next,sha:await sha(next),originalSha:STATS,sourceOnly:true};
}
// Verify prior original bytes and accept only the four exact combinations of
// two disjoint source changes. Population enabling is an explicit choice, not
// implied by the opening reader. Already-active population cannot be removed.
export async function composeCurrentOpeningRelease({baseMain,baseStatisticsSource,currentMain=baseMain,currentStatisticsSource=baseStatisticsSource,closureHash,remoteSealConfirmed,populationEnabled=false}={}){
 if(typeof populationEnabled!=='boolean'||typeof baseMain!=='string'||await sha(baseMain)!==MAIN)throw Error('exact original main required');
 const reading=await composeR898CurrentOpeningReader({main:baseMain,statisticsSource:baseStatisticsSource,closureHash,remoteSealConfirmed});
 const ui=await composeExactOpeningPanel(baseStatisticsSource);
 const i=baseMain.indexOf(READ_ORIGINAL),j=i+READ_ORIGINAL.length;
 if(i<0||baseMain.split(READ_ORIGINAL).length!==2||!reading.main.startsWith(baseMain.slice(0,i))||!reading.main.endsWith(baseMain.slice(j)))throw Error('read exact delta unverified');
 const READ_ENABLED=reading.main.slice(i,reading.main.length-(baseMain.length-j));
 if(!READ_ENABLED||once(baseMain,READ_ORIGINAL,READ_ENABLED)!==reading.main)throw Error('read exact replacement mismatch');
 const popOnly=once(baseMain,POP_ORIGINAL,POP_ENABLED);
 const bothReadFirst=once(reading.main,POP_ORIGINAL,POP_ENABLED),bothPopFirst=once(popOnly,READ_ORIGINAL,READ_ENABLED);
 if(bothReadFirst!==bothPopFirst||once(once(bothReadFirst,READ_ENABLED,READ_ORIGINAL),POP_ENABLED,POP_ORIGINAL)!==baseMain)throw Error('main anchors do not commute reversibly');
 const combinations={original:baseMain,openingOnly:reading.main,populationOnly:popOnly,both:bothReadFirst};
 const actual=Object.entries(combinations).find(([k,v])=>v===currentMain)?.[0];
 if(!actual||!['original','openingOnly','populationOnly','both'].includes(actual)||!populationEnabled&&['populationOnly','both'].includes(actual))throw Error('unrelated current main or disabling active population');
 if(currentStatisticsSource!==baseStatisticsSource&&currentStatisticsSource!==ui.source)throw Error('unrelated current statistics');
 if((actual==='openingOnly'||actual==='both')!== (currentStatisticsSource===ui.source))throw Error('active opening source/renderer mismatch');
 const target=populationEnabled?'both':'openingOnly';
 return {main:combinations[target],mainSHA:await sha(combinations[target]),statisticsSource:ui.source,statisticsSHA:ui.sha,actual,target,
  variants:Object.fromEntries(await Promise.all(Object.entries(combinations).map(async([k,v])=>[k,await sha(v)]))),exchangeOrderMatches:true,exactReverseMatches:true,
  moduleName:reading.moduleName,addedBindingCandidate:reading.addedBindingCandidate,seal:reading.seal,
  // No original scope/cron is read from packed bytes here. Retain ONLY runtime
  // resources of actual active version and explicitly approved current scope.
  deployment:false,addedRoutes:0,worldClockWritesAdded:false};
}
