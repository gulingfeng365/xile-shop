// Lawful end-of-lease decision, driven by the existing owner's immutable
// contract terms and authoritative elapsed time. Does not post a refund,
// remove identity/firm history, or grant a new lease.
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=256;
export function leaseEnding({lease,now,mode}){
 if(!lease||!id(lease.id)||!id(lease.firmId)||!id(lease.unitId)||!nat(now)||
   !nat(lease.start)||!nat(lease.until)||lease.until<=lease.start||now<lease.start)
   return {ok:false,reason:'unknown-lease'};
 // #1678 supports prepaid single-period, zero-security-deposit only.
 // Unknown/positive deposits require real escrow owner and adjudication.
 if(lease.deposit!==0)return {ok:false,reason:'escrow-resolution-required'};
 if(!['surrender','expiry'].includes(mode))return {ok:false,reason:'invalid-end-mode'};
 if(now<lease.until){
   if(mode==='expiry')return {ok:false,reason:'not-due'};
   if(lease.allowEarlySurrender!==true||lease.earlyRefund!=='none')
     return {ok:false,reason:'early-surrender-terms-unverified'};
 }
 return {ok:true,reason:now>=lease.until?'expired':'surrendered',refund:0};
}
// The old offer is a consumed quote, not authorization to advertise again.
// Only same property, same original commercial rights and explicit NEW
// valid owner terms can generate a next advertisement.
export function nextOffer(original,newListing,lease,now,geometryValidated){
 if(!original||!lease||!newListing||original.unitId!==lease.unitId||original.buildingId!==lease.buildingId||
   !Number.isFinite(original.letM2)||original.letM2<=0||newListing.letM2!==original.letM2||
   geometryValidated!==true||!id(newListing.id)||newListing.id===original.id||
   !id(newListing.revision)||newListing.revision===original.revision||
   !id(original.rightId)||original.rightId!==newListing.rightId||
   newListing.unitId!==lease.unitId||newListing.buildingId!==lease.buildingId||
   newListing.district!==original.district||newListing.city!==original.city||
   newListing.lessorFirmId!==original.lessorFirmId||newListing.occupancy!=='vacant'||
   newListing.existingOperator!==null||newListing.tenant!==null||newListing.canLet!==true||
   !nat(now)||!nat(newListing.startsAt)||!nat(newListing.endsAt)||
   newListing.startsAt>now||now>=newListing.endsAt)return null;
 return {...newListing};
}
