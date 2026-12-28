// node national-history.mjs 90 first-month.jsonl next-months.jsonl > history.csv
// Read only the national-run JSONL summaries. Their audit flags attest to
// the source run; this independent pass reconciles daily aggregate balances.
// The chain detects mismatched runs. It cannot authenticate an archive.
import {readFileSync} from 'node:fs';
import {isDeepStrictEqual} from 'node:util';
import {policy,nameOf} from './national-editions.mjs';

const fixed={formal:false,cities:63,districts:296,settlements:18138,population:25000000,households:13227834,
 workingAge:16414576,minor:5823567,retired:2761857,employed:11791445,jobs:12678963,units:768678};
const baseline={...fixed,day:0,historicalEmployed:16088066,employedNow:fixed.employed,vacant:fixed.jobs-fixed.employed,
 worked:0,newHires:0,earned:0,spent:0,registeredEmployment:null};
const requiredAudit={allAccounts:true,verifiedBefore:true,verifiedReturnOrder:true,advanced:296,openingBalancesCompared:296};
const columns={day:'日序',cities:'市',districts:'区',settlements:'聚居点',population:'人口',households:'家庭',
 minor:'未成年',workingAge:'工作龄',retired:'退休龄',units:'单位',jobs:'岗位容量',reserved:'固定岗位',employed:'开局在职',
 employedNow:'当日在职',advertised:'挂牌空缺',newHires:'新聘',separations:'离岗',promotions:'晋升',transfers:'调岗',
 temporary:'代班',retailSupport:'其中零售服务代班',jobseekers:'求职',trained:'培训',students:'学生',inactive:'未参与',resting:'轮休',underfunded:'欠资停工',
 unreachable:'无路停工',worked:'出勤',paidShifts:'获薪班次',earned:'工资',commuteLegs:'往返通勤段',commuteMinutes:'通勤分钟',
 walkOnly:'全程步行',busRiders:'公交乘客',busLegs:'公交往返段',busDenied:'未获座位',crossSettlement:'跨聚居点通勤',
 openingCash:'家庭期初余额',cash:'家庭期末余额',openingBusiness:'单位期初余额',businessCash:'单位期末余额',
 productionTax:'生产税',residentReturn:'居民返还',relievedHomes:'获返还户',freightPaid:'调入支出',freightEarned:'调出收入',
 sent:'调出包',received:'调入包',produced:'生产包',inventory:'单位库存包',bought:'购入包',spent:'消费',shoppers:'采购人',
 jointPacks:'合购包',giftPacks:'赠购包',sharedPortions:'分享份',donorHomes:'分享户',pantry:'家庭余粮份',portions:'进食份',
 fedPeople:'有餐人数',hungry:'零餐人数',unmet:'缺餐份',stockGap:'缺货份',unaffordable:'买不起份',soldOut:'有钱未买到包',
 longHungry:'连续至少七日零餐人数',longWithWages:'连续零餐有工资户成员',longWithoutWages:'连续零餐无工资户成员',
 longBenefitOnly:'连续零餐仅返还户成员',longWithNoIncome:'连续零餐无收入户成员',
 longWithJob:'连续零餐有任职户成员',longWithoutJob:'连续零餐无任职户成员',
 longMinor:'连续零餐未成年',longWorkingAge:'连续零餐工作龄',longRetired:'连续零餐退休龄',
 longBudgetOnly:'连续零餐当日仅缺钱',longStockOnly:'连续零餐当日仅缺货',longMixed:'连续零餐当日兼缺钱缺货'};
const keys=Object.keys(columns);
const matches=(row,required)=>Object.entries(required).every(([k,v])=>row?.[k]===v);
const natural=n=>Number.isSafeInteger(n)&&n>=0;

