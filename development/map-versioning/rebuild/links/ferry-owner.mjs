// Only the two original coast pilot stops, physical route, pier and time.
// A new map that has not retained the actual legal landward approach cannot
// authorize any new waiting or boarding, even if the old local view drew it.
import {coastFerryStops,createCoastFerry,coastDeck} from '../../../../site/city2d-coast-ferry.js';
import {inland,project} from '../../../../site/city2d-nation.js';
import {linkWalk,metresBetween,samePoint} from '../../../../site/city2d-rebuild-link-motion.js';
import {ferryCall,ferryVehicle} from '../../../../site/city2d-rebuild-link-ferry.js';

const serviceId='north-bay-ferry:coast-pilot-v1';
const stops=Object.freeze(coastFerryStops.map((s,i)=>({siteId:'coast-ferry:'+i,...s})));
export const isFerrySite=id=>typeof id==='string'&&stops.some(s=>s.siteId===id);
const port=s=>[s.x,s.landY],deck=s=>[s.x,s.y+12],foot=s=>[s.x,s.endY],berth=s=>[s.x,s.berthY];
const open=options=>options.coastPilot===true;
const held=options=>isFerrySite(options.record?.trip?.siteId);
// Immutable geometry proof only; never cache identity, pilot permission,
// a quote, a journey, receipt or actual clock sample across requests.
const surveyedCoasts=new WeakMap();

