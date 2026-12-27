// Private planning only. Inputs come from the current household and market readers.
import {GROUPS,TARGET,groupOf,equivalenceScale,observedHouseholdIncome} from './world63-c38-income-distribution.mjs';
import {fleet,quoteCar,secondHand,specialPermit} from '../../site/city2d-fleet.js';

const compact=quoteCar(1).total;
const logistic=x=>1/(1+Math.exp(-x));
const natural=x=>Number.isSafeInteger(x)&&x>=0;
export const passenger=model=>natural(model)&&!!fleet[model]&&!specialPermit(model)
 &&fleet[model][5]>=2&&fleet[model][5]<=8&&fleet[model][4]!=='truck'&&quoteCar(model).category!=='作业机械';

function weights(offset,group,size,rural,transit,income,price){
 const utility=offset+.38*(group-2)+.34*Math.min(3,size-1)+.42*rural-1.15*transit+
  .65*Math.log(Math.max(.001,income/TARGET.median)*compact/price);
 const first=logistic(utility);
 return [first,first*logistic(utility-2.3)];
}

// Eurostat road_eqs_carhab PL 2023. Private fraction is an adjustable
// scenario assumption, never a quota, title count or population generator.
export function calibrateDemand({validation:v},privateFraction=.8){
 if(!v.ok||v.national.people!==25000000||v.national.households!==13227834||
    !(privateFraction>0&&privateFraction<=1))throw Error('C38 coverage');
 const target=v.national.people*595/1000*privateFraction;
 function expected(offset){
  let total=0;
  for(const area of ['urban','rural']){
   const rural=area==='rural';
   for(const [i,g] of v[area].groups.entries()){
    if(g.name!==GROUPS[i])throw Error('C38 groups');
    for(const single of [true,false]){
     const count=single?g.singleHouseholds:g.multiHouseholds;
     if(!count)continue;
     const size=single?1:(g.people-g.singleHouseholds)/count;
     const [one,two]=weights(offset,i,size,rural,rural?.25:.7,g.meanHousehold,compact);
     total+=count*(one+(single?0:two));
    }
   }
  }
  return total;
 }
 let lo=-50,hi=50;
 for(let i=0;i<55;i++){
  const mid=(lo+hi)/2;
  if(expected(mid)<target)lo=mid;else hi=mid;
 }
 if(Math.abs(expected(hi)-target)>1)throw Error('unreachable benchmark');
 return {offset:hi,scenarioExpected:expected(hi),privateFraction};
}

function quantile(id){
 let h=2166136261;
 for(const c of id)h=Math.imul(h^c.codePointAt(0),16777619);
 h^=h>>>16;h=Math.imul(h,0x7feb352d);h^=h>>>15;
 return (h>>>0)/2**32;
}

export function familyDemand({householdId,members,area,transit,spaces,initial,period,authority,
 offset,model,listing,now,owned,savings,loan}){
 if(!householdId||!members?.length||new Set(members.map(m=>m.cid)).size!==members.length||
  members.some(m=>!m.cid||!natural(m.age))||!['urban','rural'].includes(area)||
  !Number.isFinite(offset)||!Number.isFinite(transit)||transit<0||transit>1||
  !natural(spaces)||!natural(owned)||!natural(now)||!passenger(model))return null;
 const size=members.length,older=members.filter(m=>m.age>=14).length;
 const scale=equivalenceScale(older,size-older);
 const actual=observedHouseholdIncome({...period,size,scale},authority);
 if(!actual&&(initial?.model!==true||!GROUPS.includes(initial.group)))return null;
 const income=actual?.disposableIncome??initial.householdMonthlyIncome;
 if(!Number.isFinite(income)||income<0)return null;
 const group=actual?groupOf(actual.equivalentIncome,TARGET.median):GROUPS.indexOf(initial.group);
 const drivers=members.filter(m=>m.age>=18&&m.licensed===true&&m.lifeState==='active').length;
 const quote=quoteCar(model);
 const used=listing?.model===model&&listing.invoice&&listing.condition>0&&listing.purchased<=now
  ?secondHand(listing,now).total:null;
 const price=natural(used)&&used>0?Math.min(used,quote.total):quote.total;
 const [one,two]=weights(offset,group,size,area==='rural',transit,income,price);
 const u=quantile(householdId);
 const desired=Math.min(drivers,spaces,u<two?2:u<one?1:0);
 const gap=Math.max(0,desired-owned);
 const cash=natural(savings)&&savings>=price;
 const finance=natural(savings)&&natural(loan?.down)&&natural(loan.monthly)&&loan.monthly>0&&
  loan.price===price&&savings>=loan.down&&loan.monthly<=income*.2;
 return {householdId,group:GROUPS[group],basis:actual?'observed':'initial',desired,gap,
  intent:!gap?(drivers&&!owned&&income>=quote.daily?'rent':null):
   cash?(price===quote.total?'new':'used'):finance?'loan':'save',
  price,rentalDaily:quote.daily,writes:0};
}
