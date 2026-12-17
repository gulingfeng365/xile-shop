// Presentation scope: a single authenticated server projection in this map
// instance. This composite binds a local marker to its projected vehicle;
// it does not identify a global car, grant ownership or reserve a bay.
export function activeDepotTitle(snapshot, mayDrive, requested) {
 const title=snapshot?.me?.caravan, now=snapshot?.now;
 if (!title||snapshot.me.ride||!Number.isSafeInteger(now)||now<0||
     !Number.isSafeInteger(title.model)||title.model<0||
     !Number.isSafeInteger(title.city)||title.city<0||title.city>=63||
     !Number.isSafeInteger(title.purchased)||title.purchased<0||title.purchased>now||
     typeof title.plate!=='string'||!title.plate||typeof mayDrive!=='function'||!mayDrive(title.model)||
     requested!==undefined&&title.model!==requested)return null;
 const rental=title.rentedUntil!==undefined;
 const expires=rental?title.rentedUntil:title.insuredUntil;
 if(!Number.isSafeInteger(expires)||expires<=now)return null;
 return {city:title.city,model:title.model,key:JSON.stringify([title.city,title.model,title.purchased,title.plate,rental?expires:null])};
}

// Only presentation for the current open page. Never creates a title or
// activates a car; keeps surveyed or actually parked coordinates by title.
export function registeredParkedLocations({limit=32}={}){
 let scope=null;const parked=new Map();
 function current(key){
  if(typeof key!=='string'||!/^[a-f0-9]{64}$/.test(key))return false;
  if(key!==scope){scope=key;parked.clear()}
  return true
 }
 return {
  get:(scope,key)=>current(scope)?parked.get(key)??null:null,
  put(scope,key,position){
   if(!current(scope)||typeof key!=='string'||![position?.x,position?.y,position?.heading].every(Number.isFinite))return;
   if(!parked.has(key)&&parked.size>=limit)return; // no eviction to a fallback depot pose
   parked.set(key,{x:position.x,y:position.y,heading:position.heading})
  },
  drop:(scope,key)=>{if(current(scope))parked.delete(key)}
 };
}

// A persisted read can place the actual vehicle in the scene, but does not
// allow a driver to enter it. Invalid/missing verified geometry must never
// create an alternative copy at the default depot.
export function recordedParkingEntity(snapshot,title,scope,clear){
 const read=snapshot?.recordedParking;
 if(read===undefined)return undefined; // normal official map, no fixture
 if(read?.mode!=='read-only-fixture-v1'||read.scope!==scope||
    read.titleKey!==title?.key||typeof clear!=='function')return null;
 const q=read.pose;
 if(!Number.isSafeInteger(q?.x)||q.x<0||!Number.isSafeInteger(q.y)||q.y<0||
    !Number.isFinite(q.heading)||Math.abs(q.heading)>2*Math.PI||!clear(q.x,q.y,q.heading))return null;
 return {...title,scope,recordedReadOnly:true,spot:{x:q.x,y:q.y,heading:q.heading}}
}
