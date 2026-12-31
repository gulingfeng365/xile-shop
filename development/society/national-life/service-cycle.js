// Initial facilities exist only in the parallel developer exercise. A
// completion marks the end of a day. It cannot consume a waiting list twice.
import {serviceSites} from './service-buildings.js';
import {stepServices} from './city2d-national-services.js';

export function createServices(data){
 if(!data.serviceStock)return null;
 const cities=data.cities.map(c=>serviceSites(c,data.serviceStock.cities[c.city]));
 return {cities,builtOn:cities.map(()=>null),formal:false,writes:0};
}
export function finishServices(state,city=null){
 const plan=state.serviceBuild;
 if(!plan||(city!==null&&(!Number.isInteger(city)||city<0||city>=plan.cities.length)))
   throw Error('未加载该城市的公共设施');
 const builtOn=plan.builtOn.map((d,i)=>d===null&&(city===null||city===i)?state.day:d);
 if(builtOn.every((d,i)=>d===plan.builtOn[i]))return state;
 return {...state,serviceBuild:{...plan,builtOn}};
}
export function expandedServices(state,params,mapped){
 const plan=state.serviceBuild;
 // Copy on write. Before construction both map scenarios have identical
 // results. Switching views cannot modify or consume the original backlog.
 if(!plan||plan.builtOn.every(d=>d===null))return {...mapped,scenario:'expanded'};
 const extensions=plan.cities.flatMap((sites,i)=>plan.builtOn[i]!==null&&plan.builtOn[i]<params.day?sites:[]);
 return stepServices({...params,extensions,scenario:'expanded'},state.expanded);
}
