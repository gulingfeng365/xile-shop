// Read-only, unlinked population counts from ONE reconciled day.
// A missing portion is a model target, not a measured nutritional deficit.
import {markets} from '../../../site/city2d-employment.js';
import {industries} from '../../../site/city2d-jobs.js';
import {nationalLayout} from './national-layout.mjs';
import {openingRoster,child,senior,workedFlag,employedFlag,check} from './national-roster.mjs';
import {censusStore} from './national-store.mjs';
import {editionOf} from './national-editions.mjs';
import {mealKinds,unpackOrder} from './national-dining.mjs';

const nat=n=>Number.isSafeInteger(n)&&n>=0;
const empty=()=>({households:0,people:0,first:0,second:0});
function bookGroup(groups,group,first,second,size){
 const row=groups[group]??=empty();
 row.households++;row.people+=size;row.first+=first;row.second+=second;
}
export function mealGaps(){
 const households=empty(),short=empty();
 const totals={coverage:households,affected:short,ageActivity:{minor:0,retired:0,working:0,resting:0,otherAdult:0},
  cash:{},receiving:{},channel:{},districtBudget:{},districtStock:{},paidShifts:{},family:{},districts:0};
 function add(book,state){
  const {report:r,cash,flags,events,receipts}=state;
  const {families}=book;
  check(editionOf(r.policy)>=15&&nat(r.aidLimit)&&nat(r.mealAid)&&r.aidLimit>=r.mealAid&&
   nat(r.inventory)&&cash.length===r.households&&families.length===cash.length+1&&
   flags.length===events.length&&flags.length===r.population&&families[0]===0&&families.at(-1)===flags.length,
   'meal-gap-input');
  const available=r.aidLimit-r.mealAid;
  let first=0,second=0;
  for(let h=0;h<cash.length;h++){
   const begin=families[h],end=families[h+1],size=end-begin;
   let f=0,s=0,kids=0,workers=0;
   check(size>0&&size<=4&&nat(cash[h]),'meal-gap-family');
   for(let i=begin;i<end;i++){
    const a=flags[i],eaten=a>>4,isChild=!!(a&child);
    check(eaten<=(isChild?1:2),'meal-gap-portion');
    if(isChild)kids++;
    if(a&workedFlag)workers++;
    if(!eaten)f++;
    if(!isChild&&eaten<2)s++;
    if(eaten<(isChild?1:2)){
     const kind=isChild?'minor':a&senior?'retired':a&workedFlag?'working':
      a&employedFlag&&events[i]&32?'resting':'otherAdult';
     totals.ageActivity[kind]+=Number(!eaten)+Number(!isChild);
    }
   }
   first+=f;second+=s;
   if(!(f+s))continue;
   const remaining=cash[h],aid=receipts.aid[h];
   check(nat(aid)&&aid<=64&&(!aid||!remaining),'meal-gap-aid');
   short.households++;short.people+=size;short.first+=f;short.second+=s;
   const group=(target,key)=>bookGroup(totals[target],key,f,s,size);
   group('cash',!remaining?'zero':remaining<4?'oneToThree':remaining<7?'fourToSix':remaining<15?'sevenToFourteen':'atLeastFifteen');
   group('receiving',aid===64?'atCap':aid?'part':'none');
   group('channel',mealKinds[unpackOrder(receipts.orders[h])?.kind]??'noEveningOrder');
   group('districtBudget',available===0?'depleted':available<15?'underOnePack':'unspent');
   group('districtStock',r.inventory===0?'depleted':'inStock');
   group('paidShifts',workers?'some':'none');
   group('family',kids?'withMinors':'adults');
  }
  check(first===r.hungry&&first+second===r.unmet,'meal-gap-total');
  households.households+=cash.length;households.people+=flags.length;households.first+=first;households.second+=second;
  totals.districts++;
 }
 return {add,totals};
}
export async function auditMealGaps(file,day){
 check(markets.length===3552&&nat(day)&&day>0,'CITY_NATIONAL=1 node national-meal-gap.mjs file day');
 const layout=await nationalLayout(),store=censusStore(file,layout,markets,industries,{readOnly:true});
 try{
  const start=store.revision(),{checkpoint}=store.reports(day),audit=mealGaps();
  let policy=null;
  for(const d of layout){
   const book=openingRoster(d,{legacyRoles:store.legacyRoles}),row=store.read(d,book);
   policy??=row.report.policy;
   check(row.report.policy===policy&&row.report.day===day,'meal-gap-edition');
   audit.add(book,row);
  }
  check(store.revision()===start&&audit.totals.coverage.people===25000000&&audit.totals.districts===296,'meal-gap-coverage');
  return {formal:false,day,policy,headsSha256:checkpoint.headsSha256,...audit.totals};
 }finally{store.close()}
}
if(import.meta.main)console.log(JSON.stringify(await auditMealGaps(process.argv[2],Number(process.argv[3])),null,2));
