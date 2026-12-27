// The intervention is a production limit for one city and one industry.
// Opening inventory stays on sale. A shadow market starts from the same
// previous close and pays the same rent schedule each day. Never sum the
// shadow ledger into national totals.
import {step} from './city2d-national-market.js';

export const observationDays=7;
export const exerciseSectors=[6,7,8,10];
export function productionLimit(input,days){
 if(!input||typeof input!=='object'||Object.keys(input).some(k=>!['city','sector','availablePct'].includes(k))||
    !Number.isInteger(input.city)||input.city<0||input.city>=63||!exerciseSectors.includes(input.sector)||
    !Number.isInteger(input.availablePct)||input.availablePct<0||input.availablePct>100||
    !Number.isInteger(days)||days<1||days>30)throw Error('限产城市、行业、比例或时长无效');
 return {city:input.city,sector:input.sector,availablePct:input.availablePct};
}
export function beginProductionTest(state,input,days){
 const limit=productionLimit(input,days);
 const baseline=state.markets[limit.city];
 if(baseline.day!==state.day||baseline.city!==limit.city||state.study?.until>state.day)
   throw Error('限产日期冲突');
 const study={limit,baseline,from:state.day+1,until:state.day+days,history:[],formal:false,writes:0};
 return {...state,study};
}
export function restrictionAt(study,city,day){
 return study&&study.limit.city===city&&day>=study.from&&day<=study.until?study.limit:null;
}
function summary(m,sector){
 const t=m.totals,f=m.firms.find(row=>row.sector===sector);
 return {sold:t.sold,stockout:t.stockout,unaffordable:t.unaffordable,stock:t.stock,profit:t.profit,
   householdCash:t.cash,foodSpending:t.spent,rentArrears:t.rentArrears??0,firmArrears:t.firmArrears,
   siteOutput:f.produced,siteIncome:f.revenue,siteProfit:f.profit,siteUnfilled:f.unfilledOrders};
}
export function compareProduction(study,markets,settings,housing){
 if(!study||!study.baseline)return study??null;
 const {limit:{city,sector},until}=study;
 const actual=markets[city];
 const baseline=step(study.baseline,settings,housing?.cities[city].bills??null);
 if(actual.day!==baseline.day||actual.city!==baseline.city)throw Error('经营对照日期不一致');
 const item={day:actual.day,limited:actual.day<=until,
   actual:summary(actual,sector),baseline:summary(baseline,sector)};
 const history=[...study.history,item];
 return {...study,history,baseline:actual.day>=until+observationDays?null:baseline};
}
