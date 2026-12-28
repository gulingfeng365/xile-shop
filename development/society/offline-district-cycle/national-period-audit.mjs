// CITY_NATIONAL=1 node national-period-audit.mjs local.db 60 run1.jsonl run2.jsonl
// A closing checkpoint holds one month of household flows. The summaries
// independently reconcile totals and link runs, not each prior day's
// attribution to individual homes. Neither source is a formal ledger.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {markets} from '../../../site/city2d-employment.js';
import {industries} from '../../../site/city2d-jobs.js';
import {distributionStats,equivalenceScale} from '../world63-c38-income-distribution.mjs';
import {nameOf} from './national-editions.mjs';
import {nationalLayout} from './national-layout.mjs';
import {openingRoster,child,senior} from './national-roster.mjs';
import {censusStore} from './national-store.mjs';

const country={cities:63,districts:296,settlements:18138,population:25000000,households:13227834,
 minor:5823567,retired:2761857,workingAge:16414576};
const days=30;
const flows=['earned','residentReturn','pensions','incomeSupport','contributions'];
const fields=[...flows,'productionTax','spent','openingCash','cash'];
const zero=keys=>Object.fromEntries(keys.map(k=>[k,0]));
const validHash=h=>typeof h==='string'&&/^[a-f0-9]{64}$/.test(h);
const income=r=>r.earned+r.residentReturn+r.pensions+r.incomeSupport-r.contributions;
function check(ok,why){if(!ok)throw Error('全月收入核验 · '+why)}

function account(r){
 for(const k of fields)check(Number.isSafeInteger(r[k])&&r[k]>=0&&r[k]<=Number.MAX_SAFE_INTEGER/1024,k);
 check(r.productionTax===r.residentReturn&&r.residentReturn%2===0&&r.earned%2===0&&r.earned<=40*r.workingAge&&
  r.contributions<=Math.floor(r.earned*12/100)&&r.pensions<=6*r.retired&&r.incomeSupport<=20*r.households&&
  r.contributions===r.pensions+r.incomeSupport,'税返或缴费收支');
 check(r.openingCash+income(r)===r.cash+r.spent,'家庭收支');
}

// Logs may span several months or restart with a day-zero opening marker.
// Only the requested calendar month may contribute to the result.
export function periodLedger(day,segments,scope=country){
 check(Number.isSafeInteger(day)&&day>0&&day<=1000000&&day%days===0,'需要完整游戏月的月末日');
 const firstDay=day-days+1,totals=zero(flows),seen=new Set();
 let policy,next=firstDay,prior,openingCash,openingHeadsSha256,spent=0,verifiedBeforeDays=0;
 for(const text of segments){
  for(const line of text.trimEnd().split(/\r?\n/)){
   let r;
   try{r=JSON.parse(line)}catch{throw Error('全月收入核验 · 日报 JSON 不完整')}
   check(Number.isSafeInteger(r?.day)&&r.day>=0,'日报日期');
   if(!r.day)continue;
   if(r.day<firstDay||r.day>day){
    if(r.day===firstDay-1){
     check(!prior&&validHash(r.headsSha256),'前月末日');
     prior=r;
    }
    if(r.day===day+1)check(prior?.day===day&&r.previousHeadsSha256===prior.headsSha256,'次月接续');
    continue;
   }
   check(r.day===next++,'日报缺失、重复或乱序');
   if(r.day===firstDay){policy=r.policy;check([nameOf(15),nameOf(16),nameOf(17)].includes(policy),'全国日报覆盖')}
   check(r.formal===false&&r.policy===policy&&r.complete===true&&r.pending===0&&r.audit?.allAccounts===true&&
    Object.keys(country).every(k=>r[k]===scope[k]),'全国日报覆盖');
   if(r.audit.verifiedBefore===true)verifiedBeforeDays++;
   if(r.day===firstDay){
    openingCash=r.openingCash;openingHeadsSha256=r.previousHeadsSha256;
    check(firstDay===1?openingHeadsSha256===null:validHash(openingHeadsSha256),'月初摘要');
    seen.add(openingHeadsSha256);
   }
   check(validHash(r.headsSha256)&&!seen.has(r.headsSha256)&&(!prior||
    r.previousHeadsSha256===prior.headsSha256&&r.openingCash===prior.cash),'日报摘要或余额接续');
   seen.add(r.headsSha256);
   account(r);
   for(const k of flows)totals[k]+=r[k];
   spent+=r.spent;
   prior=r;
  }
 }
 check(next===day+1,'缺少整月日报');
 check(openingCash+income(totals)===prior.cash+spent,'全月家庭收支');
 const last=Object.fromEntries(fields.map(k=>[k,prior[k]]));
 return {policy,scope,firstDay,day,openingHeadsSha256,headsSha256:prior.headsSha256,
  previousHeadsSha256:prior.previousHeadsSha256,verifiedBeforeDays,totals,last};
}

