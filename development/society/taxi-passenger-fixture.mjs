// Local-only development fixture. No HTTP endpoints, account/store data, or fares.
// Coordinates, permission to stop, and the same-vehicle renderer are injected
// by the scenario, never accepted from a passenger request.
const point=(p)=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)?{x:p.x,y:p.y}:null;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const same=(a,b)=>!!point(a)&&!!point(b)&&dist(a,b)<.01;
const id=(v)=>typeof v==='string'&&v.trim().length>0;
const duplicate=(p)=>({...p});
const walkLimit=750,reach=8;

function route(raw,paved) {
 const points=Array.isArray(raw)?raw.map(point):[];
 if(points.length<2||points.some(p=>!p))return null;
 let distance=0;
 const spans=[];
 for(let i=1;i<points.length;i++){
  const from=points[i-1],to=points[i],length=dist(from,to);
  if(!length||!paved(from,to))return null;
  spans.push({from,to,length});distance+=length;
 }
 return {spans,distance,start:points[0],end:points.at(-1)};
}
function at(travel,u){
 let remaining=u;
 for(const {from,to,length} of travel.spans){
  if(remaining<=length){
   if(remaining===length)return duplicate(to);
   const k=remaining/length;
   return {x:from.x+(to.x-from.x)*k,y:from.y+(to.y-from.y)*k};
  }
  remaining-=length;
 }
 return duplicate(travel.end);
}
export function createTaxiPassengerFixture({
 vehicle,places,approach,routes,clock,walk,legalPickup,paved,speed=180,
}) {
 if(!vehicle?.instanceId||!id(vehicle.instanceId)||!id(vehicle.modelId)||!Number.isFinite(speed)||speed<=0)
  throw Error('requires one existing fixture vehicle instance');
 const instance=Object.freeze({id:vehicle.instanceId,model:vehicle.modelId});
 const pickup=places.get(approach.pickup);
 const ingress=route(approach.path,paved);
 const foot=point(pickup?.foot),stop=point(pickup?.vehicleStop);
 if(pickup?.kind!=='pickup'||!foot||!stop||!ingress||!same(ingress.start,vehicle.position)||
    !same(ingress.end,stop)||!legalPickup(pickup,instance))throw Error('pickup geometry rejected');
 let sequence=0,booking=null,revision=0;
 function preview(from,placeId) {
  const end=places.get(placeId);
  if(end?.kind!=='destination')return null;
  const destination=point(end.foot),drop=point(end.vehicleStop),depart=route(routes.get(placeId),paved);
  if(!destination||!drop||!depart||!same(depart.start,stop)||!same(depart.end,drop)||
     !legalPickup(end,instance)||!point(from))return null;
  const access=walk(from,foot);
  if(!Number.isFinite(access)||access<0||access>walkLimit)return null;
  return {placeId,destination,drop,depart,access};
 }
 function now(){const t=clock();return Number.isSafeInteger(t)&&t>=0?t:null;}
 function snapshot(){
  if(!booking)return null;
  const {state,placeId,access,frame,orderId}=booking;
  return {state,placeId,access,orderId,vehicleId:instance.id,modelId:instance.model,pickup:duplicate(foot),frame:{...frame}};
 }
 function frame(position,atMs,doors){return {instanceId:instance.id,orderId:booking.orderId,
  revision:++revision,atMs,...position,doors};}
 function request(from,placeId){
  const t=now(),plan=preview(from,placeId);
  if(t===null||!plan||booking)return null;
  booking={...plan,orderId:'offline-taxi-'+(++sequence),state:'waiting',cursor:0,time:t};
  booking.frame=frame(ingress.start,t,false);return snapshot();
 }
 function advance() {
  const q=booking,t=now();
  if(!q||t===null||t<=q.time)return snapshot();
  // Separate progress from the passenger action; merely boarding produces no move.
  const delta=Math.min(t-q.time,1000)/1000*speed;
  q.time=t;
  if(q.state==='waiting'){
   q.cursor=Math.min(ingress.distance,q.cursor+delta);
   const arriving=q.cursor===ingress.distance;
   q.state=arriving?'ready':'waiting';
   q.frame=frame(at(ingress,q.cursor),t,arriving);
  }else if(q.state==='ready'){
   q.frame=frame(stop,t,true);
  }else if(q.state==='boarded'||q.state==='riding'){
   q.cursor=Math.min(q.depart.distance,q.cursor+delta);
   const arrived=q.cursor===q.depart.distance;
   q.state=arrived?'at-destination':'riding';
   q.frame=frame(at(q.depart,q.cursor),t,arrived);
  }else if(q.state==='at-destination'){
   q.frame=frame(q.drop,t,true);
  }
  return snapshot();
 }
 function matches(rendered,q,t){
  const f=q.frame;
  return rendered?.instanceId===instance.id&&rendered.orderId===q.orderId&&
   rendered.revision===f.revision&&rendered.atMs===f.atMs&&t>=f.atMs&&t-f.atMs<=1000&&
   rendered.doors===f.doors&&same(rendered,f);
 }
 function board(feet,rendered){
  const q=booking,t=now();
  if(!q||q.state!=='ready'||t===null||!point(feet)||dist(feet,foot)>reach||
     !q.frame.doors||!same(q.frame,stop)||!matches(rendered,q,t))return false;
  q.state='boarded';q.time=t;q.cursor=0;q.frame=frame(stop,t,false);
  return true;
 }
 function follow(rendered){
  const q=booking,t=now();
  return q&&t!==null&&['boarded','riding','at-destination'].includes(q.state)&&matches(rendered,q,t)
   ?point(q.frame):null;
 }
 function alight(rendered){
  const q=booking,t=now();
  if(!q||q.state!=='at-destination'||t===null||!q.frame.doors||!matches(rendered,q,t)||
     !same(q.frame,q.drop))return null;
  q.state='finished';return duplicate(q.destination);
 }
 return Object.freeze({preview:(from,placeId)=>{const p=preview(from,placeId);return p?{placeId,access:p.access,pickup:duplicate(foot)}:null;},
  request,advance,board,follow,alight,snapshot});
}
