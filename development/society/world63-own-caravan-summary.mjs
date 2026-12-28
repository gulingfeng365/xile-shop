// A deliberately narrow, non-transactional observation of the already
// authenticated current formal player's existing caravan slot. Never reads
// another member, creates ownership, or grants driving or parking rights.
// A valid-looking record is NOT an independent ownership certificate.
export function projectOwnCaravanSlot(person,now,cities){
 const nat=n=>Number.isSafeInteger(n)&&n>=0;
 const has=(obj,key)=>Object.hasOwn(obj,key);
 const base={scope:'authenticated-self-native-caravan-slot',householdOwnedVehicles:null,householdRentalVehicles:null,
  householdCoverage:'unverified',independentTitleProof:false,grantsDriving:false};
 const view=(status,recordCount=null)=>({...base,status,slotRecordCount:recordCount});
 if(!person||typeof person.cid!=='string'||!person.cid||!nat(person.generation)||person.generation<1||
    person.deceased===true||person.deceased===1||person.lifeStatus==='deceased'||person.incident?.stage==='dead'||
    !nat(now))return view('unverified');
 // Missing property can be a legacy or absent record. It is not a zero
 // count for the whole household, or even for all of the player's vehicles.
 if(!has(person,'caravan'))return view('slot-not-recorded');
 const car=person.caravan;
 if(car===null)return view('slot-explicitly-empty',0);
 if(!car||typeof car!=='object'||Array.isArray(car)||car.legacyPlateUnknown||car.owner!=null||car.ownerId!=null||car.listing!=null||
    !nat(car.city)||car.city>=63||!nat(car.model)||!nat(car.purchased)||car.purchased>now||
    typeof car.vehicleInstanceId!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(car.vehicleInstanceId))return view('slot-record-unverified');
 const city=cities?.[car.city],expected=car.city===0?'杏':car.city===1?'埠':car.city===2?'泽':city?.seat;
 const plate=typeof car.plate==='string'&&/^([A-Z0-9-]+|[杏埠泽])·([0-9]{5,16})$/.exec(car.plate);
 const number=plate&&Number(plate[2]);
 // Same published plate round-trip rule; no plate/instance/member data
 // leaves this narrow view. Catalogue seats come from the existing page.
 if(city?.city!==car.city||!expected||!plate||plate[1]!==expected||!Number.isSafeInteger(number)||number<=0||
    String(number).padStart(5,'0')!==plate[2])return view('slot-record-unverified');
 if(has(car,'rentedUntil')){
  if(!nat(car.rentedUntil)||car.rentedUntil<=0||has(car,'insuredUntil'))return view('slot-record-unverified');
  return view(car.rentedUntil>now?'slot-rental-record':'slot-expired-rental-record',1)
 }
 if(!nat(car.insuredUntil)||car.insuredUntil<=0)return view('slot-record-unverified');
 // Insurance expiry does not remove a title; this view does not say it
 // can be driven, or prove title uniqueness across residents or garages.
 return view('slot-own-record',1)
}