function group(){
 return {households:0,people:0,periodIncome:0,zeroIncomeHouseholds:0,zeroIncomePeople:0,hist:new Map()};
}
function add(g,size,amount,eq){
 g.households++;g.people+=size;g.periodIncome+=amount;
 if(!amount){g.zeroIncomeHouseholds++;g.zeroIncomePeople+=size}
 g.hist.set(eq,(g.hist.get(eq)??0)+size);
}
function stats({hist,...counts},nationalMedian){
 const rows=Array.from(hist,([income,people])=>({income,people}));
 const {median,mean,gini,s80s20}=counts.periodIncome?distributionStats(rows):
  {median:counts.people?0:null,mean:counts.people?0:null,gini:null,s80s20:null};
 const threshold=.6*(nationalMedian??median);
 const poorPeople=rows.reduce((n,r)=>n+(r.income<threshold?r.people:0),0);
 return {...counts,median,mean,gini,s80s20,poorPeople,poverty:counts.people?poorPeople/counts.people:null};
}

// Process one district at a time. Household income is counted once as a
// money flow but its equivalent value carries the weight of every member.
export function periodEvidence(ledger,checkpoint,rows){
 const {policy,scope,firstDay,day,headsSha256,previousHeadsSha256,openingHeadsSha256,totals,last,verifiedBeforeDays}=ledger;
 check(checkpoint?.headsSha256===headsSha256&&checkpoint.previousHeadsSha256===previousHeadsSha256,'月末存档接续');
 const hash=createHash('sha256'),cities=new Set(),districts=new Set(),closing=zero(fields);
 const all=group(),urban=group(),rural=group(),retiredAlone=group(),retiredTogether=group(),
  retiredWithOthers=group(),withoutRetirees=group(),withMinors=group();
 let settlements=0,minor=0,retired=0;
 for(const [d,b,state] of rows){
  const r=state?.report,values=state?.receipts?.periodIncome;
  check(r?.policy===policy&&state.day===day&&r.day===day&&r.incomeDays===days,'需要连续 30 日分户收入');
  check(r.district===d.district&&r.city===d.city&&!districts.has(d.district)&&validHash(state.digest),'重复或错区');
  cities.add(d.city);districts.add(d.district);hash.update(state.digest);
  account(r);
  // The cap is floored separately in each district. Applying it to the
  // national payroll would infer funds that were never available locally.
  check(r.pensions===Math.min(6*r.retired,Math.floor(r.earned*12/100)),'区养老金优先顺序');
  for(const k of fields)closing[k]+=r[k];
  const {families,flags,places}=b;
  check(r.population===d.population&&flags.length===r.population&&state.flags.length===r.population&&
   places.length===d.places.length&&families[0]===0&&families[r.households]===r.population&&
   values instanceof Uint16Array&&values.length===r.households&&families.length===values.length+1,'分户列');
  let minors=0,seniors=0,amount=0,next=0;
  for(const [k,{home,end}] of places.entries()){
   const {kind,population}=d.places[k];
   const area=kind==='main'||kind==='satellite'||kind==='town'?urban:rural;
   check(home===next&&end>=home&&end<=values.length&&families[end]-families[home]===population,'聚居点覆盖');
   next=end;settlements++;
   for(let h=home;h<end;h++){
    const start=families[h],stop=families[h+1],size=stop-start;
    let younger=0,children=0,older=0;
    for(let i=start;i<stop;i++){
     const age=flags[i]&(child|senior);
     check(age===(state.flags[i]&(child|senior))&&age!==(child|senior),'年龄组');
     // As in openingWallets, four of every eighteen minors are 14..17
     // for this scale only. The sequence resets per district, not per place.
     if(age===child){children++;if((minors++*7)%18<14)younger++}
     if(age===senior)older++;
    }
    check(size>children&&size<=4,'家庭人口');
    const money=values[h],eq=money/equivalenceScale(size-younger,younger);
    // At most two top-rate shifts per worker, six per retiree, twenty
    // in support and the full two-coin return ladder up to 200.
    check(money<=days*(40*(size-older-children)+6*older+20+200),'单户收入上限');
    amount+=money;seniors+=older;
    add(all,size,money,eq);
    add(area,size,money,eq);
    add(!older?withoutRetirees:older<size?retiredWithOthers:size===1?retiredAlone:retiredTogether,size,money,eq);
    if(children)add(withMinors,size,money,eq);
   }
  }
  check(minors===r.minor&&seniors===r.retired&&r.population-minors-seniors===r.workingAge,'区年龄组');
  minor+=minors;retired+=seniors;
  check(next===values.length&&amount===r.periodIncome,'区累计收入');
 }
 check(hash.digest('hex')===headsSha256,'区存档摘要');
 check(cities.size===scope.cities&&districts.size===scope.districts&&settlements===scope.settlements&&
  all.households===scope.households&&all.people===scope.population&&minor===scope.minor&&retired===scope.retired&&
  all.people-minor-retired===scope.workingAge,'全国人口覆盖');
 for(const k of fields)check(last[k]===closing[k],'月末日报 '+k);
 check(all.periodIncome===income(totals),'全月分户收入与日报合计');
 const national=stats(all);
 const summarize=g=>stats(g,national.median);
 return {formal:false,policy,firstDay,day,incomeDays:days,verifiedBeforeDays,openingHeadsSha256,
  previousHeadsSha256,headsSha256,coverage:scope,flows:totals,
  incomeBasis:'simulated-disposable-household-income-per-30-game-days',weight:'people',
  scale:'modified-OECD-estimated-4-of-18-minors-aged-14-17',povertyThreshold:.6*national.median,
  national,urban:summarize(urban),rural:summarize(rural),retiredAlone:summarize(retiredAlone),
  retiredTogether:summarize(retiredTogether),retiredWithOthers:summarize(retiredWithOthers),
  withoutRetirees:summarize(withoutRetirees),withMinors:summarize(withMinors)};
}

export async function auditPeriod(file,day,paths){
 check(file&&Array.isArray(paths)&&paths.length,'需要本地月末存档和日报');
 const ledger=periodLedger(day,paths.map(p=>readFileSync(p,'utf8')));
 check(markets.length===3552,'CITY_NATIONAL=1 required');
 const layout=await nationalLayout(),store=censusStore(file,layout,markets,industries,{readOnly:true});
 try{
  const revision=store.revision(),{checkpoint}=store.reports(day);
  function* rows(){
   for(const d of layout){
    const book=openingRoster(d,{legacyRoles:store.legacyRoles});
    yield [d,book,store.read(d,book)];
   }
  }
  const result=periodEvidence(ledger,checkpoint,rows());
  check(store.revision()===revision,'核验过程中存档已变更');
  return result;
 }finally{store.close()}
}

if(import.meta.main){
 const [file,day,...paths]=process.argv.slice(2);
 try{console.log(JSON.stringify(await auditPeriod(file,Number(day),paths),null,2))}
 catch(e){console.error(e.message);process.exitCode=1}
}
