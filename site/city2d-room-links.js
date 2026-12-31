// Stable room identities for the City2D interior renderer.
// `legacyRoom` remains the presence address understood by existing clients.
const prefix='xile-city2d:v1';

function identifier(value,label){
 if(typeof value!=='string'||!value.trim()||value.length>180||/[\u0000-\u001f]/.test(value))
  throw new TypeError(label+' must be non-empty plain text');
 return value.trim()
}
function floorNumber(value){
 if(!Number.isSafeInteger(value)||value<1)throw new RangeError('floor must be a positive safe integer');
 return value
}
function pathPart(value){return encodeURIComponent(identifier(value,'room id'))}
function freezeAddress(value){return Object.freeze(value)}

export function addressFor(buildingId,floor,room='main',returnTo=null,legacyBuildingId=buildingId){
 const id=identifier(buildingId,'building id'),level=floorNumber(floor),name=identifier(room,'room id');
 const legacyId=identifier(legacyBuildingId,'legacy building id');
 const buildingKey=prefix+'/building/'+encodeURIComponent(id);
 const layerKey=buildingKey+'/floor/'+level;
 return freezeAddress({kind:'interior',buildingId:id,legacyBuildingId:legacyId,floor:level,room:name,buildingKey,
  floorKey:layerKey,layerKey,roomKey:layerKey+'/room/'+pathPart(name),
  entryDoorKey:buildingKey+'/door/entry',doorKey:layerKey+'/door/exit',legacyRoom:legacyId+':'+level,
  returnTo:returnTo||null})
}

export function streetAddress({x,y,door=null}={}){
 if(!Number.isFinite(x)||!Number.isFinite(y))throw new TypeError('street address needs finite x and y');
 const layerKey=prefix+'/street';
 return freezeAddress({kind:'street',buildingId:null,floor:0,room:'street',buildingKey:null,
  floorKey:layerKey,layerKey,roomKey:layerKey+'/room/street',legacyRoom:'street',
  x,y,door:door==null?null:identifier(door,'door id'),
  doorKey:door==null?null:prefix+'/street-door/'+pathPart(door),returnTo:null})
}

export function enterRoom(buildingId,floor,previous,room='main',legacyBuildingId=buildingId){
 if(!previous||typeof previous.legacyRoom!=='string')throw new TypeError('entry needs a prior address');
 return addressFor(buildingId,floor,room,previous,legacyBuildingId)
}

// Both historic units share a physical front door. Their room addresses
// stay distinct for presence, while the return link retains that one door.
export function enterHomeUnit(unit,previous){
 if(unit!=='home:1:101'&&unit!=='home:1:102')throw new RangeError('unknown home unit');
 return enterRoom('home',1,previous,unit,unit==='home:1:102'?'home-102':'home')
}

export function changeFloor(address,floor,room=address?.room){
 if(address?.kind!=='interior')throw new TypeError('floor change needs an interior address');
 return addressFor(address.buildingId,floor,room,address.returnTo,address.legacyBuildingId||address.buildingId)
}

export function exitRoom(address,fallback=null){
 if(address?.kind!=='interior')return fallback;
 return address.returnTo||fallback
}
