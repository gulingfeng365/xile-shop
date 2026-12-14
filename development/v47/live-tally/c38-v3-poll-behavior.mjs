
import {stationByIdV3,MAP_VERSION_V3,SCOPE_V3,PHYSICAL_V3} from './official-national-station-v3.mjs';
const ensure=(ok,label)=>{if(!ok)throw Error('c38-poll-behavior:'+label);};
const int=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const within=(x,low,high)=>Math.max(low,Math.min(high,x));
const B=(lanes,serviceMs)=>Object.freeze({lanes,serviceMs});
const K=(name,...stages)=>Object.freeze({name,checkIn:stages[0],mark:stages[1],deposit:stages[2]});
const resource=Object.freeze({
 local:K('local',B(1,22000),B(2,42000),B(1,8000)),
 standard:K('standard',B(2,21000),B(4,44000),B(1,9000)),
 hub:K('hub',B(3,21000),B(6,44000),B(2,9000))
});
// Modeled game station resources, not measured national real-world performance.
export function stationResourceV3(id,ballotType='referendum'){
 const s=stationByIdV3(id,SCOPE_V3,MAP_VERSION_V3);
 ensure(s&&s.ordinal<PHYSICAL_V3,'not a physical v3 station');
 const template=s.ordinal%26===0?resource.hub:s.ordinal%5===0?resource.local:resource.standard;
 ensure(ballotType==='referendum'||ballotType==='chamber','ballot type');
 if(ballotType==='referendum')return template;
 return K(template.name,template.checkIn,B(template.mark.lanes,template.mark.serviceMs+36000),template.deposit);
}
function draw(seed,key,tag){
 let h=2166136261;for(const c of JSON.stringify([seed,key,tag]))h=Math.imul(h^c.charCodeAt(0),16777619);
 h=Math.imul(h^(h>>>16),0x7feb352d);h=Math.imul(h^(h>>>15),0x846ca68b);
 return ((h^(h>>>16))>>>0)/4294967296;
}
// Inputs are private, not client fields. Existing signed electoral model picks the
// option; this adapter separates willingness (the same profile signal) from the
// time the person sees the notice, is available, arrives, and completes the queue.
export function modelFrozenStationV3({row,plan,station,political}){
 ensure(row?.eligible===true&&/^PN[0-9]{9}$/.test(row.cid??'')&&int(row.age,18,150),'frozen eligible resident required');
 ensure(plan?.verified===true&&plan.clock==='wall'&&int(plan.publishedAt,0)&&int(plan.opensAt,plan.publishedAt)&&int(plan.closesAt,plan.opensAt+1)
  &&typeof plan.privateSeed==='string'&&plan.privateSeed.length>=24&&Array.isArray(plan.optionIds),'separate verified wall schedule');
 ensure(plan.optionIds.includes(political?.optionId)&&int(political?.turnoutBp,0,10000),'pinned political model output required');
 const kit=stationResourceV3(station,plan.ballotType);
 const l=tag=>draw(plan.privateSeed,row.cid,tag);
 const noticeLagMs=Math.round(12000+Math.pow(l('notice'),1.8)*42*60000);
 const notifiedAt=plan.publishedAt+noticeLagMs;
 const responseMs=Math.round(18000+Math.pow(l('response'),1.4)*24*60000);
 const earlyFraction=political.turnoutBp/10000*.42;
 const attemptsEarly=l('early')<earlyFraction;
 const occupation=String(row.baseline?.occupation??'');
 const retired=row.age>=65||occupation.includes('退休');
 const school=occupation.includes('在校');
 const hour=new Date(plan.opensAt+28800000).getUTCHours();
 const busyRate=retired?.16:school?.42:hour>=8&&hour<18?.53:.25;
 const busy=l('busy')<busyRate;
 const wait=Math.round((busy?22:2)*60000+Math.pow(l('availability'),1.6)*(busy?7*3600000:2*3600000));
 const freeAt=Math.max(0,attemptsEarly&&!busy?plan.opensAt-Math.round(l('early-offset')*20*60000):plan.opensAt+wait);
 const radiusMinutes=kit.name==='local'?37:kit.name==='hub'?23:29;
 const travelMs=Math.round(35000+Math.pow(l('distance'),1.7)*radiusMinutes*60000);
 const participationAdjustment=retired?110:school?-100:busy?-210:0;
 return {privateKey:row.cid,optionId:political.optionId,willingnessBp:within(political.turnoutBp+participationAdjustment,0,10000),notifiedAt,freeAt,responseMs,travelMs};
}