// The source simulation uses nonnegative integer balances and counts.
// Cap terms before addition so invalid large JSON numbers cannot round
// two different sides of a balance to the same IEEE-754 value.
function verifyDay(r,p,day,hunger){
 function check(ok,field){if(!ok)throw Error('第 '+day+' 日未通过核账 · '+field)}
 check(r.day===day,'日报不连续');
 check(matches(r,{...fixed,complete:true,pending:0,reserved:3780}),'全国覆盖');
 check(matches(r.audit,requiredAudit),'全区逐户核验');
 check(r.policy===policy&&typeof r.headsSha256==='string'&&/^[a-f0-9]{64}$/.test(r.headsSha256)&&
  r.headsSha256!==p.headsSha256&&r.previousHeadsSha256===(day===1?null:p.headsSha256),'区存档接续');
 check(r.retailSupport<=r.temporary&&r.retailSupport*12<=(day===1?0:p.shoppers-p.jointPacks),'零售服务班次');
 for(const k of keys)check(natural(r[k])&&r[k]<=Number.MAX_SAFE_INTEGER/32,k);

 check(r.employedNow===p.employedNow+r.newHires-r.separations&&r.employedNow<=r.jobs&&
  r.employedNow>=r.reserved&&r.promotions+r.transfers+r.separations<=p.employedNow-r.reserved&&
  r.promotions+r.advertised<=r.jobs-p.employedNow&&r.newHires+r.transfers<=r.advertised&&
  r.separations+r.trained<=r.jobseekers&&r.temporary<=r.resting&&r.temporary<=r.worked&&
  (day>=8||!r.promotions&&!r.transfers)&&(day>1||!r.advertised&&!r.temporary&&!r.separations&&!r.trained),'任职变动');
 check(r.employedNow+r.temporary+r.jobseekers+r.students+r.inactive===r.workingAge&&
  r.employedNow+r.temporary===r.worked+r.resting+r.underfunded+r.unreachable&&
  r.paidShifts>=r.worked&&r.paidShifts<=2*r.worked,'出勤与班次');
 check(r.commuteLegs===2*r.worked&&r.busLegs===2*r.busRiders&&r.busRiders+r.walkOnly===r.worked&&
  r.busDenied<=r.walkOnly&&r.crossSettlement<=r.worked&&r.commuteMinutes>=r.commuteLegs&&
  r.commuteMinutes<=1440*r.worked,'通勤');
 // Current grades pay 12,14,16,18,20 per shift. The exact grade mix
 // is absent here; reconcile the actual wage total on both ledgers.
 check(r.earned>=12*r.paidShifts&&r.earned<=20*r.paidShifts&&r.earned%2===0,'工资');
 check(r.openingCash===(day===1?1048920984:p.cash)&&
  r.openingBusiness===(day===1?fixed.employed*20*44:p.businessCash),'期初余额');
 check(r.productionTax===r.residentReturn&&r.productionTax%2===0&&r.productionTax<=4*r.units&&
  r.relievedHomes<=r.households&&2*r.relievedHomes<=r.residentReturn&&r.residentReturn<=200*r.relievedHomes,'生产税与居民返还');
 check(r.cash===r.openingCash+r.earned+r.residentReturn-r.spent&&
  r.businessCash===r.openingBusiness+r.spent+r.freightEarned-r.freightPaid-r.earned-r.productionTax&&
  r.cash+r.businessCash===r.openingCash+r.openingBusiness,'家庭与单位收支');

 // Interdistrict loads contain six packs and cost 48. A pack supplies
 // two portions. Local transfers never create a second sale.
 check(r.sent===r.received&&r.sent%6===0&&r.sent<=p.inventory&&r.freightPaid===r.freightEarned&&
  r.freightPaid===8*r.sent&&r.inventory+r.bought===p.inventory+r.produced+r.received-r.sent,'调拨与单位库存');
 check(r.shoppers<=r.households&&r.shoppers<=r.bought+r.jointPacks&&r.bought<=5*r.shoppers&&
  r.spent%3===0&&15*r.bought<=r.spent&&r.spent<=24*r.bought&&r.jointPacks*2<=r.shoppers&&
  r.giftPacks+r.jointPacks<=r.bought&&r.giftPacks<=r.donorHomes&&r.donorHomes<=r.households&&
  r.donorHomes<=r.sharedPortions&&r.sharedPortions<=3*r.donorHomes&&r.sharedPortions<=r.fedPeople,'采购与分享');
 check(r.pantry<=r.households&&r.pantry+r.portions===p.pantry+2*r.bought&&
  r.portions+r.unmet===2*r.population-r.minor&&r.stockGap+r.unaffordable===r.unmet&&
  r.soldOut<=r.stockGap&&r.stockGap<=2*r.soldOut,'家庭余粮与缺餐');
 check(r.hungry+r.fedPeople===r.population&&r.fedPeople<=r.portions&&r.portions<=2*r.fedPeople&&
  r.hungry<=r.unmet&&r.longHungry<=r.hungry&&(day>=7||r.longHungry===0),'进餐人数');
 // Anyone in the seven-day cohort must have gone without food on
 // each of the six preceding days, including across run boundaries.
 check(hunger.every(n=>n>=r.longHungry),'连续零餐跨日上限');
 hunger.push(r.hungry);
 if(hunger.length>6)hunger.shift();
 check(r.longWithWages+r.longWithoutWages===r.longHungry&&r.longBenefitOnly+r.longWithNoIncome===r.longWithoutWages&&
  r.longWithJob+r.longWithoutJob===r.longHungry&&r.longMinor+r.longWorkingAge+r.longRetired===r.longHungry&&
  r.longMinor<=r.minor&&r.longWorkingAge<=r.workingAge&&r.longRetired<=r.retired&&
  r.longBudgetOnly+r.longStockOnly+r.longMixed===r.longHungry,'连续零餐分组');
}

