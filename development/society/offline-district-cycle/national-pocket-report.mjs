// Read every private household through the normal display reader, then
// discard it. Only anonymous sums leave this offline, read-only check.
import {industries} from '../../../site/city2d-jobs.js';
import {markets} from '../../../site/city2d-employment.js';
import {populationIndexInfo} from '../world63-pop-generated-index.mjs';
import {nationalLayout} from './national-layout.mjs';
import {openingRoster,check} from './national-roster.mjs';
import {censusStore,policy} from './national-store.mjs';
import {planWorksites} from './national-worksites.mjs';
import {districtReader} from './national-household.mjs';
import {auditDistrict} from './national-household-audit.mjs';

const amount=v=>Number.isSafeInteger(v)&&v>=0;
const groups=['worked','cover','resting','absent','other','retired','minor'];
const fields=['openingPocket','pocket','gross','deduction','net','support','pension','benefit','spent'];
// All liquidity columns below exclude dependent children. A person who
// started at zero may still have received and spent money during the day.
const liquidity=['adultZeroHome','adultZeroWithFamilyCash','adultZeroAlone','adultBecameZero',
 'adultRecovered','adultStillZero','adultZeroBeforeSpending','adultZeroAfterSpending','adultZeroWithNetWage'];
const all=['people','zeroOpen','zeroClose','shifts',...fields,...liquidity];
const empty=keys=>Object.fromEntries(keys.map(key=>[key,0]));
const sums=()=>Object.fromEntries(groups.map(g=>[g,empty(all)]));
const combine=(total,line)=>{for(const k of all)total[k]+=line[k]};
const totalOf=table=>{
 const row=empty(all);
 for(const g of groups)combine(row,table[g]);
 return row;
};

export function collectHome(table,home){
 const {members,closingCash,receipt,earned}=home;
 let adult=0,opening=0,closing=0,wage=0,cost=0;
 for(const m of members){
  const {ageGroup:age,personal:p,worked,absence,openingPocket,pocket}=m;
  if(age==='minor'){
   check(!p&&openingPocket===0&&pocket===0&&!worked&&!m.earned&&!m.paidShifts,'minor-cash');
   table.minor.people++;table.minor.zeroOpen++;table.minor.zeroClose++;
   continue;
  }
  const retired=age==='retired';
  check((retired||age==='workingAge')&&p&&amount(pocket)&&amount(openingPocket),'missing-adult');
  check(p.gross===m.earned&&p.gross===p.net+p.deduction&&
   (worked?p.net>0&&m.paidShifts>=1&&m.paidShifts<=2&&!absence&&!retired&&
    m.job?.pay*m.paidShifts===m.earned:m.paidShifts===0&&p.gross===0)&&
   (retired||!p.pension)&&openingPocket+p.net+p.support+p.pension+p.benefit===p.spent+pocket,
   'personal-wage-mismatch');
  const row=table[worked?m.labourStatus==='temporary'?'cover':'worked':
   absence==='rest'?'resting':absence?'absent':retired?'retired':'other'];
  row.people++;
  if(!openingPocket)row.zeroOpen++;
  if(!pocket){
   row.zeroClose++;
   if(!closingCash)row.adultZeroHome++;
   else row.adultZeroWithFamilyCash++;
   if(members.length===1)row.adultZeroAlone++;
   if(openingPocket)row.adultBecameZero++;
   else row.adultStillZero++;
   if(p.spent)row.adultZeroAfterSpending++;
   else row.adultZeroBeforeSpending++;
   if(p.net)row.adultZeroWithNetWage++;
  }else if(!openingPocket)row.adultRecovered++;
  row.shifts+=m.paidShifts;
  for(const k of fields){
   const value=k==='openingPocket'||k==='pocket'?m[k]:p[k];
   check(amount(value),'invalid-pocket-entry');
   row[k]+=value;
  }
  adult++;opening+=openingPocket;closing+=pocket;wage+=p.gross;cost+=p.spent;
 }
 check(adult>0&&wage===earned&&opening===receipt.openingCash&&closing===closingCash&&cost===receipt.spent,
  'unbalanced-personal-display');
}

export function readBalances(d,book,origin,state){
 check(state?.report?.policy===policy&&state.receipts?.pockets,'v17-required');
 const {day,report:r}=state,table=sums();
 auditDistrict(d,book,state);
 const {household}=districtReader(d,book,origin,state);
 for(let h=0;h<r.households;h++){
  const start=origin+book.families[h];
  const home=household(start,720);
  check(home.householdFirst===start&&home.day===day&&home.members.length===book.families[h+1]-book.families[h],
   'unpaired-household');
  collectHome(table,home);
 }
 const t=totalOf(table);
 for(const g of groups){
  if(g==='minor')continue;
  const x=table[g];
  check(x.adultZeroHome+x.adultZeroWithFamilyCash===x.zeroClose&&x.adultZeroAlone<=x.adultZeroHome&&
   x.adultBecameZero+x.adultStillZero===x.zeroClose&&x.adultRecovered+x.adultStillZero===x.zeroOpen&&
   x.adultZeroBeforeSpending+x.adultZeroAfterSpending===x.zeroClose&&
   x.adultZeroWithNetWage<=x.adultZeroAfterSpending,'personal-transition-mismatch');
 }
 check(t.people===r.population&&t.gross===r.earned&&t.deduction===r.contributions&&t.spent===r.spent&&
  t.shifts===r.paidShifts&&t.openingPocket===r.openingCash&&t.pocket===r.cash&&t.support===r.incomeSupport&&
  t.pension===r.pensions&&t.benefit===r.residentReturn&&table.resting.people===r.resting&&
  table.cover.people===r.temporary&&table.worked.people+table.cover.people===r.worked&&
  table.minor.people===r.minor&&table.retired.people===r.retired,'district-display-mismatch');
 return table;
}

export async function pocketReport(file,day,onDistrict){
 check(markets.length===3552&&Number.isSafeInteger(day)&&day>0,'national-display-only');
 const layout=await nationalLayout(),index=populationIndexInfo().districts;
 const store=censusStore(file,layout,markets,industries,{readOnly:true});
 try{
  const revision=store.revision(),{checkpoint}=store.reports(day);
  const cities=new Map(),table=sums();
  let homes=0;
  for(const [i,d] of layout.entries()){
   const book=openingRoster(d,{legacyRoles:store.legacyRoles});
   Object.assign(book,planWorksites(d,book));
   const state=store.read(d,book);
   check(state?.day===day&&index[i].district===d.district,'wrong-personal-day');
   const rows=readBalances(d,book,index[i].ordinalFirst,state);
   homes+=state.report.households;
   const city=cities.get(d.city)??{city:d.city,districts:0,...empty(all)};
   for(const group of groups)combine(table[group],rows[group]);
   city.districts++;combine(city,totalOf(rows));cities.set(d.city,city);
   onDistrict?.(i+1);
  }
  const total=totalOf(table);
  check(store.revision()===revision&&layout.length===296&&cities.size===63&&
   total.people===25000000&&homes===13227834,'incomplete-or-changing-world');
  return {formal:false,policy,day,unit:'legacy-model-unit',source:'closed-sqlite-household-display',
   households:homes,districts:layout.length,checkpoint:checkpoint?.headsSha256,
   total,groups:table,cities:[...cities.values()]};
 }finally{store.close()}
}

if(import.meta.main)console.log(JSON.stringify(await pocketReport(process.argv[2],Number(process.argv[3]),
 n=>{if(n%16===0||n===296)console.error('verified',n)}),null,2));
