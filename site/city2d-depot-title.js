import {parseFleetPlate} from "./city2d-fleet.js";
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
 return {city:title.city,model:title.model,plate:publishedVehiclePlate(title.plate),key:JSON.stringify([title.city,title.model,title.purchased,title.plate,rental?expires:null])};
}

// Never invent a plate, normalize it to a different string, or paint the
// older nationwide 'undefined·...' placeholders as official registrations.
export function publishedVehiclePlate(value){
 return typeof value==='string'&&/^[\p{Script=Han}A-Z0-9-]{1,12}·[0-9]{5,10}$/u.test(value)?value:null;
}
export function ownerVehiclePlate(record,scope,current,key){
 if(!record||!current||typeof scope!=='string'||!scope||record.scope!==scope||
    record.key!==key||current.key!==key||record.model!==current.model)return null;
 return publishedVehiclePlate(current.plate)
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

// Never present an active title as available at the wrong city's counter.
export function activeCounterTitle(counter,snapshot,mayDrive){
 const title=activeDepotTitle(snapshot,mayDrive);
 return counter&&title?.city===counter.city?title:null
}

// A pre-navigation hint for the compare-and-verify path, not an unlock,
// asset transfer or proof that a parking bay is available. Never return
// the plate, car key, scope, location or source snapshot in this view.
export function registeredVehicleReadiness(snapshot,mayDrive,{snapshotScope,currentScope,model}={}){
 if(typeof currentScope!=='string'||!/^[a-f0-9]{64}$/.test(currentScope)||currentScope!==snapshotScope)
  return {state:'pending',text:'正在核对当前角色车辆'};
 const title=activeDepotTitle(snapshot,mayDrive,model);
 if(!title)return {state:'unavailable',text:'暂无可提取的登记车辆'};
 if(parseFleetPlate(title.plate)?.city!==title.city)return {state:'pending',text:'车辆登记待核验'};
 return {state:'ready',text:'可导航到登记提车点'}
}
