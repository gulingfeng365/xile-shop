// Pure original projection & SQL string comparison; never run DB/Worker/game/server/browser.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {stageR1260StatisticsRecordedTimes,originalSHA,candidateSHA} from './stage-r1260-statistics-recorded-times.mjs';
const s=readFileSync(process.argv[2],'utf8'),sha=s=>createHash('sha256').update(s).digest('hex'),v=stageR1260StatisticsRecordedTimes(s);
assert.equal(sha(s),originalSHA);assert.equal(sha(v),candidateSHA);assert.equal(Buffer.byteLength(s),551661);assert.equal(Buffer.byteLength(v),552300);assert.equal(spawnSync(process.execPath,['--input-type=module','--check'],{input:v}).status,0);assert.throws(()=>stageR1260StatisticsRecordedTimes(s+'x'));
const between=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert.ok(i>=0&&j>i);return s.slice(i,j)};
const rawHelpers='const '+between(s,'n1=e=>Number.isSafeInteger(e)&&e>=0,',',c0=e=>')+';\n';
const project=x=>rawHelpers+between(x,'function _e(e,t,i)','function ge(e,t,i)')+'\n'+between(x,'function xl5AdultRosterView(','// R860 regional economy')+'\nexport {_e,fe,xl5AdultRosterView,xl5OwnerMacroPoint,xl5ReceiptPeriodBounds,xl5ReceiptPeriodQuery,xl5ReceiptPeriodView,xl5BusinessPeriodSQL,xl5BusinessPeriodView};';
const uri=x=>'data:text/javascript;base64,'+Buffer.from(x).toString('base64'),a=await import(uri(project(s))),b=await import(uri(project(v)));
const noMetadata=x=>JSON.parse(JSON.stringify(x),(k,v)=>['scope','timeBasis','elapsedClockVerified','earnersTimeBasis','payrollTimeBasis','applicantsTimeBasis'].includes(k)?undefined:v);
const same=(old,next)=>assert.deepEqual(noMetadata(next),noMetadata(old));
const seven='recorded-world-ms-7-day-window',thirty='recorded-world-ms-30-day-window';
// Deliberately invented small pure projection contract rows, not actual economic observations.
for(const [employment,seeking,limit] of [[{expected:4,scanned:4,employed:3},{scanned:1,seeking:1},10],[{expected:4,scanned:0},{scanned:11,seeking:1},10],[null,null,1]]){const old=a._e(employment,seeking,limit),next=b._e(employment,seeking,limit);same(old,next);assert.equal(next.timeBasis,seven);assert.equal(next.elapsedClockVerified,false);assert.equal(next.nationalUnemploymentRate,null)}
for(const [row,limit] of [[{scanned:2,amount:31,payments:2,recipients:1,tier0:0,tier1:0,tier2:1,tier3:0,tier4:0,tier5:0},5],[{scanned:11,amount:31,payments:2,recipients:1},5],[null,5]]){const old=a.fe(row,limit),next=b.fe(row,limit);same(old,next);assert.equal(next.timeBasis,seven);assert.equal(next.elapsedClockVerified,false)}
const head={epochId:'national-initial-world.formal.v2',epochAt:0,worldMs:2592000000+1000,worldVersion:10,tick:180};
assert.deepEqual(a.xl5ReceiptPeriodBounds(head),b.xl5ReceiptPeriodBounds(head));
assert.deepEqual(a.xl5ReceiptPeriodQuery(head),b.xl5ReceiptPeriodQuery(head));
assert.ok(v.includes(between(s,'function xl5BusinessPeriodSQL(','function xl5BusinessPeriodView(')));
const ledger={complete:1,holderCount:1,currentWagePayments:1,currentWageRecipients:1,currentWageAmount:12,currentRentPayments:0,currentRentPayers:0,currentRentAmount:0,closedWagePayments:0,closedWageRecipients:0,closedWageAmount:0,closedRentPayments:1,closedRentPayers:1,closedRentAmount:3};
for(const [h,row]of [[head,ledger],[head,null],[{...head,worldMs:100},ledger],[{...head,epochAt:head.worldMs+1},ledger]]){
 const old=a.xl5ReceiptPeriodView(h,row),next=b.xl5ReceiptPeriodView(h,row);same(old,next);if(!next)continue;
 assert.equal(next.basis,'formal-epoch-relative-30-game-days');assert.equal(next.timeBasis,thirty);assert.equal(next.elapsedClockVerified,false);assert.equal(next.formalMonthSettled,false);assert.equal(next.formalNationalPayroll,null);assert.equal(next.gdpCents,null);
}
const books={validBasis:1,firms:1,enterprises:1,periods:1,eligible:1,verified:1,migrated:0,omittedEntries:0,bookPeriodGroups:JSON.stringify([{window:'current',storage:'posted-closed',entries:1,units:1,revenue:60,wages:12,costs:32}])},limits={firms:10,enterprises:10,ledger:10};
for(const row of [books,null,{...books,verified:0},{...books,bookPeriodGroups:'x'}]){
 const old=a.xl5BusinessPeriodView(head,row,limits),next=b.xl5BusinessPeriodView(head,row,limits);same(old,next);assert.equal(next.timeBasis,thirty);assert.equal(next.elapsedClockVerified,false);assert.equal(next.formalMonthSettled,false);assert.equal(next.gdpCents,null);
}
const e0=a._e({expected:4,scanned:4,employed:3},{scanned:1,seeking:1},10),p0=a.fe({scanned:2,amount:31,payments:2,recipients:1},5);
const e1=b._e({expected:4,scanned:4,employed:3},{scanned:1,seeking:1},10),p1=b.fe({scanned:2,amount:31,payments:2,recipients:1},5);
const r0=a.xl5AdultRosterView({complete:1,adults:5,withoutJob:2},e0,p0),r1=b.xl5AdultRosterView({complete:1,adults:5,withoutJob:2},e1,p1);same(r0,r1);assert.equal(r1.earnersTimeBasis,seven);assert.equal(r1.elapsedClockVerified,false);
const report={ok:true,schema:'world63-statistics-v1',section:'economy',readOnly:true,asOf:{version:head.worldVersion,worldMs:head.worldMs},economy:{ok:true,writes:0,worldVersion:head.worldVersion,worldMs:head.worldMs,income:p0,employment:e0,business:{unit:'联邦币',denominator:1,value:-2},model:{income:{people:10,households:5,model:true,value:12},employment:{model:true,employed:2}}}};
const macroA=a.xl5OwnerMacroPoint(report),macroB=b.xl5OwnerMacroPoint(report);same(macroA,macroB);
assert.equal(macroB.xl5_macro_point.observed.payrollPeriod,'last-seven-game-days');assert.equal(macroB.xl5_macro_point.observed.payrollTimeBasis,seven);assert.equal(macroB.xl5_macro_point.observed.applicantsTimeBasis,seven);assert.equal(macroB.xl5_macro_point.observed.elapsedClockVerified,false);assert.equal(macroB.xl5_macro_point.closedMonth.gdpCents,null);
const peerLoc=x=>between(x,'const nat=n=>Number.isSafeInteger(n)&&n>=0;\nconst cents=n=>nat(n)&&nat(n*100)?n*100:null;\nconst scope=h=>','const cap=4096,lineCap=cap*20;')+between(x,'function buildPeerMarketEvidence(h,r)','return {onlineRetailQuery,buildOnlineRetailEvidence,extendPeerMarketReceiptSQL,buildPeerMarketEvidence};})();')+'\nexport {buildPeerMarketEvidence};';
const pa=await import(uri(peerLoc(s))),pb=await import(uri(peerLoc(v)));
const peer={ready:1,peerObservedBuys:2,peerObservedCredits:2,peerVerified:2,peerGroups:JSON.stringify([{window:'current',entries:1,turnover:9},{window:'closed',entries:1,turnover:12}])};
for(const row of [peer,null,{...peer,peerVerified:3},{...peer,peerVerified:0,peerObservedBuys:0,peerObservedCredits:0,peerGroups:'[]'}]){
 const old=pa.buildPeerMarketEvidence(head,row),next=pb.buildPeerMarketEvidence(head,row);same(old,next);if(next){assert.equal(next.basis,'elapsed-30-game-day-window');assert.equal(next.timeBasis,thirty);assert.equal(next.elapsedClockVerified,false);assert.equal(next.gdpCents,null)}
}
assert.ok(v.includes(between(s,'function extendPeerMarketReceiptSQL(','function buildPeerMarketEvidence(h,r)')));
assert.ok(v.includes('上一原记录时标30日分组')&&v.includes('当前原记录时窗')&&v.includes('该原记录时窗'));
assert.ok(!v.includes('上一完整30游戏日')&&!v.includes('当前时长区间')&&!v.includes('该时长区间'));
assert.ok(v.includes('记账窗时间戳跨度（折算日）')&&v.includes('不证明真实累计经过')&&v.includes('按原回执时标近7日已核验实领工资'));assert.ok(!v.includes('周期已走游戏日')&&!v.includes('上一个完整时间区间工资'));
assert.ok(v.includes(between(s,'async function $6(','export{$6 as fetchNationalStatistics')));
console.log('Actual original full module syntax+inverse, 7/30 recorded-time basis, original SQL and API/auth/GET route byte-identical, unknown/actual sample amounts counts same, no GDP/month/elapsed claimed, actual embedded UI labels corrected.');