export function ferryCatalog({original,view,pin,ground,...options},groundAt){
 let memo;
 async function survey(){
  if(!open(options)&&!held(options))return null;
  if(memo)return memo;
  const revision=original?.busGroundRevision?.(),prior=surveyedCoasts.get(view);
  if(revision!=null&&prior&&prior.original===original&&prior.revision===revision&&prior.pin===pin.manifestDigest&&groundAt.stable())return prior.value;
  memo=(async()=>{
   const ferry=createCoastFerry(original);
   if(!ferry?.result.ok||ferry.result.id!==serviceId||!groundAt.stable())return null;
   const ports=[];
   for(const s of stops){
    const terminal=port(s),a=deck(s),p=foot(s),b=berth(s),network=await groundAt(terminal);
    const district=view.districtAt(...terminal),city=view.hierarchy(district)?.city;
    const originalPort=ferry.result.portData.find(q=>q.name===s.name);
    if(!network||typeof city!=='string'||!city||!originalPort||!samePoint(originalPort.terminal,terminal)||
       !samePoint(originalPort.foot,p)||!network.clear(terminal))return null;
    // The original gangway's landward stretch must really be a safe,
    // swept foot route; the original deck-only stretch must stay on that
    // exact deck. Do not authorize arbitrary sea or road walking.
    const approach=ferry.portApproach?.(s.name);
    if(!Array.isArray(approach)||approach.length<2||approach.length>64||!approach.every(q=>Array.isArray(q)&&q.length===2&&q.every(Number.isFinite))||!samePoint(approach.at(-1),terminal)||
       linkWalk(approach).distanceM>64||!approach.every((q,k)=>inland(...project(...q))&&network.clear(q)&&(!k||network.clear(approach[k-1],q)))||
       !network.anchors(approach[0]).length||!network.anchors(terminal).length||!network.walk(approach[0],terminal))return null;
    const points=ferry.portAccess?.(s.name)??[terminal,a,p];
    if(!Array.isArray(points)||points.length<2||points.length>64||!points.every(q=>Array.isArray(q)&&q.length===2&&q.every(Number.isFinite))||!samePoint(points[0],terminal)||!samePoint(points.at(-1),p)||
       linkWalk(points).distanceM>64)return null;
    for(let i=1;i<points.length;i++){
     const u=points[i-1],v=points[i],count=Math.ceil(Math.hypot(u[0]-v[0],u[1]-v[1])/2);
     let last=null;
     for(let k=0;k<=count;k++){
      const q=[u[0]+(v[0]-u[0])*k/count,u[1]+(v[1]-u[1])*k/count];
      if(!ferry.walkable(...q))return null;
      if(inland(...project(...q))){
       if(!network.clear(q)||last&&inland(...project(...last))&&!network.clear(last,q))return null;
      }else if(!coastDeck(...q)||!coastDeck(q[0]-8,q[1])||!coastDeck(q[0]+8,q[1]))return null;
      last=q;
     }
    }
    ports.push({siteId:s.siteId,name:s.name,city,district,street:terminal,platform:p,door:b,axisPoint:b,
      access:linkWalk(points),approach});
   }
   if(!groundAt.stable())return null;
   const value={ferry,ports};
   if(revision!=null)surveyedCoasts.set(view,{original,revision,pin:pin.manifestDigest,value});
   return value;
  })();
  return memo;
 }
 function record(s,ports,route){const opposite=ports.find(p=>p.siteId!==s.siteId);return {kind:'ferry',source:'coast-pilot',siteId:s.siteId,
  name:s.name,city:s.city,point:s.street,service:serviceId,routeName:'晓港海岸渡轮',originalTrial:true,
  options:[{mode:'ferry',siteId:s.siteId,service:serviceId,from:s.name,to:opposite.name,km:metresBetween(s.door,opposite.door)/1000,travelMs:Math.ceil(route.duration[ports.indexOf(s)])}]};}
 const canStart=async p=>ground.scene==='street'&&view.districtAt(...p)===ground.district&&
  metresBetween(ground.point,p)<=1.5&&(await groundAt(p))?.clear(ground.point,p)===true;
 return {
  async nearby(point,range){if(!open(options)||!stops.some(s=>metresBetween(port(s),point)<=range))return [];const q=await survey();return q?q.ports.filter(s=>metresBetween(s.street,point)<=range).map(s=>record(s,q.ports,q.ferry.result)):[]},
  async station(id){if(!open(options))return null;const q=await survey(),s=q?.ports.find(p=>p.siteId===id);return s?{...record(s,q.ports,q.ferry.result),canStart:await canStart(s.street)}:null},
  async resolve(req){if(!open(options)&&!held(options)||req.service!==serviceId)return null;
   const q=await survey(),origin=q?.ports.find(s=>s.siteId===req.siteId),destination=q?.ports.find(s=>s.name===req.to);
   if(!origin||!destination||origin===destination)return null;
   const route=q.ferry.result,direction=q.ports.indexOf(origin),km=metresBetween(origin.door,destination.door)/1000;
   const ferryTag=await digest(['coast-pilot-route-v1',origin.approach,origin.access.nodes,destination.approach,destination.access.nodes,route]);
   return {mode:'ferry',source:'coast-pilot',label:'渡轮',service:serviceId,name:'晓港海岸渡轮',siteId:origin.siteId,ferryTag,
    from:origin.name,to:destination.name,direction,km,travelMs:Math.ceil(route.duration[direction]),origin,destination,route};
  }
 };
}
export const ferryFare=allowed=>({amount:0,currency:'联邦币',free:true,payable:allowed===true,
 notice:allowed===true?'原晓港海岸渡轮免费试点，不扣款。':'试点资格暂未核实；已乘行程仍可合法下船。'});
const digest=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
export async function ferryReceipt({owner,pin,trip,leg,run,boardedMs}){
 if(leg?.mode!=='ferry'||!owner||trip?.anchorSeq==null||trip.ferryTag!==leg.ferryTag||!ferryVehicle(leg,run,boardedMs)?.canBoard||
  ferryCall(leg,boardedMs,run.runId)?.runId!==run.runId)return null;
 return {id:'ferry/'+await digest(['coast-pilot-ride-v1',owner,pin.manifestDigest,trip.anchorSeq,trip.start,leg.ferryTag,leg.service,run.runId,leg.from,leg.to,boardedMs]),
  amount:0,mode:'ferry',service:leg.service,from:leg.from,to:leg.to,runId:run.runId};
}
