// Candidate-only shape adapter for existing, persisted game role equipment.
// No ID creation, inventory grant, damage, healing, or live write occurs here.
// The owner migration service must independently authorize its input and commit.
// Only plain records decoded from storage, never live objects or proxies.
// Do not invoke accessors or drop hidden fields when copying a changed
// container. Opaque nested items are shared and must be treated as read-only.
const stored=(v,k)=>Object.hasOwn(v,k);
const dataOnly=v=>Reflect.ownKeys(v).every(k=>{
 const d=Object.getOwnPropertyDescriptor(v,k);
 return typeof k==='string'&&d?.enumerable&&stored(d,'value');
});
const member=(v,k)=>stored(v,k)?v[k]:undefined;
const copy=v=>({__proto__:Object.getPrototypeOf(v),...v});
const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&
 (Object.getPrototypeOf(v)===Object.prototype||Object.getPrototypeOf(v)===null)&&dataOnly(v);
const keys=(v,fields,prefix,errors)=>{
 for(const field of fields)if(stored(v,field)&&!record(v[field]))errors.push(prefix+field);
};
const absentOrNull=(v,k)=>!stored(v,k)||v[k]===null;

// ok covers empty-map staging only (bag, items, ammoByType, owned, worn).
// It proves neither inventory rights nor that records, parts or ammo meet
// any downstream operation's preconditions. No grant or save is authorized.
export function stageWorld63LegacyEquipmentShape(actor){
 const errors=[];
 if(!record(actor))return {ok:false,actor,added:[],errors:['actor'],deferred:[]};
 // A blank new player has an empty bag. Only the missing key receives the
 // same structural default; no existing entries or explicit malformed value
 // may be changed. Other actor fields are outside this adapter's ownership.
 if(stored(actor,'bag')&&!record(actor.bag))errors.push('bag');
 const a=member(actor,'armory'),v=member(actor,'vitals');
 const validArmory=record(a),validVitals=record(v);
 let gear,validGear=false;
 if(!absentOrNull(actor,'armory')){
  if(!validArmory)errors.push('armory');
  else{
   keys(a,['items','ammoByType'],'armory.',errors);
   gear=member(a,'gear');
   if(!absentOrNull(a,'gear')){
    validGear=record(gear);
    if(!validGear)errors.push('armory.gear');
    else{
     keys(gear,['owned','worn'],'armory.gear.',errors);
     // Existing vehicle code lazily initializes null. Preserve it and
     // never infer a vehicle or ownership from the other record.
     if(!absentOrNull(gear,'vehicles')&&!record(gear.vehicles))errors.push('armory.gear.vehicles');
    }
   }
  }
 }
 // Preserve saved protection and legacy shadowing. A valid old single
 // protection field is still read by other existing domain paths. Do not
 // infer a catalog item, alias or ownership quantity from a UI projection.
 if(!absentOrNull(actor,'vitals')){
  if(!validVitals)errors.push('vitals');
  else{
   for(const key of ['armor','protection','riotShield'])
    if(!absentOrNull(v,key)&&!record(v[key]))errors.push('vitals.'+key);
   if(stored(v,'armorReserve')&&!record(v.armorReserve))errors.push('vitals.armorReserve');
  }
 }
 const deferred=[];
 if(absentOrNull(actor,'armory'))deferred.push('armory-lazy');
 else if(validArmory&&absentOrNull(a,'gear'))deferred.push('gear-lazy');
 if(validVitals&&stored(v,'protection')&&v.protection!=null)deferred.push('legacy-protection-retained');
 if(stored(actor,'wornArmor'))deferred.push('stored-view-not-authority');
 if(errors.length)return {ok:false,actor,added:[],errors,deferred};
 const added=[];
 let next=actor;
 function ensureActor(){if(next===actor)next=copy(actor);return next;}
 if(!stored(actor,'bag')){ensureActor().bag={};added.push('bag');}
 if(validArmory){
  let armor=a;
  function ensureArmory(){if(armor===a){armor=copy(a);ensureActor().armory=armor;}return armor;}
  for(const name of ['items','ammoByType'])if(!stored(a,name)){
    ensureArmory()[name]={};added.push('armory.'+name);
  }
  if(validGear){
   let newGear=gear;
   for(const name of ['owned','worn'])if(!stored(gear,name)){
    if(newGear===gear){newGear=copy(gear);ensureArmory().gear=newGear;}
    newGear[name]={};added.push('armory.gear.'+name);
   }
  }
 }
 return {ok:true,actor:next,added,errors:[],deferred};
}
