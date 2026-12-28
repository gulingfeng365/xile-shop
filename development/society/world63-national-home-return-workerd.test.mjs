import test from 'node:test';
import assert from 'node:assert/strict';
import {residentialLandedFixture} from './world63-national-residence-workerd-fixture.mjs';
import {installReturnFixture} from './world63-national-duty-lifecycle-fixture.mjs';
import {createNationalDutyLifecycle} from './world63-national-duty-lifecycle.mjs';
import {createNationalHomeReturn,nationalHomeReturnAuthority,homeReturnRequest} from './world63-national-home-return.mjs';
import {planHomeRoute,sweptFeet} from './world63-national-home-route.mjs';
import {bakeryCommuteBytes} from './world63-npc-bakery-commute-owner.mjs';
import {crossing} from '../../site/city2d-junction.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';

// Test-only collision owner. A synthetic sealed window at one empty
// pedestrian crossing at a time. The real observation logic still checks
// the live map, actor exclusion, signal phases and swept hulls.
function fixtures(map,env,now){
 const issued=new WeakMap(),control={blocked:false,closed:false,revoked:false,stale:false};
 const record=(q,e)=>{issued.set(e,JSON.stringify(q));return e};
 const verify=async(e,x,q)=>!control.stale&&e===env&&issued.get(x)===JSON.stringify(q);
 return {control,regional:{
  async readRegionalSurface(e,q){
   const {epochId,epochAt,worldMs,worldVersion}=q.scope;
   const {from,to,cid,ordinal,generation,realMs}=q.step;
   const motionMs=realMs,fromMotionMs=motionMs-1000,sceneRevision=worldVersion;
   const tick={epoch:epochId+':'+epochAt,revision:1,worldMs,worldVersion,motionMs,version:sceneRevision};
   const nodes=new Map();
   for(const p of sweptFeet(from,to)){
    const tile=map.at(...p),node=crossing(tile);
    if(node&&pedestrianRoadPlace(tile,...p)==='zebra')nodes.set(node.key,node);
   }
   const axis=Number(from[0]===to[0]);
   const crossings=[...nodes].map(([key])=>({key,axis,walk:!control.closed,fromMotionMs,untilMotionMs:motionMs}));
   const bodies=control.blocked?[{x:to[0],y:to[1],c:1,s:0,halfWidth:4,halfLength:4,level:'surface'}]:[];
   return record(q,{verified:true,receiptId:'test-street-'+realMs,clockRevision:1,sceneRevision,fromMotionMs,motionMs,
    surface:{...tick,complete:true,vehicleId:null,occupiedSeats:[],bodies,
     coverage:{vehicles:true,parked:true,pedestrians:true,closures:true}},
    regional:{...tick,source:'regional-owner',city:q.city,exclusion:{id:String(ordinal),cid,generation},fromMotionMs,
     sweptBodies:[],crossings,orders:[],events:[],
     coverage:{fleet:true,movingHulls:true,pedestrianExclusion:true,closures:true,signals:true}}});
  },
  verifyRegionalSurface:verify
 },verifyInteriorSurface:verify,
 async readInteriorSurface(e,q){
  const ride=q.action==='elevator'?{carId:'test-car',boardingReceipt:'board',arrivalReceipt:'arrive',
   principalKey:q.principalKey,doorId:q.doorId,fromFloor:q.fromFloor,toFloor:q.floor,doorsAligned:true,
   admitted:true,boardedAt:q.fromRealMs,arrivedAt:q.realMs}:null;
  return record(q,{request:q,verified:true,clear:true,complete:true,receiptId:'test-indoor-'+now(),bodies:[],ride,
   lease:{id:'isolated-exclusive',exclusive:true,fencesAllCoveredWrites:true,expiresRealMs:now()+1500}});
 }};
}

