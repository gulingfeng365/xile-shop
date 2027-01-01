import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {assemblyFixture,applyFixtureStatements,regional} from './world63-family-mobility-nationwide-fixture.mjs';
import {prepareFamilyAssembly,verifyFamilyInstallation,familySchemaReview} from './world63-family-mobility-assembly.mjs';
import {describeGeneratedAdmissionApproval,activateGeneratedAdmission,generatedAdmissionAuthority} from './world63-pop-formal-generated-admission.mjs';
import {commitFormalC38AllocationApproval,c38AllocationApprovalAuthority} from './world63-c38-formal-allocation-owner.mjs';
import {bridgeHash,bridgeManifestBytes} from './world63-c38-identity-bridge.mjs';
import {C38_CATALOG_MANIFEST} from './world63-c38-origin-identity-read.mjs';
import {dispatchFixture} from './world63-family-mobility-dispatch-fixture.mjs';
import {readFormalSceneTopology,formalMotionContextAuthority} from './world63-pop-formal-local-scene-feed.mjs';
import {familyStreetSpaces} from './world63-family-mobility-spaces.mjs';
import {anchors} from '../../site/city2d-grid.js';
import {shiftMs} from '../../site/city2d-jobs.js';
import {formalDistrictAtScene} from './world63-pop-formal-local-scene.mjs';
import {quoteCar} from '../../site/city2d-fleet.js';
import {readAuthority} from './authority-read.mjs';
import {readFormalMotionContext} from './world63-pop-formal-local-scene-feed.mjs';
import {initializeFormalPlayerMotion,stepFormalPlayerMotion,formalMotionEncounterAuthority} from './world63-formal-motion-encounter.mjs';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import societyOwner from './worker.mjs';
import {legalRegisteredPark} from './world63-vehicle-parking.mjs';
import {readFamily} from './world63-family-mobility-roster.mjs';
import {readPostedDealerSale} from './world63-family-dealer-formal-bridge.mjs';
import {approveFamilyPurchase,withdrawFamilyOrder,familyMarketOffice} from './world63-family-mobility-market.mjs';
import {recordFamilyRight,familyLicenceOffice,familyParkingOffice} from './world63-family-mobility-rights.mjs';
import {resolveGeneratedPopulation,populationIndexInfo} from './world63-pop-generated-index.mjs';
import {formalPopDurableAuthority,formalPopAdmissionProofDescriptor,formalPopEventProofDescriptor,materializeFormalPopMember,appendFormalPopEvent} from './world63-pop-formal-durable.mjs';
import {familyConsentScope} from './world63-family-mobility-player-consent.mjs';
import {actualFamilyCashOfferReader,openNativeFamilyCashConsentMount,nativeFamilyCashConsentAuthority as auth} from './world63-family-native-cash-consent-mount.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),hex=x=>Buffer.from(x).toString('hex'),day=86400000;
const mode='owner-approved-family-cash-application-v1';
test('actual signed original C38, native household, bank ledger, driver/parking receipts and dealer catalogue support explicit cash application and physically gated original checkout',async t=>{
 assert.equal(regional,true);
 const {e,base}=await assemblyFixture(t,[0],{nativeAllocation:true}),{db,XILE_DB:store}=e;
 const {epochId,epochAt,worldVersion,worldMs:originalMs}=base.head(),operatorUid='fixture-cash-reviewer';
 db.prepare("INSERT INTO users VALUES(?,?,'','',0,'')").run(operatorUid,operatorUid);
 const request={epochId,epochAt,operatorUid,worldVersion,approvalId:'fixture-cash-admission'};
 const decision=await describeGeneratedAdmissionApproval(store,request,generatedAdmissionAuthority);assert.equal(decision?.generated,600000);
 const {planHash,planJson}=decision;db.prepare('INSERT INTO society_pop_generated_approvals VALUES(?,?,?,?,?,?,?,?,0)').run(epochId,epochAt,request.approvalId,operatorUid,worldVersion,planJson,planHash,sha('fixture-cash-sweep'));
 assert.equal((await activateGeneratedAdmission(store,{...request,planHash},generatedAdmissionAuthority)).ok,true);
 const allocation=JSON.parse(readFileSync(new URL('./world63-c38-allocation-proposal-R530.json',import.meta.url),'utf8'));
 const archive={active:true,verified:true,permanent:true,scope:'nationwide-referendum-only',namespace:'political-cid',population:25000000,registered:19176433,
  manifest:sha('fixture-cash-archive'),identityRoot:sha('fixture-cash-source-root'),catalogManifest:C38_CATALOG_MANIFEST,cutoffWorldMs:epochAt};
 const keys=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']),pub=await crypto.subtle.exportKey('raw',keys.publicKey),publicKeyRawHex=hex(pub),ownerKeyId='formal-c38-allocation-v1-'+sha(Buffer.from(pub)).slice(0,32);
 const manifest={domain:'formal-c38-population-allocation-v1',scope:'identity-alias-only',sourceArchiveManifest:archive.manifest,sourceIdentityRoot:archive.identityRoot,sourceCatalogManifest:archive.catalogManifest,
  sourceCutoffWorldMs:archive.cutoffWorldMs,epochId,epochAt,rangePlanHash:planHash,allocationHash:await bridgeHash(allocation),population:25000000,admitted:600000,
  geography:'new-authorized-world63-assignment-not-historical-voting-geography',ownerKeyId,approvalId:'fixture-cash-c38-review',issuedAt:Date.now()-1000};
 const signature=hex(await crypto.subtle.sign('Ed25519',keys.privateKey,bridgeManifestBytes(manifest)));
 assert.equal((await commitFormalC38AllocationApproval(store,{manifest,signature,allocation,publicKeyRawHex,operatorUid,approvedWorldVersion:worldVersion,nowMs:Date.now(),readVerifiedArchive:async()=>archive},c38AllocationApprovalAuthority)).ok,true);
 const {manifest_id:manifestId}=db.prepare('SELECT manifest_id FROM world63_c38_allocation_manifest').get();
 const plan=await prepareFamilyAssembly(store,familySchemaReview);assert.equal(plan.ok,true,plan.code);await applyFixtureStatements(store,db,plan.statements);assert.equal(await verifyFamilyInstallation(store,plan.expected,familySchemaReview),true);
 const {env}=dispatchFixture(store);
 env.WORLD63_C38_ALIAS_SCOPE=JSON.stringify({manifestId,ownerKeyId,publicKeyRawHex});env.C38_FORMAL_ORIGIN={readArchiveReceipt:()=>archive,readIdentity:()=>{throw Error('no historical lookup')}};
 env.WORLD63_FAMILY_CONSENT_ROLLOUT='owner-approved-family-consent-v1';env.WORLD63_FAMILY_CASH_APPLICATION=mode;
 const uid='fixture-cash-player',cid='fixture-cash-cid',generation=1,ordinal=populationIndexInfo().districts[0].ordinalLast,householdId='fixture-cash-household';
 db.prepare("INSERT INTO users VALUES(?,?,'','',0,'')").run(uid,uid);
 db.prepare("INSERT INTO bank_accounts(user_id,deposit,card_token,frozen,created_at) VALUES(?,?,?,0,'')").run(uid,500000,'fixture-cash-card');
 db.prepare("INSERT INTO society_entities(kind,entity_id,revision,body) VALUES('people',?,?,?)").run(uid,worldVersion,JSON.stringify({cid,generation,bag:{},energy:70,caravan:null,firm:null,role:null,xp:{},suspended:false}));
 const token=crypto.randomUUID();db.prepare("INSERT INTO sessions VALUES(?,?,'2099-12-01','')").run(sha(token),uid);
 const populationReference=resolveGeneratedPopulation(ordinal,{epochId,epochAt}).populationReference;
 const subject={epochId,epochAt,ordinal,cid,generation,populationReference,worldVersion};
 const proof=p=>{assert.ok(p);db.prepare('INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain) VALUES(?,?,?,?,?,?,?,?,?,?,?)')
  .run(p.epochId,p.epochAt,p.proofId,p.kind,p.ordinal,p.cid,p.generation,p.expectedRevision,p.worldVersion,p.payloadHash,p.authorityDomain)};
 const admission={...subject,sourceKind:'player',sourceKey:uid,sourceRevision:worldVersion,proofId:'fixture-cash-admit-proof',requestId:'fixture-cash-admit'};
 proof(await formalPopAdmissionProofDescriptor(admission,formalPopDurableAuthority));
 assert.equal((await materializeFormalPopMember(store,admission,formalPopDurableAuthority)).ok,true);
 let rev=1;
 const event=async(type,data)=>{const q={...subject,type,data,worldMs:originalMs,expectedRevision:rev,proofId:'fixture-cash-civil-proof-'+rev,requestId:'fixture-cash-civil-'+rev};proof(await formalPopEventProofDescriptor(q,formalPopDurableAuthority));assert.equal((await appendFormalPopEvent(store,q,formalPopDurableAuthority)).ok,true);rev++};
 await event('life-state',{lifeState:'active',age:30});await event('household',{householdId});
 const from=epochAt+120*day,closedAt=from+30*day,now=closedAt+day;assert.ok(from>originalMs);
 const tick=async(ms,actor='',command='tick',delta=0)=>{
  const ver=db.prepare('SELECT version FROM society_world').get().version;
  await store.batch([store.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(actor,'fixture-cash-tick-'+ms,command,delta,ver+1,ms),
   store.prepare("UPDATE society_world SET version=version+1,body=json_set(body,'$.now',?,'$.tick',?) WHERE version=?").bind(ms,Math.floor(ms/shiftMs),ver)]);
 };
 // Explicit isolated fixture wage receipt through original society bank trigger.
 // No claim about actual historical wages or route/qualification of a player.
 await tick(from+day,uid,JSON.stringify({type:'pay'}),80000);
 await tick(now);
 const ver=db.prepare('SELECT version FROM society_world').get().version;
 const pin={epochId,epochAt,manifestId,householdId,worldVersion:ver,worldMs:now};
 const topology=await readFormalSceneTopology(env,pin,formalMotionContextAuthority);assert.ok(topology);
 const family=await readFamily(store,pin),member=family?.members[0];assert.equal(member?.sourceKey,uid);
 const [i,j]=anchors[0];const space=familyStreetSpaces(topology.map,{city:0,model:1,i,j,rings:12}).find(s=>legalRegisteredPark(topology.map,{city:0,model:1},s.pose)?.kind==='marked-street'&&populationIndexInfo().districts.some(d=>d.city===0&&d.district===formalDistrictAtScene(s.pose.x,s.pose.y)));assert.ok(space);
 const bayKey=legalRegisteredPark(topology.map,{city:0,model:1},space.pose).key,until=now+day;
 const issue=(evidence,extra={})=>({...member,verified:true,op:'issue',prior:null,evidence,until,...extra});
 await recordFamilyRight(store,pin,issue('fixture-cash-licence'),familyLicenceOffice);
 await recordFamilyRight(store,{...pin,map:topology.map},issue('fixture-cash-parking',{city:0,model:1,pose:space.pose,monthlyCost:0}),familyParkingOffice);
 const owners={
  readBudgetPolicy:async(_,q)=>({...q,verified:true,receipt:'fixture-cash-budget',approved:true,coverageComplete:true,externalCoverageVerified:true,from,closedAt,cashLimit:120000,protectedReserve:5000,monthlyEssential:2000,monthlyFleetCost:0}),
  readTravelCoverage:async(_,q)=>({...q,verified:true,receipt:'fixture-cash-travel',futureScheduleVerified:true,alternativeCoverageVerified:true,slot:'work',serviceRef:'fixture-cash-shifts',requiredTrips:30,tripsCoveredByCurrentFleet:0,tripsCoveredByAlternatives:4,monthlyAlternativeCost:240}),
  readOperatingOffer:async(_,q)=>({...q,verified:true,receipt:'fixture-cash-operating',operatingCostsVerified:true,approval:'fixture-cash-approval',city:0,model:1,driverOrdinal:ordinal,monthlyFuel:120,serviceVisitsPerYear:1,maxPrice:quoteCar(1).total,until,bayKey,operatingEstimateRef:'fixture-cash-fuel',payment:'cash'})
 };
 const site={fetch:()=>new Response('original-page',{headers:{'Content-Type':'text/html','Content-Security-Policy':"default-src 'none'; connect-src 'self' https://isolated.invalid/api/world/world63/society"}})};
 assert.equal(await openNativeFamilyCashConsentMount(env,{site,installation:plan.expected},auth),null);
 assert.equal(await openNativeFamilyCashConsentMount({...env,WORLD63_FAMILY_CASH_APPLICATION:'off'},{site,installation:plan.expected,owners},auth),null);
 const mount=await openNativeFamilyCashConsentMount(env,{site,installation:plan.expected,owners},auth);assert.ok(mount);assert.equal(mount.applicationOnly,true);assert.equal(mount.purchaseEnabled,false);
 const identity={subject:{...pin,uid,cid,generation,ordinal,revision:member.revision,stateHash:member.stateHash,topologyHash:topology.topologyHash},motion:{clockRunning:true,processedMs:now,topologyHash:topology.topologyHash}};
 const scope=familyConsentScope(identity,manifestId),reader=actualFamilyCashOfferReader(owners,auth);
 const native=await reader(env,scope,identity);assert.equal(native?.stockKind,'catalog-order');assert.equal(native?.payment,'cash');
 assert.equal(native?.consent,false);assert.equal(native?.personalConfirmation,false);
 assert.equal(await reader(env,{...scope,sourceKind:'generated-npc'},identity),null);
 assert.equal(await reader(env,{...scope,modelSlot:1},identity),null);
 assert.equal(await actualFamilyCashOfferReader({...owners,readBudgetPolicy:async()=>null},auth)(env,scope,identity),null);
 const before=db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(uid).deposit;
 const count=()=>db.prepare('SELECT count(*) n FROM world63_family_market_v1').get().n;
 const origin='https://isolated.invalid',root='/api/world/world63/society/family-vehicles';
 const call=(path,body,other={})=>mount.worker.fetch(new Request(origin+root+path,{headers:{cookie:'__Host-xile_session='+token,'X-Xile-Map-Mode':'national-63',...(body?{origin,'Content-Type':'application/json'}:{}),...other},...(body?{method:'POST',body:JSON.stringify(body)}:{})}),env);
 assert.equal((await call('/application',undefined,{cookie:''})).status,401);
 const publicOffer=await (await call('/application')).json();assert.equal(publicOffer.ready,true);assert.equal(publicOffer.application.payment,'cash');assert.equal(count(),0);
 const wrong=await call('/application',{actionRef:publicOffer.application.actionRef,price:1});assert.equal(wrong.status,400);assert.equal(count(),0);
 const denied=await call('/application',{actionRef:publicOffer.application.actionRef},{origin:'https://wrong.invalid'});assert.equal(denied.status,403);assert.equal(count(),0);
 const accept=await call('/application',{actionRef:publicOffer.application.actionRef});assert.equal(accept.status,200);assert.equal((await accept.json()).applicationRecorded,true);assert.equal(count(),1);
 const replay=await call('/application',{actionRef:publicOffer.application.actionRef});assert.equal(replay.status,200);assert.equal((await replay.json()).replayed,true);assert.equal(count(),1);
 assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(uid).deposit,before);
 assert.equal(db.prepare("SELECT json_type(body,'$.caravan') as t FROM society_entities WHERE kind='people' AND entity_id=?").get(uid).t,'null');
 assert.equal(db.prepare('SELECT count(*) n FROM world63_family_vehicle_checkout_v1').get().n,0);
 // The separate cash checkout is closed until its own owner opt-in. It
 // reuses the original finance owner's cash CAS, never its bank-debt branch.
 assert.equal((await call('/finance')).status,404);
 env.WORLD63_FAMILY_CASH_CHECKOUT='owner-approved-family-cash-checkout-v1';
 let revokeAfter=0,commitChecks=0;
 const authorizeIdentity=async(current,identity)=>{
  // Only the originating POST carries readAtConfirmation. Ignore the
  // separate motion identity if a stationary hold was needed.
  if(commitChecks&&identity.readAtConfirmation&&--commitChecks===0)current.WORLD63_FAMILY_CASH_CHECKOUT='off';
  if(revokeAfter>0&&--revokeAfter===0)current.WORLD63_FAMILY_CASH_CHECKOUT='off';
  return true;
 };
 const checkoutMount=await openNativeFamilyCashConsentMount(env,{site,installation:plan.expected,owners,authorizeIdentity},auth);assert.ok(checkoutMount?.checkoutMounted);
 assert.equal(checkoutMount.financeEnabled,false);
 const finance=(body,other={})=>checkoutMount.worker.fetch(new Request(origin+root+'/finance',{headers:{cookie:'__Host-xile_session='+token,'X-Xile-Map-Mode':'national-63',...(body?{origin,'Content-Type':'application/json'}:{}),...other},...(body?{method:'POST',body:JSON.stringify(body)}:{})}),env);
 const p=await checkoutMount.worker.fetch(new Request(origin+'/open-world'),env);assert.ok(p.headers.get('Content-Security-Policy').includes(root+'/finance'));
 assert.equal((await finance(undefined,{cookie:''})).status,401);
 // An isolated bank-funded predecessor from the original market is not a
 // cash offer: no loan, repayment, or stale financed action is exposed.
 const funded={...native,approval:'fixture-bank-only',consent:true,finance:{kind:'bank',principal:100,weeks:4,maximumInterest:10,holdTitle:true,consent:true}};
 await approveFamilyPurchase(store,pin,funded,familyMarketOffice);
 assert.equal((await (await finance()).json()).offer,null);
 assert.equal((await finance({actionRef:'f'.repeat(64)})).status,409);
 const withdrawn=await withdrawFamilyOrder(store,{...pin,uid,ordinal,cid,generation,revision:member.revision,stateHash:member.stateHash,sourceKind:'player'},
  {approval:funded.approval,evidence:'fixture-bank-withdrawal'},familyMarketOffice);assert.equal(withdrawn.replayed,false);
 const absentFoot=(await (await finance()).json()).offer;
 const beforeFoot=await finance({actionRef:absentFoot?.actionRef??'e'.repeat(64)});
 assert.equal(beforeFoot.status,409);assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(uid).deposit,before);
 assert.equal(db.prepare('SELECT count(*) n FROM world63_family_vehicle_checkout_v1').get().n,0);
 const delivery=chooseRegisteredDepotBay(topology.map,{city:0,model:1}).pickup,door=[Math.round(delivery.door.x),Math.round(delivery.door.y)];
 const motion=async()=>{const a=await readAuthority(env,uid);return readFormalMotionContext(env,uid,a,formalMotionContextAuthority)};
 const m0=await motion();assert.ok(m0);
 // Authorized isolated test start at the actual dealer's original door.
 // This is not a claim that a real user travelled to the dealership.
 const startReq=crypto.randomUUID();
 const start=await initializeFormalPlayerMotion(env,{uid,requestId:startReq},m0,{readApprovedAnchor:q=>({...q,topologyHash:m0.topologyHash,kind:'approved-test-anchor',position:door,receiptId:crypto.randomUUID()})},formalMotionEncounterAuthority);
 assert.ok(start.ok,start.code);
 async function fresh(){
  const q=await motion(),row=db.prepare('SELECT seq FROM world63_formal_motion_heads WHERE subject_key=?').get(uid);
  const hold=await stepFormalPlayerMotion(env,uid,{requestId:crypto.randomUUID(),expectedSeq:row.seq,direction:'hold'},q,formalMotionEncounterAuthority);
  assert.equal(hold.ok,true,hold.code);
  const observed=await societyOwner.fetch(new Request(origin+'/api/world/society/presence',{method:'POST',headers:{origin,'Content-Type':'application/json',cookie:'__Host-xile_session='+token},body:JSON.stringify({room:'street',x:door[0],y:door[1],vehicle:false})}),env);
  assert.equal(observed.status,200,await observed.text());
 }
 await fresh();
 let cashOffer=await finance();assert.equal(cashOffer.status,200);let offer=(await cashOffer.json()).offer;
 assert.ok(offer,'verified cash offer unavailable');assert.equal(offer.total,quoteCar(1).total);assert.equal(offer.loan??null,null);
 assert.equal((await finance({actionRef:offer.actionRef,price:1})).status,400);
 assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(uid).deposit,before);
 await fresh();cashOffer=await finance();assert.equal(cashOffer.status,200);offer=(await cashOffer.json()).offer;assert.ok(offer);
 const checkoutFlag=env.WORLD63_FAMILY_CASH_CHECKOUT;
 for(const flag of ['WORLD63_OWNER_ROLLOUT','WORLD63_FAMILY_CONSENT_ROLLOUT','WORLD63_FAMILY_CASH_APPLICATION']){
  const value=env[flag];env[flag]='off';
  try{assert.equal((await finance({actionRef:offer.actionRef})).status,404)}finally{env[flag]=value}
 }
 // Revoke at the final GET check, then after authenticating a valid POST.
 revokeAfter=2;
 try{assert.equal((await finance()).status,403)}finally{env.WORLD63_FAMILY_CASH_CHECKOUT=checkoutFlag}
 assert.equal(revokeAfter,0);
 const {withdrawal}=await (await finance()).json();
 for(const actionRef of [withdrawal.actionRef,offer.actionRef]){
  await fresh();
  // Pass the preflight, revoke only at the final write check.
  commitChecks=2;
  try{assert.equal((await finance({actionRef})).status,409)}finally{env.WORLD63_FAMILY_CASH_CHECKOUT=checkoutFlag}
  assert.equal(commitChecks,0);
  assert.equal(db.prepare("SELECT count(*) n FROM world63_family_market_cancel_v1 WHERE approval='fixture-cash-approval'").get().n,0);
 }
 assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(uid).deposit,before);
 assert.equal(db.prepare('SELECT count(*) n FROM world63_family_stock_sales_v1').get().n,0);
 await fresh();offer=(await (await finance()).json()).offer;assert.ok(offer);
 const settlement=await finance({actionRef:offer.actionRef});assert.equal(settlement.status,200,await settlement.clone().text());assert.equal((await settlement.json()).ok,true);
 assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(uid).deposit,before-offer.total);
 const title=JSON.parse(db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(uid).body).caravan;
 assert.equal(title.model,1);assert.equal(title.vehicleParking.status,'parked');assert.equal(title.vehicleParking.key,delivery.key);assert.ok(title.vehicleInstanceId);
 const receipt=db.prepare('SELECT request_id,delta,command FROM society_receipts WHERE actor=? AND request_id=?').get(uid,'family-order-'+offer.actionRef);
 assert.equal(receipt.delta,-offer.total);assert.equal(JSON.parse(receipt.command).order.type,'registerCar');
 assert.equal(db.prepare('SELECT count(*) n FROM world63_family_vehicle_checkout_v1').get().n,1);
 assert.equal(db.prepare('SELECT count(*) n FROM world63_family_stock_sales_v1').get().n,1);
 assert.equal(db.prepare('SELECT count(*) n FROM bank_loans WHERE user_id=?').get(uid).n,0);
 const postScope={...scope,worldVersion:db.prepare('SELECT version FROM society_world').get().version};
 const posted=await readPostedDealerSale(store,postScope,'fixture-cash-approval');
 assert.equal(posted?.vehicleId,title.vehicleInstanceId);assert.equal(posted?.price,offer.total);
 assert.equal(posted?.paidAtSale,offer.total);assert.equal(posted?.financed,0);
 assert.equal(await readPostedDealerSale(store,{...postScope,uid:'wrong-user'},'fixture-cash-approval'),null);
 assert.equal(await readPostedDealerSale(store,{...postScope,worldVersion:scope.worldVersion},'fixture-cash-approval'),null);
 // Distort only the read projection. Never update an immutable sale.
 for(const key of ['city','model']){
  let corrupt=true,changes=0;
  const wrapped=new Proxy({},{get(_,prop){
   const target=store;
   if(prop==='prepare')return sql=>{
    const stmt=target.prepare(sql);
    if(!corrupt||!sql.includes('s.stock_ref,g.principal'))return stmt;
    return {bind(...args){return {async first(){
     const row=await stmt.bind(...args).first(),command=JSON.parse(row.command);
     command.order[key]++;changes++;
     return {...row,command:JSON.stringify(command)};
    }}}};
   };
   const v=target[prop];return typeof v==='function'?v.bind(target):v;
  }});
  const other={...env,XILE_DB:wrapped};
  const check=await openNativeFamilyCashConsentMount(other,{site,installation:plan.expected,owners},auth);
  assert.ok(check?.checkoutMounted);
  const retry=()=>check.worker.fetch(new Request(origin+root+'/finance',{method:'POST',
   headers:{origin,cookie:'__Host-xile_session='+token,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json'},
   body:JSON.stringify({actionRef:offer.actionRef})}),other);
  assert.equal((await retry()).status,409);assert.equal(changes,1);
  corrupt=false;
  const control=await retry();assert.equal(control.status,200);assert.equal((await control.json()).replayed,true);
 }
 revokeAfter=2;
 try{assert.equal((await finance({actionRef:offer.actionRef})).status,409)}finally{env.WORLD63_FAMILY_CASH_CHECKOUT=checkoutFlag}
 assert.equal(revokeAfter,0);
 const replayCash=await finance({actionRef:offer.actionRef});assert.equal(replayCash.status,200);assert.equal((await replayCash.json()).replayed,true);
 assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(uid).deposit,before-offer.total);
 const after=await finance();assert.equal(after.status,200);assert.equal((await after.json()).offer,null);
 const off=await checkoutMount.worker.fetch(new Request(origin+root+'/finance',{headers:{cookie:'__Host-xile_session='+token,'X-Xile-Map-Mode':'national-63'}}),{...env,WORLD63_FAMILY_CASH_CHECKOUT:'off'});
 assert.equal(off.status,404);
 const disabled=await mount.worker.fetch(new Request(origin+root+'/application',{headers:{'X-Xile-Map-Mode':'national-63'}}),{...env,WORLD63_FAMILY_CASH_APPLICATION:'disabled'});assert.equal(disabled.status,404);
});
