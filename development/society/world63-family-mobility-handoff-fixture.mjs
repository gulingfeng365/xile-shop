// Isolated integration only. The original two sessions, admission rows,
// employer, bank, vehicle title, motion heads and parking remain in one DB.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {existsSync} from 'node:fs';
import {setTimeout as pace} from 'node:timers/promises';
import {hash} from './worker.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {readState,writeState} from './storage.mjs';
import {act,advance} from './model.mjs';
import {presence} from './presence.mjs';
import {requirements} from '../../site/city2d-schools.js';
import {jobAt} from '../../site/city2d-jobs.js';
import {quoteCar} from '../../site/city2d-fleet.js';
import {answerFor} from './test-applicant.mjs';
import {origin,gatewayScene} from './world63-family-mobility-gateway-fixture.mjs';
import {testMembers} from './world63-family-mobility-fixture.mjs';
import {familyHandoffPath,createFamilyHandoff,familyHandoffAuthority} from './world63-family-mobility-handoff.mjs';

const source=process.env.FAMILY_DRIVE_ROOT?pathToFileURL(process.env.FAMILY_DRIVE_ROOT+'/'):
 new URL('.',import.meta.url);
const file=name=>new URL('world63-family-mobility-driving'+name+'.mjs',source);
export const coupled=existsSync(file(''))&&existsSync(file('-fixture'));
export const useUrl=origin+familyHandoffPath;
export async function handoffScene(){
 assert.ok(coupled,'provide the original #1007 directory');
 const drive=await import(file('')),route=await import(file('-fixture'));
 const s=await gatewayScene();
 assert.ok(s.registry,'provide the original #1011 registry');
 const {env,uid:owner,ids}=s,driver=ids[1];
 const {familyDriveSchema}=await import(file('-schema'));
 for(const sql of familyDriveSchema)s.db.exec(sql);
 const token=crypto.randomUUID(),second='__Host-xile_session='+token;
 const cookies=[s.cookie,second];
 const login=async()=>env.XILE_DB.prepare("INSERT INTO sessions VALUES(?,?,'2099-12-01','')").bind(await hash(token),driver).run();
 await login();
 // Use the existing employment test and application, not a hand-written
 // destination, position, employer entry or wage.
 const {state,version,previous}=await readState(env.XILE_DB);
 state.people[driver]={...newBlankPlayer(),...state.people[driver]};
 if(requirements(state.firms[8],0,state.people[driver]).pass){
  const exam=op=>act(state,driver,{type:'exam',firm:8,role:0,...op});
  exam({op:'begin'});
  while(state.people[driver].exam)exam({op:'answer',...answerFor(state.people[driver].exam.question,jobAt(state.firms[8],0).duty)});
 }
 const apply={type:'apply',firm:8,role:0};
 assert.equal(act(state,driver,apply),0);
 await env.XILE_DB.batch([env.XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
  .bind(driver,crypto.randomUUID(),JSON.stringify(apply),0,version+1,state.now),...writeState(env.XILE_DB,state,version+1,previous)]);
 const expires=state.now+3600000;
 let first=true,changes={},titleId=null;
 const readAssignment=async(_,q)=>{
  const intent=first?route.schoolStop({...q,uid:driver}):{purpose:'work',pose:route.end};
  return {...q,verified:true,canUse:true,classification:'private',manifestId:'test',
   selectionId:first?'to-school':'to-employer',activityRef:first?'school-1':'shift-2',
   memberLabel:'已选家庭成员乙',expires,vehicleInstanceId:titleId,ownerOrdinal:1,driverOrdinal:2,
   licence:{...testMembers[1],worldVersion:q.worldVersion,valid:true,until:expires+3600000},intent,...changes};
 };
 const handle=createFamilyHandoff({drive,readAssignment},familyHandoffAuthority);
 const use=(i,input,headers={})=>handle(new Request(useUrl,{method:input?'POST':'GET',
  headers:{cookie:cookies[i]??'','X-Xile-Map-Mode':'national-63',
   ...(input?{origin,'Content-Type':'application/json'}:{}),...headers},
  body:input?JSON.stringify(input):undefined}),env);
 const view=async i=>{
  const v=await use(i);
  assert.equal(v.status,200);return v.json();
 };
 const send=async(i,op)=>{
  const {actions}=await view(i);
  assert.ok(actions[op],op+' unavailable');
  const result=await use(i,{actionRef:actions[op]});
  assert.equal(result.status,200,op);return result.json();
 };
 const title=async(uid=owner)=>JSON.parse((await env.XILE_DB.prepare(
  "SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").bind(uid).first()).body).caravan;
 async function remember(){
  const car=await title();
  assert.equal(car?.vehicleParking?.status,'parked');
  assert.deepEqual(car.vehicleParking.pose,route.end);
  titleId=car.vehicleInstanceId;
  assert.equal(await title(driver),undefined);
  return car;
 }
 async function buy(){
  const first=await s.req();
  assert.equal(first.status,200);
  const {decision}=await first.json();
  assert.equal(decision.quote.total,quoteCar(1).total);
  await s.atDealer(0);
  const r=await s.req({quoteRef:decision.quote.ref});
  assert.equal(r.status,200);
  return remember();
 }
 async function workerd(db,init){
  await s.workerd(db,init);
  await login();
 }
 let seen=0;
 async function standing(){
  let head;
  if(first){
   await s.atDealer(1);
   head=await env.XILE_DB.prepare("SELECT x,y FROM world63_formal_motion_heads WHERE subject_key=?").bind(driver).first();
  }else{
   head=await env.XILE_DB.prepare("SELECT x,y FROM world63_family_vehicle_walk_v1 WHERE driver=?").bind(driver).first();
  }
  assert.ok(head);
  await presence(env.XILE_DB,driver,{room:'street',x:head.x,y:head.y},Date.now(),state.now);
 }
 async function position(pose,stationary=false){
  // Bound the rate of synthetic input. The actual server checks swept
  // motion, speed and elapsed stationary time using its own real clock.
  const remaining=(stationary?300:20)-(Date.now()-seen);
  if(remaining>0)await pace(remaining);
  seen=Date.now();
  await presence(env.XILE_DB,driver,{room:'street',vehicle:true,driving:true,style:'compact',...pose},seen,state.now,()=>null);
 }
 async function tick(){
  const {state:world,previous,version}=await readState(env.XILE_DB);
  const next=world.now+45000;
  advance(world,next,new Map());
  await env.XILE_DB.batch([env.XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
   .bind('',crypto.randomUUID(),'clock',0,version+1,next),...writeState(env.XILE_DB,world,version+1,previous)]);
  state.now=next;s.clock.worldMs=next+125;s.clock.motionMs=next;s.clock.revision++;
 }
 async function depart(){
  await send(0,'grant');
  await standing();
  if(!first)await send(1,'hold');
  await send(1,'preparePickup');
  await position(first?route.end:route.start);
  await send(1,'depart');
 }
 return {s,env,driver,owner,token,cookies,route,handle,use,view,send,buy,remember,workerd,title,standing,position,
  depart,tick,close:s.close,change:v=>{changes=v},commute:()=>{first=false}};
}
