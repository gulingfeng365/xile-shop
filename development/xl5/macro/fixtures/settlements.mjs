// Explicitly synthetic, arithmetic fixtures only. Geography comes straight
// from the integration tree. These are not a population simulation.
import territories from '../../../../design/world/regions.json' with {type:'json'};
import {geography} from '../src/observations.mjs';
import {inputSource} from '../src/revisions.mjs';
export const registry=geography(territories);
export const head={worldId:'xl5_macro_synthetic',epoch:'fixture-01',worldMs:90000,through:'2026-12',isolated:true};
export const districts=[...registry.keys()];
export const authorityRef=e=>({source:e.source,eventId:e.eventId,revision:e.revision});
export function month(n=1,{count=296,cohort='activity',visibility='owner'}={}){
  const period='2026-'+String(n).padStart(2,'0');
  const basis={id:'fixed-A',since:'2026-01',lines:[
    {product:'milk',unit:'pack',price:100,weight:60},{product:'rice',unit:'bag',price:200,weight:40}
  ]};
  const row=district=>({
    district,population:{opening:100,births:2,deaths:2,arrivals:0,departures:0,closing:100},
    labour:{employed:60,seekers:4,labourForce:64,paidWorkers:62,payroll:300000},
    firms:{opening:8,entries:1,closures:1,insolvent:0,closing:8},
    production:{output:900000,intermediate:350000,productTax:15000,productSubsidy:5000},
    goods:basis.lines.map(({product,unit},j)=>({product,unit,opening:10,output:50,sales:50,loss:0,closing:10,
      movements:[],gross:50*[110,190][j],refunds:[]}))
  });
  return {schemaVersion:1,worldId:head.worldId,epoch:head.epoch,source:inputSource,
    eventId:cohort+'-fixture-'+period,revision:1,worldMs:1000*n,
    scope:{period,cohort,synthetic:true},kind:'statistics.settled-month',visibility,
    payload:{settled:true,unit:'cent-v2',basis,rows:districts.slice(0,count).map(row)}};
}
