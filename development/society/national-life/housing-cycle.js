// Initial supply is a set of city activations over a verified immutable plan.
// Days are model days only. A city can be switched on once in a run. There is
// no automatic recurring builder and no write to the registered housing store.
import {housingMarket} from './housing-market.js';

const check=(ok,message)=>{if(!ok)throw Error('住宅市场校验失败 · '+message)};
export function createHousing(data,built=true){
 const plan=data.construction;
 if(!plan)return null;
 check(plan.projects.length===data.cities.length,'缺少城市');
 const inputs=data.cities.map((c,i)=>{
   const {demand,stats}=plan.projects[i];
   check(demand.city===c.city&&stats.units===demand.units&&stats.units===stats.rental+stats.owned,'住宅总数');
   const city={city:c.city,districts:c.districts,homes:{districts:c.homes.districts}};
   const gaps={city:c.city,rows:demand.rows.map(({sites,...r})=>r)};
   return {city,gaps,stats};
 });
 check(typeof built==='boolean','初始化状态');
 return {inputs,builtOn:inputs.map(()=>built?0:null),day:0,month:0,incomePct:100,prior:null,
   cities:[],formal:false,writes:0};
}
function quote(h,i){
 const {city,gaps}=h.inputs[i];
 const market=housingMarket(city,gaps,h.builtOn[i]!==null,{incomePct:h.incomePct,previous:h.prior?.[i]});
 market.bills=market.rows.flatMap(r=>r.rentByBand);
 check(market.bills.reduce((a,b)=>a+b,0)===market.totals.monthlyRent,'租金分组');
 check(market.month===h.month&&market.totals.shortage===(market.built?0:h.inputs[i].stats.units),'补建结果');
 return market;
}
export function advanceHousing(previous,day,incomePct){
 if(!previous)return null;
 check(previous.day+1===day,'日期不连续');
 if(day%30!==1)return {...previous,day};
 const h={...previous,day,month:previous.month+1,incomePct,prior:previous.month?previous.cities:null};
 h.cities=h.inputs.map((_,i)=>quote(h,i));
 return h;
}
export function finishConstruction(state,city=null){
 const prev=state.housing;
 check(prev&&prev.day===state.day,'未加载住宅街区');
 check(city===null||Number.isInteger(city)&&city>=0&&city<prev.inputs.length,'城市');
 const selected=prev.builtOn.map((d,i)=>d===null&&(city===null||city===i));
 if(!selected.some(Boolean))return state;
 const housing={...prev,builtOn:prev.builtOn.map((d,i)=>selected[i]?state.day:d)};
 if(state.day)housing.cities=prev.cities.map((m,i)=>selected[i]?quote(housing,i):m);
 return {...state,housing};
}
export function supplyReport(h,city=null){
 const result={units:0,added:0,shortage:0,buildings:0,blocks:0,floors:0,urban:0,rural:0,
   rental:0,owned:0,faces:[0,0,0,0],completed:0};
 for(const [i,{stats:s}] of h.inputs.entries()){
   if(city!==null&&city!==i)continue;
   result.units+=s.units;
   if(h.builtOn[i]===null){result.shortage+=s.units;continue}
   result.completed++;result.added+=s.units;
   for(const k of ['buildings','blocks','floors','urban','rural','rental','owned'])result[k]+=s[k];
   s.faces.forEach((n,j)=>result.faces[j]+=n);
 }
 check(result.units===result.added+result.shortage,'剩余缺口');
 return result;
}
