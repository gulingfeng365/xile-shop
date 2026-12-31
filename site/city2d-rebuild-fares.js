// Shared arithmetic, in whole game coins. A calculation by itself is never
// a ticket, seat, balance, bank transfer or proof of a completed ride.
export const transferMs=60*60*1000;
export const monthlyLimit=36;
const city=new Set(['metro','bus','tram']);
export const fareKinds=Object.freeze({metro:'地铁',tram:'有轨电车',bus:'公交',rail:'普通铁路',hsr:'高铁二等座',air:'民航经济舱',helicopter:'民用直升机'});
const valid=value=>Number.isSafeInteger(value)&&value>=0;
const requireValue=(ok,name)=>{if(!ok)throw RangeError(name)};
const monthKey=/^[0-9]{4}-(0[1-9]|1[0-2])$/;
// Round the total run distance, including every in-station metro leg, just
// once. A sub-metre positive trip still counts as one metre. No walk or wait.
export function routeMetres(km){
 requireValue(Number.isFinite(km)&&km>0&&km<=10000,'distance');
 return Math.max(1,Math.round(km*1000));
}
export function baseFare(mode,metres){
 requireValue(valid(metres)&&metres>0&&metres<=10000000,'distance');
 switch(mode){
  case 'metro':return Math.min(5,Math.ceil(metres/10000));
  case 'tram':case 'bus':return 1;
  case 'rail':return Math.max(3,Math.ceil(metres/20000));
  case 'hsr':return Math.max(5,Math.ceil(metres/10000));
  case 'air':return 40+Math.ceil(3*metres/20000);
  case 'helicopter':return 45;
  default:throw RangeError('mode');
 }
}
// One eligibility window for a paid urban journey. An interchange with
// another mode uses it once, even when the second ride has a supplement.
// The displayed local calendar comes from the official world clock. The
// transfer window uses running transport time, which stops when paused.
export function quoteRide({mode,km,month,nowMs,card=null}){
 const metres=routeMetres(km),base=baseFare(mode,metres);
 const result={mode,metres,base,transfer:0,cap:0,amount:base,currency:'联邦币'};
 if(!city.has(mode)||card===null)return {...result,next:card};
 requireValue(valid(nowMs)&&monthKey.test(month)&&typeof month==='string','current-clock');
 requireValue(typeof card==='object'&&monthKey.test(card.month)&&typeof card.month==='string'&&month>=card.month
  &&valid(card.spent)&&card.spent<=monthlyLimit&&valid(card.lastMs)&&nowMs>=card.lastMs,'card');
 const prior=card.connection;
 requireValue(prior===null||prior&&valid(prior.at)&&prior.at<=card.lastMs&&city.has(prior.mode),'connection');
 const spent=month===card.month?card.spent:0;
 const transfer=prior&&prior.mode!==mode&&nowMs-prior.at<=transferMs?1:0;
 const amount=Math.min(monthlyLimit-spent,base-transfer);
 return {...result,transfer,cap:base-transfer-amount,amount,
  next:{month,spent:spent+amount,lastMs:nowMs,connection:!transfer&&amount>0?{mode,at:nowMs}:null}};
}
export function metroFareDistance(legs){
 requireValue(Array.isArray(legs)&&legs.length>0,'legs');
 let total=0;
 for(const m of legs){requireValue(Number.isFinite(m)&&m>0,'rail distance');total+=m}
 return routeMetres(total/1000);
}
export function fareDescription(q){
 const parts=[fareKinds[q.mode]+' '+q.base+' 币'];
 if(q.transfer)parts.push('换乘减 '+q.transfer);
 if(q.cap)parts.push('月封顶减 '+q.cap);
 if(q.transfer||q.cap)parts.push('合计 '+q.amount+' 币');
 return parts.join(' · ');
}
