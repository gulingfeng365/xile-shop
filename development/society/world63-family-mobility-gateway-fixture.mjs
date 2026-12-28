// In-memory test only. Actual session, processed clock contract, topology,
// personal motion, admission, bank, dealership and checkout. No live tokens.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {existsSync} from 'node:fs';
import {sandbox} from './preview.mjs';
import {hash} from './worker.mjs';
import {readAuthority} from './authority-read.mjs';
import {readFormalMotionContext,formalMotionContextAuthority} from './world63-pop-formal-local-scene-feed.mjs';
import {initializeFormalPlayerMotion,stepFormalPlayerMotion,formalMotionEncounterAuthority} from './world63-formal-motion-encounter.mjs';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {checkoutFixture,approved} from './world63-family-mobility-checkout-fixture.mjs';
import {readFamily,familyGarage} from './world63-family-mobility.mjs';
import {familyVehiclePath,createFamilyVehicleGateway,familyGatewayAuthority} from './world63-family-mobility-gateway.mjs';

export const origin='https://isolated.invalid';
export const endpoint=origin+familyVehiclePath;
const modulePath=process.env.FAMILY_REGISTRY_MODULE?pathToFileURL(process.env.FAMILY_REGISTRY_MODULE):
 new URL('./world63-family-mobility-registry.mjs',import.meta.url);
const registry=process.env.FAMILY_REGISTRY_MODULE||existsSync(modulePath)?await import(modulePath):null;

export async function gatewayScene(){
 const fixture=sandbox(),{db}=fixture;
 const base=await checkoutFixture(fixture);
 const uid=base.ids[0],token=crypto.randomUUID(),cookie='__Host-xile_session='+token;
 db.prepare("INSERT INTO sessions VALUES(?,?,'2099-12-01','')").run(await hash(token),uid);
 const clock={protocol:'world63-dual-phase-v1',worldMs:base.head().worldMs+125,motionMs:base.head().worldMs,
  revision:3,paused:false,rate:1.5};
 const env={XILE_DB:fixture.XILE_DB,SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
  WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}};
 let access={},terms=()=>{},unknown=false;
 const readAccess=async(_,q)=>({...q,verified:true,canRead:true,canPurchase:true,manifestId:'test',city:0,
  peers:[],availableModes:['walk','cycle','bus','taxi'],...access});
 const readBasis=async(_,q)=>{const r=approved(q);terms(r);return r};
 async function readRegistry(env,q,world){
  if(unknown)return {...q,verified:true,completeTitleRead:false,garage:null};
  if(registry){
   const readInputs=async(_,p)=>({...p,verified:true,members:p.members.map(m=>({...m,kind:'private',licensed:true}))});
   const observe=registry.createFamilyRegistry({world,manifestId:q.manifestId,readInputs},registry.familyRegistryAuthority);
   return observe(env,q);
  }
  // Standalone branch without #1011, still use the actual player titles.
  const family=await readFamily(env.XILE_DB,q);
  const bindings=family.members.map(owner=>({owner,kind:'private',caravan:base.title(base.ids.indexOf(owner.sourceKey))}));
  return {...q,verified:true,completeTitleRead:true,garage:familyGarage(family,bindings,world)};
 }
 const handle=createFamilyVehicleGateway({readAccess,readBasis,readRegistry},familyGatewayAuthority);
 async function atDealer(index=0){
  const uid=base.ids[index];
  const a=await readAuthority(env,uid);
  const motion=await readFormalMotionContext(env,uid,a,formalMotionContextAuthority);
  assert.ok(motion?.clockRunning);
  const door=chooseRegisteredDepotBay(motion.map,{city:0,model:1}).pickup.door;
  const requestId=crypto.randomUUID();
  const prior=await env.XILE_DB.prepare("SELECT seq FROM world63_formal_motion_heads WHERE subject_key=?").bind(uid).first();
  const readApprovedAnchor=p=>({...p,topologyHash:motion.topologyHash,kind:'approved-test-anchor',
   position:[Math.round(door.x),Math.round(door.y)],receiptId:crypto.randomUUID()});
  const result=prior?await stepFormalPlayerMotion(env,uid,{requestId,expectedSeq:prior.seq,direction:'hold'},motion,
   formalMotionEncounterAuthority):await initializeFormalPlayerMotion(env,{uid,requestId},motion,{readApprovedAnchor},
   formalMotionEncounterAuthority);
  assert.ok(result.ok,result.code);
 }
 function req(body,headers={},url=endpoint){
  const data=body===undefined?{}:{method:'POST',body:typeof body==='string'?body:JSON.stringify(body)};
  return handle(new Request(url,{...data,headers:{cookie,'X-Xile-Map-Mode':'national-63',
   ...(body===undefined?{}:{'Content-Type':'application/json',origin}),...headers}}),env);
 }
 async function workerd(database,initialize){
  assert.ok(registry,'Workerd requires the real #1011 registry module');
  assert.equal(env.XILE_DB,fixture.XILE_DB);
  await initialize(database,fixture);
  // Never copy sessions from another database. Sign in this test subject
  // in the short-lived in-memory binding only.
  await database.prepare("INSERT INTO sessions VALUES(?,?,'2099-12-01','')").bind(await hash(token),uid).run();
  env.XILE_DB=database;
 }
 return {...base,token,cookie,uid,db,clock,env,atDealer,req,handle,registry:!!registry,workerd,close:()=>db.close(),
  access:v=>{access=v},terms:fn=>{terms=fn},unknown:v=>{unknown=v}};
}
