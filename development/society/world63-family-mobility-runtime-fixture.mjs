// One disposable bank, original loan tables and two signed viewers. The
// production entry imports no test constants, login, anchors or credentials.
import assert from 'node:assert/strict';
import {hash} from './worker.mjs';
import {presence} from './presence.mjs';
import {loansFixture} from './world63-family-mobility-loans-fixture.mjs';
import {origin} from './world63-family-mobility-gateway-fixture.mjs';
import {familyVehiclePath} from './world63-family-mobility-gateway.mjs';
import {readFamily} from './world63-family-mobility-roster.mjs';
import {readDispatchPin,familyDispatchAuthority} from './world63-family-mobility-dispatch-clock.mjs';
import {readFormalSceneTopology,formalMotionContextAuthority} from './world63-pop-formal-local-scene-feed.mjs';
import {recordFamilyRight,familyLicenceOffice} from './world63-family-mobility-rights.mjs';
import {schoolStop,end} from './world63-family-mobility-driving-fixture.mjs';
import {approveFamilyUse,closeFamilyUse,familyActivityOffice,familyUseSchema} from './world63-family-mobility-assignment.mjs';
import {createFamilyVehicleRuntime,familyRuntimeAuthority} from './world63-family-mobility-runtime.mjs';

export async function runtimeFixture({d1,initialize}={}){
 const s=await loansFixture();
 try{
  const {env,bank}=s,driver=s.ids[1],manifestId='test';
  for(const sql of familyUseSchema)s.db.exec(sql);
  if(d1)await s.workerd(d1,initialize);
  const db=env.XILE_DB,token=crypto.randomUUID(),cookies=[s.cookie,'__Host-xile_session='+token];
  await db.prepare("INSERT INTO sessions VALUES(?,?,'2099-12-01','')").bind(await hash(token),driver).run();
  const launch=()=>createFamilyVehicleRuntime({site:bank,manifestId},familyRuntimeAuthority);
  let binding=launch();
  const restart=()=>{binding=launch()};
  const call=(path='',i=0,body,headers={})=>binding.worker.fetch(new Request(origin+familyVehiclePath+path,{
   method:body?'POST':'GET',headers:{cookie:cookies[i]??'',origin,'X-Xile-Map-Mode':'national-63',
    'Content-Type':'application/json',...headers},body:body?JSON.stringify(body):undefined
  }),env);
  const view=async(path='',i=0)=>{
   const response=await call(path,i);
   assert.equal(response.status,200,'GET '+path);
   return response.json();
  };
  const send=async(i,op)=>{
   const actionRef=(await view('/use',i)).actions[op];
   assert.ok(actionRef,op+' unavailable');
   const r=await call('/use',i,{actionRef});
   assert.equal(r.status,200,op+' failed');
   return r.json();
  };
  async function pin(){
   const q=await readDispatchPin(env,manifestId,familyDispatchAuthority);
   assert.ok(q);
   const ctx=await readFormalSceneTopology(env,q,formalMotionContextAuthority);
   assert.ok(ctx);
   return {...q,...ctx,householdId:s.q.householdId};
  }
  async function license(){
   const q=await pin(),m=(await readFamily(db,q)).members[1];
   return recordFamilyRight(db,q,{...m,op:'issue',verified:true,prior:null,evidence:'borrower',
    until:q.worldMs+86400000},familyLicenceOffice);
  }
  async function plan(){
   const q=await pin(),[owner,borrower]=(await readFamily(db,q)).members;
   const intent=schoolStop({...q,uid:driver});
   return {epochId:q.epochId,epochAt:q.epochAt,manifestId,worldMs:q.worldMs,worldVersion:q.worldVersion,
    householdId:q.householdId,topologyHash:q.topologyHash,verified:true,owner,driver:borrower,ownerOrdinal:1,driverOrdinal:2,
    activityRef:intent.activity.receipt,selectionId:'family-school',vehicleInstanceId:(await s.read()).car,intent,
    expires:q.worldMs+3600000};
  }
  const approve=proof=>approveFamilyUse(env,manifestId,proof,familyActivityOffice);
  const release=()=>closeFamilyUse(env,manifestId,{selectionId:'family-school',evidence:'activity-ended'},familyActivityOffice);
  async function stand(){
   await s.atDealer(1);
   const {x,y}=await db.prepare('SELECT x,y FROM world63_formal_motion_heads WHERE subject_key=?').bind(driver).first();
   await presence(db,driver,{room:'street',x,y},Date.now(),s.q.worldMs);
  }
  const sit=()=>presence(db,driver,{room:'street',vehicle:true,driving:true,style:'compact',...end},
   Date.now(),s.q.worldMs,()=>null);
  return {...s,driver,launch,restart,call,view,send,cookies,license,plan,approve,release,stand,sit};
 }catch(error){s.close();throw error}
}