// A run emits one opening record even when it resumes after day one.
// Restarting must not reset yesterday's stocks, wallets or appointments.
export function historyCsv(segments,last=90){
 if(policy!==nameOf(12))throw Error('请复核新版全国日规则');
 if(!Array.isArray(segments)||!segments.length||!natural(last)||!last||last>1000000)throw Error('需要完整日报与预期末日');
 const csv=[['核账规则',...Object.values(columns),'前日区存档摘要','当日区存档摘要','当日核验区数','期初逐户比对区数'].join(',')];
 const hunger=[];
 let opening,prior={...baseline,inventory:0,pantry:0},day=1;
 for(const [i,text] of segments.entries()){
  let inSegment=false;
  for(const [j,line] of text.trimEnd().split(/\r?\n/).entries()){
   const fail=why=>{throw Error('第 '+(i+1)+' 份第 '+(j+1)+' 行 · '+why)};
   let row;
   try{row=JSON.parse(line)}catch{fail('JSON 不完整')}
   if(!row||typeof row!=='object'||Array.isArray(row))fail('无效日报');
   if(Object.hasOwn(row,'policy')&&row.policy!==policy)fail('政策不一致');
   if(row.day===0){
    if(j>0&&!inSegment||!matches(row,baseline)||opening&&!isDeepStrictEqual(row,opening))fail('开局基线不一致');
    opening=row;inSegment=false;continue;
   }
   if(!j)fail('缺少开局基线');
   verifyDay(row,prior,day,hunger);
   csv.push([policy,...keys.map(k=>row[k]),row.previousHeadsSha256??'',row.headsSha256,row.audit.advanced,row.audit.openingBalancesCompared].join(','));
   prior=row;day++;inSegment=true;
  }
  if(!inSegment)throw Error('日报在开局基线后截断');
 }
 if(day!==last+1)throw Error('预期第 '+last+' 日结束，实际到第 '+(day-1)+' 日');
 return csv.join('\n')+'\n';
}

if(import.meta.main){
 const [last,...paths]=process.argv.slice(2);
 try{
  if(!/^\d+$/.test(last)||!paths.length)throw Error('node national-history.mjs <预期末日> <日报.jsonl> [...]');
  process.stdout.write(historyCsv(paths.map(p=>readFileSync(p,'utf8')),Number(last)));
 }catch(error){console.error(error.message);process.exitCode=1}
}
