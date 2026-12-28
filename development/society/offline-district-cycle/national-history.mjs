// node national-history.mjs 90 first-month.jsonl next-months.jsonl > history.csv
// For an archived chain use node national-history.mjs --edition=14 2 old.jsonl
// Read only the national-run JSONL summaries. Their audit flags attest to
// the source run; this independent pass reconciles daily aggregate balances.
// The chain detects mismatched runs. It cannot authenticate an archive.
import {readFileSync} from 'node:fs';
import {isDeepStrictEqual} from 'node:util';
import {currentEdition,nameOf} from './national-editions.mjs';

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
 pensions:'养老金',incomeSupport:'收入补助',contributions:'缴费',productionTax:'生产税',residentReturn:'居民返还',relievedHomes:'获返还户',freightPaid:'调入支出',freightEarned:'调出收入',
 openingInventory:'商店期初库存包',sent:'调出包',received:'调入包',produced:'生产包',inventory:'商店期末库存包',
 bought:'家庭购入包',shoppers:'采购人',packSales:'零售包货款',kitchenPacks:'厨房领用包',openingKitchen:'厨房期初余份',
 kitchenLeft:'厨房期末余份',produceCrates:'生鲜产出箱',openingFresh:'生鲜期初余件',freshLeft:'生鲜期末余件',
 workMeals:'工作餐份',schoolMeals:'学校餐份',homeCooked:'自炊份',restaurantMeals:'堂食份',deliveryMeals:'外卖份',
 deliveries:'外卖单',communityMeals:'社区餐份',mealOrders:'晚餐订单',mealSales:'餐食及生鲜原价',
 aidLimit:'餐费减免额度',aidHomes:'获减免户',mealAid:'实际减免',spent:'家庭净消费',
 jointPacks:'合购包',giftPacks:'赠购包',sharedPortions:'分享份',donorHomes:'分享户',pantry:'家庭余粮份',portions:'进食份',
 fedPeople:'有餐人数',hungry:'零餐人数',unmet:'缺餐份',stockGap:'缺货份',unaffordable:'买不起份',soldOut:'有钱未买到包',
 longHungry:'连续至少七日零餐人数',longWithWages:'连续零餐有工资户成员',longWithoutWages:'连续零餐无工资户成员',
 longBenefitOnly:'连续零餐仅返还户成员',longWithNoIncome:'连续零餐无收入户成员',
 longWithJob:'连续零餐有任职户成员',longWithoutJob:'连续零餐无任职户成员',
 longMinor:'连续零餐未成年',longWorkingAge:'连续零餐工作龄',longRetired:'连续零餐退休龄',
 longBudgetOnly:'连续零餐当日仅缺钱',longStockOnly:'连续零餐当日仅缺货',longMixed:'连续零餐当日兼缺钱缺货'};
const insurance=['pensions','incomeSupport','contributions'];
const food=['openingInventory','packSales','kitchenPacks','openingKitchen','kitchenLeft','produceCrates','openingFresh',
 'freshLeft','workMeals','schoolMeals','homeCooked','restaurantMeals','deliveryMeals','deliveries','communityMeals',
 'mealOrders','mealSales','aidLimit','aidHomes','mealAid'];
const keys=Object.keys(columns);
const matches=(row,required)=>Object.entries(required).every(([k,v])=>row?.[k]===v);
const natural=n=>Number.isSafeInteger(n)&&n>=0;

