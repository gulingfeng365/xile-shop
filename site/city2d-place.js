const PLACE_STATES=new Set(['available','active','demolishing','removed']);
const text=value=>typeof value==='string'&&value.trim()!==''&&value.length<=180&&!/[\u0000-\u001f]/.test(value);

export function makeCityPlace(input={}){
 const {buildingId,settlementId,floors,capacity,doorXY,state,revision,sourcePlotId,sourceBlock}=input;
 if(!text(buildingId)||!text(settlementId)||!text(sourcePlotId))throw new TypeError('Place identity is required');
 if(!Number.isSafeInteger(floors)||floors<0||!Number.isSafeInteger(capacity)||capacity<0)throw new RangeError('Place capacity and floors must be safe integers');
 if(input.floorsKnown===true?floors<1:floors!==0)throw new RangeError('Unknown floors must use zero with floorsKnown=false');
 if(input.capacityKnown===true?capacity<0:capacity!==0)throw new RangeError('Unknown capacity must use zero with capacityKnown=false');
 if(input.occupancyKnown===true?(!Number.isSafeInteger(input.occupancy)||input.occupancy<0):input.occupancy!=null)
  throw new RangeError('Known occupancy must be a non-negative safe integer');
 if(!Array.isArray(doorXY)||doorXY.length!==2||!Number.isSafeInteger(doorXY[0])||!Number.isSafeInteger(doorXY[1]))throw new TypeError('Place doorXY must contain two integer map coordinates');
 if(!PLACE_STATES.has(state)||!Number.isSafeInteger(revision)||revision<0)throw new TypeError('Place state or revision is invalid');
 if(!sourceBlock||![sourceBlock.i,sourceBlock.j,sourceBlock.slot,sourceBlock.key].every(Number.isSafeInteger))throw new TypeError('Place source block is required');
 return {
  buildingId,settlementId,floors,capacity,doorXY:[...doorXY],state,revision,sourcePlotId,
  sourceBlock:{i:sourceBlock.i,j:sourceBlock.j,slot:sourceBlock.slot,key:sourceBlock.key},
  floorsKnown:input.floorsKnown===true,capacityKnown:input.capacityKnown===true,
  occupancyKnown:input.occupancyKnown===true,...(input.occupancyKnown===true?{occupancy:input.occupancy}:{}),capacityUnit:'people',
  legacyAddress:input.legacyAddress||sourcePlotId,
  authorityState:input.authorityState||'legacy-society-unverified',
  ...(text(input.identityQuality)?{identityQuality:input.identityQuality}:{}),
  ...(text(input.use)?{use:input.use}:{}),
  settlementLevel:text(input.settlementLevel)?input.settlementLevel:'city'
 };
}

export function indexCityPlaces(records=[]){
 const result=new Map(),blocked=new Set();
 for(const raw of records){
  let place;
  try{place=makeCityPlace(raw)}catch{continue}
  // Pick the revision first. Filtering removed or unmeasured rows before
  // ranking would make an obsolete building reappear on the same plot.
  const key=place.sourcePlotId,previous=result.get(key);
  if(!previous||previous.revision<place.revision){
   result.set(key,place);blocked.delete(key);
  }else if(previous.revision===place.revision&&JSON.stringify(previous)!==JSON.stringify(place)){
   blocked.add(key);
  }
 }
 for(const [key,place] of result){
  if(blocked.has(key)||place.state==='removed'||!place.floorsKnown)result.delete(key)
 }
 return result
}
