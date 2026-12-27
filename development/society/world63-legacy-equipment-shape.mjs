// Candidate-only shape adapter for existing, persisted game role equipment.
// No ID creation, inventory grant, damage, healing, or live write occurs here.
// The owner migration service must independently authorize its input and commit.
const own=(v,k)=>Object.hasOwn(v,k);
const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&
 (Object.getPrototypeOf(v)===Object.prototype||Object.getPrototypeOf(v)===null);
const stored=(v,k)=>own(v,k);
const keys=(v,fields,prefix,errors)=>{
 for(const field of fields)if(stored(v,field)&&!record(v[field]))errors.push(prefix+field);
};
const absentOrNull=(v,k)=>!stored(v,k)||v[k]===null;

export function stageWorld63LegacyEquipmentShape(actor){
 const errors=[];
 if(!record(actor))return {ok:false,actor,added:[],errors:['actor'],deferred:[]};
 // A blank new player has an empty bag. Only the missing key receives the
 // same structural default; no existing entries or explicit malformed value
 // may be changed. Other actor fields are outside this adapter's ownership.
 if(stored(actor,'bag')&&!record(actor.bag))errors.push('bag');
 const a=actor.armory,gear=a?.gear,v=actor.vitals;
 if(!absentOrNull(actor,'armory')){
  if(!record(a))errors.push('armory');
  else{
   keys(a,['items','ammoByType'],'armory.',errors);
   if(!absentOrNull(a,'gear')){
    if(!record(gear))errors.push('armory.gear');
    else keys(gear,['owned','worn'],'armory.gear.',errors);
   }
  }
 }
 // Preserve saved protection and legacy shadowing. A valid old single
 // protection field is still read by other existing domain paths. Do not
 // infer a catalog item, alias or ownership quantity from a UI projection.
 if(!absentOrNull(actor,'vitals')){
  if(!record(v))errors.push('vitals');
  else{
   for(const key of ['armor','protection','riotShield'])
    if(!absentOrNull(v,key)&&!record(v[key]))errors.push('vitals.'+key);
   if(stored(v,'armorReserve')&&!record(v.armorReserve))errors.push('vitals.armorReserve');
  }
 }
 const deferred=[];
 if(absentOrNull(actor,'armory'))deferred.push('armory-lazy');
 else if(record(a)&&absentOrNull(a,'gear'))deferred.push('gear-lazy');
 if(record(v)&&stored(v,'protection')&&v.protection!=null)deferred.push('legacy-protection-retained');
 if(stored(actor,'wornArmor'))deferred.push('stored-view-not-authority');
 if(errors.length)return {ok:false,actor,added:[],errors,deferred};
 const added=[];
 let next=actor;
 function ensureActor(){if(next===actor)next={...actor};return next;}
 if(!stored(actor,'bag')){ensureActor().bag={};added.push('bag');}
 if(record(a)){
  let armor=a;
  function ensureArmory(){if(armor===a){armor={...a};ensureActor().armory=armor;}return armor;}
  for(const name of ['items','ammoByType'])if(!stored(a,name)){
    ensureArmory()[name]={};added.push('armory.'+name);
  }
  if(record(gear)){
   let newGear=gear;
   for(const name of ['owned','worn'])if(!stored(gear,name)){
    if(newGear===gear){newGear={...gear};ensureArmory().gear=newGear;}
    newGear[name]={};added.push('armory.gear.'+name);
   }
  }
 }
 return {ok:true,actor:next,added,errors:[],deferred};
}
