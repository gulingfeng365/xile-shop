import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {runInNewContext} from 'node:vm';
import {currentDepotProjection,parkingActorCid} from '../site/city2d-depot-title.js';

const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const A='1'.repeat(64), B='2'.repeat(64);
const record={scope:A,key:'same-car',model:2,cid:'sample-cid-1',spot:{x:7895433,y:8349728,heading:0}};
const title={key:record.key,model:record.model};
function frames(ctx){
 const fn=src.slice(src.indexOf('function currentRegisteredParkingCid('),src.indexOf('function localRegisteredPlate('));
 const source=src.split('\n');
 const obstacleLine=source.find(s=>s.includes('const parkedVehicle='));
 const draw=source.slice(source.findIndex(s=>s.includes('const displayedParking=')),source.findIndex(s=>s.includes('if(!indoor())for(const {spot,model,key} of parkMocks)'))).join('\n');
 assert.ok(obstacleLine&&draw&&fn);
 return runInNewContext(fn+obstacleLine+draw+'\n[parkedVehicle,parkMocks];',{
  currentDepotProjection,parkingActorCid,world63OwnerPlay:true,registeredParked:record,drivingRegistered:null,
  society:{sessionRejected:()=>!!ctx.reject,visualReturnScope:()=>ctx.scope,tradeSnapshot:()=>({me:{cid:ctx.cid??'sample-cid-1'}})},
  registeredTitle:()=>ctx.title===undefined?title:ctx.title
 });
}
test('the same authorized actor uses one parking projection in both rendering and traffic',()=>{
 const [obstacle,markers]=frames({scope:A});
 assert.equal(obstacle,record);
 assert.equal(markers.length,1);
 assert.equal(markers[0],record);
});
test('same plate/title on new role, logout and unknown scope leave neither marker nor collision body',()=>{
 for(const c of [{scope:B},{scope:null},{scope:A,reject:true},{scope:A,title:null},{scope:A,title:{...title,model:3}}]){
  const [obstacle,markers]=frames(c);
  assert.equal(obstacle,null);
  assert.equal(markers.length,0);
 }
 assert.match(src,/if\(registeredParked&&!visibleRegisteredParking\(\)\)\{[\s\S]*?parkedLocations\.drop\(registeredParked.scope,registeredParked.key,registeredParked.cid\)/);
});
