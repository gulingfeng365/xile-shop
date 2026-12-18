// Local transport-filter proof only: no official service, funds, accounts or trips.
// Adapters own geometry and service certification. This gate owns explicit choice.
const autobus='公交',taxi='出租车',known=new Set([autobus,taxi]);
export function isolatedDispatchChoice({allow,readFeet,sampleBus,sampleTaxi,requestBus,requestTaxi}){
 let current=null,generation=0;
 function picked(){
  return Object.freeze([...new Set([...allow()].filter(m=>known.has(m)))].sort());
 }
 function sample(from,to,modes){
  if(!from||!to)return null;
  if(modes.includes(autobus)){
   const result=sampleBus(from,to,new Set([autobus]));
   if(result?.kind==='bus'&&result.legs?.length&&result.legs.every(l=>l.line?.mode===autobus&&l.line?.route))
    return {mode:autobus,proof:result};
  }
  if(modes.includes(taxi)){
   const result=sampleTaxi(from,to);
   if(result?.placeId&&Number.isFinite(result.access))return {mode:taxi,proof:result};
  }
  return null;
 }
 function preview(destination){
  const modes=picked(),from=readFeet();
  const candidate=sample(from,destination,modes);
  current=candidate?{destination,modes,mode:candidate.mode,token:++generation}:null;
  return current?Object.freeze({token:current.token,mode:current.mode}):null;
 }
 function confirm(token){
  if(!current||current.token!==token)return null;
  const previous=current;current=null;
  const modes=picked();
  if(modes.length!==previous.modes.length||modes.some((m,i)=>m!==previous.modes[i]))return null;
  const from=readFeet(),fresh=sample(from,previous.destination,modes);
  if(!fresh||fresh.mode!==previous.mode||!modes.includes(fresh.mode))return null;
  return fresh.mode===autobus?requestBus(from,previous.destination,fresh.proof):
   requestTaxi(from,previous.destination,fresh.proof);
 }
 return Object.freeze({preview,confirm,cancel:()=>{current=null}});
}
