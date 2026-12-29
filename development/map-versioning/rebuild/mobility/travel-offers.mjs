// The legacy passenger services have no charge on these railway and tram
// journeys. A zero-cost boarding proof belongs only to the journey snapshot.
// It is neither a transfer credit nor a claim against a player's account.
import {quoteRide} from '../../../../site/city2d-rebuild-fares.js';
import {railSites,railOptions} from '../../../../site/city2d-rebuild-link-rail.js';
import {tramSites,tramOptions} from '../../../../site/city2d-rebuild-link-tram.js';

const rail=railSites.flatMap(s=>railOptions(s.siteId));
const trams=new Map(tramSites.map(s=>[s.city+'/'+s.index,s]));
const text=s=>typeof s==='string'&&s.length<=200&&s.trim()===s&&s.length>0&&!/[\x00-\x1F]/.test(s);
const supported=(r,q)=>q&&['mode','service','from','to','km'].every(k=>q[k]===r[k]);
function includesPassenger(r){
 if(r.mode==='tram'){
  const m=/^tram-(0|[1-9]\d*)\/([AB])\/-?(?:0|[1-9]\d*)\/(0|[1-9]\d*)$/.exec(r.runId);
  const s=m&&trams.get(m[1]+'/'+m[3]);
  return !!s&&tramOptions(s.siteId).some(q=>supported(r,q)&&q.direction===(m[2]==='A'?1:-1));
 }
 if(r.mode==='rail'||r.mode==='hsr'){
  const m=/^([KG]\d+)\/[AB]\/\d+$/.exec(r.runId);
  return !!m&&m[1]===r.service&&rail.some(q=>supported(r,q));
 }
 return false;
}
export function travelOffers(){
 let used=false;
 const quote=request=>{
  if(!request||!['mode','service','from','to','runId'].every(k=>text(request[k]))||
     request.from===request.to||!/^[a-zA-Z0-9._:/-]{1,160}$/.test(request.runId))return null;
  let q;
  try{q=quoteRide(request)}catch{return null}
  const {base,currency,amount}=q;
  if(includesPassenger(request)){
   return {amount:0,currency,payable:true,free:true,
    notice:request.service==='K102'?'K102 试运行免票。':'沿用原线路免付乘车。'};
  }
  return {base,amount,currency,payable:false,free:false,notice:'仅供估算，当前未开售，不扣款。'};
 };
 return Object.freeze({quote,authorize(request){
  const q=quote(request);
  if(used||!q?.payable||!q.free||q.amount!==0)return {ok:false};
  used=true;
  const {mode,service,from,to,runId}=request;
  return {ok:true,...q,receipt:{id:'journey/'+crypto.randomUUID(),amount:0,mode,service,from,to,runId}};
 }});
}