// The source simulation uses nonnegative integer balances and counts.
// Cap terms before addition so invalid large JSON numbers cannot round
// two different sides of a balance to the same IEEE-754 value.
function verifyDay(r,p,day,hunger,edition){
 function check(ok,field){if(!ok)throw Error('第 '+day+' 日未通过核账 · '+field)}
 check(r.day===day,'日报不连续');
 check(matches(r,{...fixed,complete:true,pending:0,reserved:3780}),'全国覆盖');
 check(matches(r.audit,requiredAudit),'全区逐户核验');
 check(r.policy===nameOf(edition)&&typeof r.headsSha256==='string'&&/^[a-f0-9]{64}$/.test(r.headsSha256)&&
  r.headsSha256!==p.headsSha256&&r.previousHeadsSha256===(day===1?null:p.headsSha256),'区存档接续');
 check(r.retailSupport<=r.temporary&&r.retailSupport*12<=(day===1?0:p.shoppers-p.jointPacks),'零售服务班次');
 // Historical v12 has only household pack sales. Normalize exclusively
 // for checking the common equations, never emit absent income channels.
 if(edition<15){
  check(insurance.every(k=>!Object.hasOwn(r,k)),'旧版收入列');
  r={...r,pensions:0,incomeSupport:0,contributions:0};
 }
 if(edition<13){
  check(food.every(k=>!Object.hasOwn(r,k)),'旧版餐食列');
  r={...r,...Object.fromEntries(food.map(k=>[k,0])),openingInventory:p.inventory,packSales:r.spent};
 }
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
 check(r.openingCash===p.cash&&r.openingBusiness===p.businessCash,'期初余额');
 check(r.productionTax===r.residentReturn&&r.productionTax%2===0&&r.productionTax<=4*r.units&&
  r.relievedHomes<=r.households&&2*r.relievedHomes<=r.residentReturn&&r.residentReturn<=200*r.relievedHomes,'生产税与居民返还');
 // The archive holds the national sum only. The district and household
 // ceilings are checked against each ledger by national-coverage.
 check(r.contributions===r.pensions+r.incomeSupport&&r.contributions<=Math.floor(r.earned*12/100)&&
  r.pensions<=6*r.retired&&r.incomeSupport<=20*r.households&&r.contributions<=20*r.households,'养老金与补助');
 check(r.cash===r.openingCash+r.earned+r.residentReturn+r.pensions+r.incomeSupport-r.contributions-r.spent&&
  r.businessCash===r.openingBusiness+r.spent+r.freightEarned-r.freightPaid-r.earned-r.productionTax&&
  r.cash+r.businessCash===r.openingCash+r.openingBusiness,'家庭与单位收支');

 // Fresh crates divert today's output before any prepared packs enter
 // stock. District kitchens keep at most one portion and four raw items.
 const output=r.produced+r.produceCrates;
 check([24,32,16,12].reduce((n,rate)=>n+Math.ceil(output/rate),0)<=r.paidShifts-r.retailSupport&&
  r.productionTax<=output,'生产班次与产出');
 check(r.openingInventory===p.inventory&&r.openingFresh===(p.freshLeft??0)&&r.openingKitchen===(p.kitchenLeft??0),'食物期初库存');
 check(r.sent===r.received&&r.sent%6===0&&r.sent<=p.inventory&&(day>1||!r.sent)&&r.freightPaid===r.freightEarned&&
  r.freightPaid===8*r.sent&&r.inventory+r.bought+r.kitchenPacks===r.openingInventory+r.produced+r.received-r.sent,'调拨与单位库存');
 check(r.shoppers<=r.households&&r.shoppers<=r.bought+r.jointPacks&&r.bought<=5*r.shoppers&&
  r.packSales%3===0&&15*r.bought<=r.packSales&&r.packSales<=24*r.bought&&r.jointPacks*2<=r.shoppers&&
  r.giftPacks+r.jointPacks<=r.bought&&r.giftPacks<=r.donorHomes&&r.donorHomes<=r.households&&
  r.donorHomes<=r.sharedPortions&&r.sharedPortions<=3*r.donorHomes&&r.sharedPortions<=r.fedPeople,'采购与分享');
 const prepared=r.workMeals+r.schoolMeals+r.communityMeals+r.restaurantMeals+r.deliveryMeals;
 check(r.kitchenLeft<=r.districts&&prepared+r.kitchenLeft===r.openingKitchen+2*r.kitchenPacks&&
  r.workMeals<=r.worked&&r.schoolMeals<=r.minor+r.students,'厨房餐食');
 check(r.freshLeft<=4*r.districts&&r.homeCooked+r.freshLeft===r.openingFresh+5*r.produceCrates&&
  r.homeCooked%2===0,'生鲜与自炊');
 // Per home at most one evening order. A grocery order buys 1..4 pairs,
 // a prepared order feeds 1..4 people, and delivery is charged per trip.
 const orderMin=[r.homeCooked/2,r.restaurantMeals,r.communityMeals].reduce((n,v)=>n+Math.ceil(v/4),r.deliveries);
 check(r.deliveries<=r.deliveryMeals&&r.deliveryMeals<=4*r.deliveries&&
  orderMin<=r.mealOrders&&r.mealOrders<=r.households&&
  r.mealOrders<=r.homeCooked/2+r.restaurantMeals+r.communityMeals+r.deliveries,'晚餐订单');
 const rawSales=r.mealSales-6*r.workMeals-4*(r.schoolMeals+r.communityMeals)-
  10*(r.restaurantMeals+r.deliveryMeals)-3*r.deliveries;
 check(rawSales%2===0&&5*r.homeCooked<=rawSales&&rawSales<=8*r.homeCooked,'餐食与生鲜计价');
 // Each district floors its own previous net sales / 5. The national
 // remainder is a sum of 296 remainders, not just one rounding operation.
 const remainder=edition>=13?p.spent-5*r.aidLimit:0;
 check(remainder>=0&&remainder<=4*r.districts&&r.mealAid<=r.aidLimit&&
  r.aidHomes<=r.households&&r.aidHomes<=r.mealAid&&r.mealAid<=64*r.aidHomes&&
  r.spent===r.packSales+r.mealSales-r.mealAid,'餐费减免与净消费');
 check(r.pantry<=r.households&&r.pantry+r.portions===p.pantry+2*r.bought+prepared+r.homeCooked&&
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
export function historyCsv(segments,last=90,edition=currentEdition){
 if(![12,13,14,15,16,17].includes(edition))throw Error('请复核新版全国日规则');
 if(!Array.isArray(segments)||!segments.length||!natural(last)||!last||last>1000000)throw Error('需要完整日报与预期末日');
 const policy=nameOf(edition),fields=keys.filter(k=>(edition>=15||!insurance.includes(k))&&(edition>=13||!food.includes(k)));
 const csv=[['核账规则',...fields.map(k=>columns[k]),'前日区存档摘要','当日区存档摘要','当日核验区数','期初逐户比对区数'].join(',')];
 const hunger=[];
 let opening,prior={...baseline,cash:edition>=13?2614527483:1048920984,businessCash:fixed.employed*20*44,
  inventory:edition>=13?2*fixed.population-fixed.minor:0,freshLeft:0,kitchenLeft:0,pantry:0},day=1;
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
   verifyDay(row,prior,day,hunger,edition);
   csv.push([policy,...fields.map(k=>row[k]),row.previousHeadsSha256??'',row.headsSha256,row.audit.advanced,row.audit.openingBalancesCompared].join(','));
   prior=row;day++;inSegment=true;
  }
  if(!inSegment)throw Error('日报在开局基线后截断');
 }
 if(day!==last+1)throw Error('预期第 '+last+' 日结束，实际到第 '+(day-1)+' 日');
 return csv.join('\n')+'\n';
}

if(import.meta.main){
 const args=process.argv.slice(2);
 const edition=/^--edition=\d+$/.test(args[0])?Number(args.shift().slice('--edition='.length)):currentEdition;
 const [last,...paths]=args;
 try{
  if(!/^\d+$/.test(last)||!paths.length)throw Error('node national-history.mjs [--edition=14] <预期末日> <日报.jsonl> [...]');
  process.stdout.write(historyCsv(paths.map(p=>readFileSync(p,'utf8')),Number(last),edition));
 }catch(error){console.error(error.message);process.exitCode=1}
}