test('unsigned caller cannot use the return interface',async()=>{
 const home=createNationalHomeReturn();
 assert.equal(await home.readResidence({}),null);
 assert.equal(await home.readJourney({}),null);
 assert.equal((await home.advance({})).ok,false);
});
test('signed residence to commute to off-duty meals to a guarded physical return',
 {skip:!process.env.MINIFLARE_PACKAGE||process.env.CITY_NATIONAL!=='1'},async t=>{
 const base=await residentialLandedFixture(t);
 await installReturnFixture(base);
 const {env,actors:[a,b],map,readResidence,residences,scopes,advance,options,get,setRealMs}=base;
 const claim={...scopes[0],residence:residences[0]};
 const plan=planHomeRoute(map,claim);
 assert.ok(plan?.some(x=>x.bridge)&&plan.some(x=>x.action==='elevator'));
 // B works in another city. An unproved inter-city connection must stop.
 assert.equal(planHomeRoute(map,{...scopes[1],residence:residences[1]}),null);
 const keys=await crypto.subtle.generateKey('Ed25519',false,['sign','verify']);
 const policy={grantId:'return-grant-46',issuerKeyId:'return-issuer',issuedAt:10000,expiresAt:7000000,
  request:await homeReturnRequest(claim,plan)};
 const signature=Buffer.from(await crypto.subtle.sign('Ed25519',keys.privateKey,bakeryCommuteBytes(policy))).toString('hex');
 const {control,...surface}=fixtures(map,env,options.now);
 const settings={...options,...surface,residence:{readResidence},observerUid:'isolated-observer',
  readTrustedIssuer:async(id,purpose)=>id===policy.issuerKeyId&&{valid:true,purpose,publicKey:keys.publicKey},
  readApproval:async()=>({authorityVerified:true,revoked:control.revoked,policy,signature})};
 const open=()=>createNationalHomeReturn(settings,nationalHomeReturnAuthority);
 let home=open(),duty=createNationalDutyLifecycle({...options,home});
 let real=11000,world=claim.worldMs;
 const tick=async ms=>{real+=ms;setRealMs(real);await advance(world+=ms)};
 const step=async(person=a)=>(await duty.advance([person.q])).results[0];
 const count=async()=>Number((await get('SELECT count(*) n FROM npc_return_steps')).n);
 await tick(1000);
 control.revoked=true;
 assert.equal((await step()).code,'return-evidence-required');
 control.revoked=false;
 assert.equal((await step(b)).code,'return-evidence-required');
 control.stale=true;
 assert.equal((await step()).code,'return-obstructed');
 control.stale=false;
 assert.equal(await count(),0);
 const initial=await step();
 assert.equal(initial.phase,'street',JSON.stringify(initial));
 assert.equal((await step()).waiting,true);
 await tick(1000);
 control.blocked=true;
 assert.equal((await step()).code,'return-obstructed');
 control.blocked=false;
 assert.equal(await count(),1);
 await tick(2500);
 assert.equal((await step()).phase,'street');
 const movement=await get('SELECT body FROM npc_return_steps WHERE step=2');
 const reanchor=JSON.parse(movement.body);
 assert.equal(reanchor.action,'hold');
 assert.deepEqual(reanchor.from,reanchor.position);
 home=open();duty=createNationalDutyLifecycle({...options,home});
 await tick(1000);
 assert.equal((await step()).phase,'street');
 assert.equal(await count(),3);
 if(process.env.NATIONAL_FULL_RETURN!=='1')return;
 let done=false,waits=0;
 for(let i=0;i<3900&&!done;i++){
  await tick(1000);
  const result=await step();
  if(result.code==='return-obstructed'){waits++;continue}
  assert.ok(result.ok,JSON.stringify({i,result}));
  if(i%50===0)t.diagnostic('return tick '+i+' · '+result.phase+' · waits '+waits);
  done=result.phase==='inside';
 }
 assert.ok(done);
 const n=await count();
 assert.ok(n>=plan.length);
 assert.deepEqual(await step(),{ok:true,op:'return',phase:'inside',replayed:true});
 assert.equal(await count(),n);
 const {body}=await get('SELECT body FROM npc_return_steps ORDER BY step DESC LIMIT 1');
 assert.equal(JSON.parse(body).room,residences[0].floorKey);
 assert.equal((await get("SELECT count(*) n FROM society_receipts WHERE command='npc-meal'")).n,1);
 assert.equal((await get("SELECT count(*) n FROM society_receipts WHERE command='npc-wage' AND request_id!='legacy-wage'")).n,2);
 t.diagnostic('arrived · '+n+' durable return steps · '+waits+' blocked signals');
});
