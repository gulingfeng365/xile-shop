// The ordinal belongs to the permanent address, never the display order
// or the plot's current coordinates. Historical keys retain their own slot.
export function lookupRoute(index,id,settlementId){
  if(typeof id!=='string'||!Object.hasOwn(index.places,settlementId))return null;
  let slot;
  if(Object.hasOwn(index.originals,id)){
    const [place,value]=index.originals[id];
    if(place!==settlementId)return null;
    slot=value;
  }else{
    const {prefix,slots}=index.places[settlementId];
    const n=parseInt(id.slice(prefix.length),36);
    if(!Number.isSafeInteger(n)||n<1||prefix+n.toString(36)!==id)return null;
    slot=slots[n];
  }
  if(!slot)return null;
  const [destination,distance,via]=slot;
  const [targetDoor,legs,exitM,changeM,internal]=index.destinations[destination];
  return {sourceDoor:id,targetDoor,legs,exitM,changeM,approachM:distance,passages:via??0,
    ...(internal?{internal:true}:{})};
}
