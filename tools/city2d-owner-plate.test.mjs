import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {activeCounterTitle,activeDepotTitle,ownerVehiclePlate,registeredParkedLocations} from '../site/city2d-depot-title.js';
import {paintVehiclePlate} from '../site/city2d-vehicles.js';
const plate='杏·00137',scope='a'.repeat(64),otherScope='b'.repeat(64);
const allow=x=>x===1;
const title={plate,model:1,city:0,purchased:100,insuredUntil:700};
const snapshot={now:400,me:{caravan:title}};

test('counter, physical pickup, driving and re-park project one authenticated plate',()=>{
 const record=activeCounterTitle({city:0},snapshot,allow);
 assert.equal(record.plate,plate);
 const mapRecord={...record,scope,spot:{x:35,y:44,heading:0}};
 assert.equal(ownerVehiclePlate(mapRecord,scope,record,record.key),plate);
 const parked=registeredParkedLocations(),newParking={x:80,y:40,heading:1};
 parked.put(scope,record.key,newParking);
 assert.deepEqual(parked.get(scope,record.key),newParking);
 assert.equal(ownerVehiclePlate({...mapRecord,spot:newParking},scope,activeDepotTitle(snapshot,allow),record.key),plate);
 assert.equal(parked.get(otherScope,record.key),null);
});
test('no plate leaks to a wrong or replaced title, expired rental, temporary vehicle, or placeholder',()=>{
 const record={...activeDepotTitle(snapshot,allow),scope};
 for(const [s,r,k] of [
  [otherScope,record,record.key],
  [scope,activeDepotTitle({...snapshot,now:700},allow),record.key],
  [scope,activeDepotTitle({...snapshot,me:{caravan:{...title,plate:'杏·00138'}}},allow),record.key],
  [scope,record,'same-model-temporary-key'],
  [scope,null,record.key],
 ]) assert.equal(ownerVehiclePlate(record,s,r,k),null);
 assert.equal(ownerVehiclePlate(null,scope,record,record.key),null);
 assert.equal(activeCounterTitle({city:1},snapshot,allow),null);
 assert.equal(activeDepotTitle({...snapshot,me:{caravan:{...title,plate:'undefined·00001'}}},allow).plate,null);
});
test('visible real bumper uses exact plate text; no paint for a fake vehicle or side-on view',()=>{
 const drawn=[],texts=[];
 let p={P:(_u,v,z)=>[v,z],visibleEnd:.9,face:(poly,color)=>drawn.push([poly,color])};
 const ctx={save(){},restore(){},fillText:(...v)=>texts.push(v)};
 assert.equal(paintVehiclePlate(ctx,p,1,35,17,17,plate),true);
 assert.equal(paintVehiclePlate(ctx,p,-1,35,17,17,plate),true);
 assert.equal(paintVehiclePlate(ctx,p,1,35,17,17,null),false);
 assert.equal(paintVehiclePlate(ctx,p,1,35,17,17,'undefined·00001'),false);
 assert.equal(paintVehiclePlate(ctx,{...p,visibleEnd:.05},1,35,17,17,plate),false);
 assert.deepEqual(texts.map(v=>v[0]),[plate,plate]);
 assert.ok(drawn[0][0].every(p=>p[0]>34));assert.ok(drawn[1][0].every(p=>p[0]<-34));
});
test('local plate wiring includes private marker, drawn car and instrument panel, not peer presence',async()=>{
 const source=await readFile(new URL('../site/city2d.js',import.meta.url),'utf8');
 assert.match(source,/vehicle.plate\?' · 车牌 '\+vehicle.plate/);
 assert.match(source,/const plate=localRegisteredPlate\(key\);\s*actors.push/);
 assert.equal((source.match(/plate:localRegisteredPlate\(drivingRegistered\)/g)||[]).length,2);
 assert.match(source,/output.hidden=!plate/);
 const presence=source.slice(source.indexOf('const online=neighborhood'),source.indexOf('society=connect'));
 assert.doesNotMatch(presence,/\bplate\b|localRegisteredPlate/);
});
