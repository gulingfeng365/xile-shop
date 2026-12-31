// Bounded visual adapter for passengerScene(). No interaction, fare, seat,
// collision or location rights. The caller supplies the current viewport and
// footway checks. Never substitute a place name for a verified platform.
const point=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);
const uid=v=>typeof v+':'+String(v);
const radius=32;
const colors=['#2f6f62','#a7543e','#406699','#81557e','#516451'];
export function crossPassengerPlatform(cross,group){
 if(group?.mode!=='公交') return null;
 const line=cross.lookup(group.stop);
 if(!line||line.id!==group.route)return null;
 const a=line.stops.findIndex(p=>p.name===group.stop);
 const b=line.stops.findIndex(p=>p.name===group.to);
 const stop=line.stops[a];
 if(a<0||b<=a||stop.d!==line.stops[b].d||group.service!==line.id+'/'+stop.d)return null;
 return {...cross.point(stop),dir:stop.d};
}

// Existing actors (including family drivers) win. Only anonymous, aggregated
// demand may be sampled as silhouettes. Missing CID samples in a truncated
// individual feed are never filled in with anonymous stand-ins.
export function projectPassengerQueues(scene,{nowMs,platform,visible,clearFootway,
 crowd=[],busyCids=[],limit=36}={}){
 const people=[],queues=[],seen=new Set(busyCids.map(uid));
 if(!scene||!Number.isSafeInteger(nowMs)||scene.nowMs!==nowMs||
    !Number.isInteger(limit)||limit<0||limit>128||
    ![platform,visible,clearFootway].every(f=>typeof f==='function'))return {people,queues};
 const cells=new Map();
 function mark(p){
  if(!point(p))return;
  const key=Math.floor(p.x/radius)+','+Math.floor(p.y/radius);
  if(!cells.has(key))cells.set(key,[]);
  cells.get(key).push(p);
 }
 function blocked(x,y){
  const a=Math.floor(x/radius),b=Math.floor(y/radius);
  for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++)
   if(cells.get(i+','+j)?.some(p=>(x-p.x)**2+(y-p.y)**2<radius**2))return true;
  return false;
 }
 for(const p of crowd){
  for(const id of [p.registeredCid,p.cid,p.id])if(id!=null)seen.add(uid(id));
  mark(p);
 }
 for(const g of scene.waiting){
  const at=platform(g);
  if(!point(at)||![1,-1].includes(at.dir)||!visible(at.x,at.y)||
     !Number.isSafeInteger(g.count)||g.count<1||!Number.isSafeInteger(g.sinceMs)||g.sinceMs>nowMs)continue;
  const queue={service:g.service,stop:g.stop,to:g.to,count:g.count,shown:0,waitMs:nowMs-g.sinceMs};
  queues.push(queue);
  const sample=scene.anonymousModel===true?Math.min(g.count,limit):Math.min(g.ids.length,g.count,limit);
  let slot=0;
  for(let i=0;i<sample&&people.length<limit;i++){
   const cid=scene.anonymousModel===true?null:g.ids[i];
   if(cid!=null&&seen.has(uid(cid)))continue;
   let place;
   // Keep the boarding lane open and never fan out across the street.
   while(slot<8){
    const j=slot++,x=at.x+at.dir*(j%2===0?1:-1)*(1+(j>>1))*radius,y=at.y;
    if(visible(x,y)&&clearFootway(x,y)&&!blocked(x,y)){place={x,y};break}
   }
   if(!place)break;
   if(cid!=null)seen.add(uid(cid));
   mark(place);
   const id='flow-wait:'+JSON.stringify([g.service,g.stop,g.to,i]);
   people.push({...place,id,name:g.mode+'乘客',job:'乘客',travel:'候车',stop:g.stop,
    color:colors[i%colors.length],hat:false,dir:Math.sign(at.x-place.x),step:0,
    intent:'model_wait_transit',interactable:false,solid:false,formalPresence:false});
   queue.shown++;
  }
 }
 return {people,queues};
}

// Use the real vehicle already drawn for this run. No extra vehicle or
// invented passenger sprites. Filter legacy rider cues only for matched runs.
export function passengerVehicleLoads(scene,{nowMs,vehicles,legacy=[]}){
 if(scene?.nowMs!==nowMs)return {loads:[],legacy};
 const active=new Map(vehicles.map(v=>[v.vehicleId,v]));
 const loads=[],matched=new Set();
 for(const v of scene.vehicles){
  const unit=active.get(v.vehicleId);
  if(!unit||matched.has(v.vehicleId)||!point(unit)||unit.layover||
     v.nextStop!==unit.nextStop||unit.atStop!=null&&v.stop!==unit.atStop||
     !Number.isInteger(v.load)||!Number.isInteger(v.reserved)||v.load<0||v.reserved<0||
     !Number.isInteger(v.capacity)||v.capacity<1||v.load+v.reserved>v.capacity)continue;
  if(unit.service!==v.service&&!(unit.bus===true&&typeof unit.route==='string'&&
    unit.route.startsWith(v.service+'/')&&v.mode==='公交'))continue;
  matched.add(v.vehicleId);
  const free=v.capacity-v.load-v.reserved;
  loads.push({vehicleId:v.vehicleId,load:v.load,reserved:v.reserved,capacity:v.capacity,free,full:free===0});
 }
 return {loads,legacy:legacy.filter(p=>!(p.npcMobility==='transit'&&matched.has(p.vehicle)))};
}
