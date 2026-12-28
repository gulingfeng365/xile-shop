import assert from 'node:assert/strict';
import {npcFixture} from './world63-family-mobility-npc-fixture.mjs';
import {dispatchFixture} from './world63-family-mobility-dispatch-fixture.mjs';
import {returnSamples,start} from './world63-family-mobility-driving-fixture.mjs';
import {legalRegisteredPark} from './world63-vehicle-parking.mjs';
import {recordFamilyRight,familyParkingOffice} from './world63-family-mobility-rights.mjs';
import {readDispatchPin,familyDispatchAuthority} from './world63-family-mobility-dispatch.mjs';
import {createNpcRoad} from './world63-family-mobility-npc-road.mjs';
import {approveNpcRoute,familyRouteOffice,familyNpcDriver} from './world63-family-mobility-npc-route.mjs';
export async function npcRoadFixture(t,fixture,db){
 const f=fixture??await npcFixture(t);
 db??=f.store;
 const dispatch=dispatchFixture(db);
 const {env}=dispatch;
 assert.equal((await dispatch.step()).status,'purchased');
 const before=await f.read(db);
 const car=JSON.parse(before.car);
 const road=()=>createNpcRoad({manifestId:'test'},familyNpcDriver);
 async function pin(){
  return {...f.q(),...await readDispatchPin(env,'test',familyDispatchAuthority)};
 }
 async function plan(path=returnSamples(),route='to-space',purpose='parking'){
  const q=await pin(),pose=path.at(-1);
  const destination=legalRegisteredPark(q.map,car,pose)?.key;
  const activity={purpose,city:0,receipt:'activity-'+route};
  if(purpose==='work')Object.assign(activity,{siteId:'district-0-0',sector:0,assignmentId:'original-assignment'});
  return {...q,vehicleId:car.vehicleInstanceId,route,verified:true,consent:true,trafficApproved:true,
   destination,firstMs:q.worldMs,until:q.worldMs+7200000,activity,path};
 }
 const approve=proof=>approveNpcRoute(env,'test',proof,familyRouteOffice);
 const status=(route='to-space')=>road().current(env,route);
 const go=(seq,route='to-space')=>road().advance(env,{route,seq});
 const title=async()=>JSON.parse((await f.read(db)).car);
 async function workplace(){
  const q=await pin();
  const pose={...start,x:start.x-122};
  await recordFamilyRight(db,q,{...q,op:'issue',verified:true,prior:null,evidence:'at-work',until:q.worldMs+86400000,
   pose,model:1,city:0,monthlyCost:0},familyParkingOffice);
  const path=Array.from({length:8},(_,i)=>({...start,x:start.x-Math.round((i+1)*122/8)}));
  return plan(path,'to-work','work');
 }
 return {f,db,env,dispatch,road,pin,plan,approve,before,car,go,status,title,workplace};
}
