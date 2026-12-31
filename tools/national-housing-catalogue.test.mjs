// The independent committed-layout store is simulated only inside this
// fixture. No production binding or population row is required or written.
import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
process.env.CITY_NATIONAL='1';
const {streetPack}=await import('./national-street-pack.mjs');
const {prepareConstruction}=await import('./national-construction-pack.mjs');
const {default:data}=await import('./national-snapshot.mjs');
const {createCitySupply}=await import('../development/society/national-life/housing-source.mjs');
const {inspectSupplyHome}=await import('../development/society/national-life/housing-geometry.mjs');
const {createHousingCatalogueReader}=await import('../development/society/national-life/housing-catalogue.mjs');
const {constructionMap}=await import('../development/society/national-life/construction-supply.js');
const {simulate,region}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {createInitializedHouseholdHousingLink,initializedHouseholdHousingAuthority:authority}=
 await import('../development/society/world63-initialized-household-housing-link.mjs');
const sha=x=>createHash('sha256').update(String(x)).digest('hex');
const dir='development/society/national-life/index',city=data.cities[0],district=city.homes.districts[0].district;
const prepared=prepareConstruction(city,streetPack(data,dir).streets[0],dir);
const supply=await createCitySupply(city,prepared),all=supply.select({district});
const base=expand(region(simulate(0)),0,()=>{}),map=constructionMap(base,[prepared.model]);
const pins={epochId:'national-initial-world.formal.v2',epochAt:11,manifestId:sha('manifest'),
 sourceIdentityRoot:sha('source'),allocationHash:sha('allocation'),baseRangePlanHash:sha('range'),appendTrancheId:sha('tranche')};
const scope={...pins,worldVersion:42,processedWorldMs:1288,baselineCity:0,originDistrict:district};
const q={...scope,requiredHomeIds:[]};
const context={...scope,verified:true,authorizesWrite:false,supplyRevision:supply.revision,layoutRevision:sha('fixture-layout-v1')};
const inspect=async(beds,offset)=>inspectSupplyHome(all,map,supply.select({district,beds}).at(offset).homeId);
const saved=u=>({door:u.door,floor:u.floor,floorKey:u.floorKey,homeId:u.homeId,district,
 settlementClass:u.settlementClass,currentLayoutPersisted:true,layoutKind:u.layoutKind,layoutSha:u.layoutSha,
 geometrySha:u.geometrySha,exclusiveScope:'floor',actualIndependentBeds:u.beds,
 nativeMarketListingExact:false,legacyMarketUnit:null});
const a=saved(await inspect(2,0)),b=saved(await inspect(2,1)),studio=saved(await inspect(1,0));
const records=[a,b];
const readCurrentMap=async()=>({...context,map});
const store=async(_env,request)=>({...context,homes:records});
const reader=(rows=records,overrides={})=>createHousingCatalogueReader({supply,readCurrentMap,
 readCommittedLayouts:async()=>({...context,homes:rows}),...overrides});

test('No catalogue promotion from plans, other districts or inconsistent commitments',async()=>{
 const read=reader();
 const result=await read({},q);
 assert.equal(result.verified,true);
 assert.equal(result.authorizesWrite,false);
 assert.equal(result.authorizesHousingRights,false);
 assert.equal(result.homes.length,2);
 for(const h of result.homes){
   assert.equal(h.actualIndependentBeds,2);
   assert.equal(h.nativeMarketListingExact,false);
   assert.equal(h.currentLayoutPersisted,true);
   assert.equal(h.liveGeometryVerified,true);
   assert.deepEqual(Object.keys(h).filter(k=>/price|estimate|person|tenure|vacan|occupant/i.test(k)),[]);
 }
 const plan=all.resolve(a.homeId);
 const geometry=await inspect(2,0);
 for(const rows of [[],[a,a],[studio],[{...studio,layoutKind:'whole-floor-family'}],[plan],[geometry],
   [{...a,actualIndependentBeds:3}],[{...a,floorKey:'road-1:2'}],[{...a,geometrySha:b.geometrySha}],
   [{...a,currentLayoutPersisted:false}],[{...a,layoutSha:sha('altered')}],[{...b,legacyMarketUnit:10}],
   [{...a,nativeMarketListingExact:true}],[{...a,district:'elsewhere'}],Array(129).fill(a)])
   assert.equal(await reader(rows)({},q),null);
 for(const change of [{requiredHomeIds:[studio.homeId]},{baselineCity:1},{originDistrict:'elsewhere'},
    {worldVersion:43},{epochAt:1},{processedWorldMs:1289},{appendTrancheId:sha('unexpected')},
    {ordinals:[1]},{person:'not allowed'},{requiredHomeIds:Array(17).fill(a.homeId)}])
   assert.equal(await read({},{...q,...change}),null);
 let calls=0;
 const moved=reader(records,{readCurrentMap:async()=>({...context,map,layoutRevision:calls++?sha('changed'):context.layoutRevision})});
 assert.equal(await moved({},q),null);
 assert.equal(calls,2);
 assert.equal(await reader(records,{readCurrentMap:async()=>({...context,map:base})})({},q),null);
 let reads=0;
 const swapped=reader(records,{readCurrentMap:async()=>({...context,map:reads++?base:map})});
 assert.equal(await swapped({},q),null,'same revision but missing realized homes on final read');
 assert.equal(reads,2);
 for(const change of [{verified:false},{supplyRevision:sha('other')},{worldVersion:43},{authorizesWrite:true}])
   assert.equal(await reader(records,{readCommittedLayouts:async()=>({...context,homes:records,...change})})({},q),null);
 assert.equal(await reader(records,{readCommittedLayouts:async()=>{throw Error('offline')}})({},q),null);
});

test('Known legacy homes must survive the original verifier without collisions or substitutions',async()=>{
 const old={...a,door:'road-1',homeId:'road-1#101',floorKey:'road-1:1',floor:1,geometrySha:sha('original'),
   legacyMarketUnit:5,nativeMarketListingExact:true,liveGeometryVerified:true};
 const known={...q,requiredHomeIds:[old.homeId,a.homeId]};
 assert.equal(await reader()({},known),null);
 const withOld=(row,changes={})=>reader(records,{readExisting:async(_env,r)=>{
   assert.deepEqual(r.requiredHomeIds,[old.homeId]);
   return {...context,homes:[row],...changes};
 }});
 const combined=await withOld(old)({},known);
 assert.equal(combined.homes.length,3);
 assert.equal(combined.homes.find(h=>h.homeId===old.homeId).legacyMarketUnit,5);
 assert.equal(await withOld({...old,homeId:b.homeId})({},known),null);
 assert.equal(await withOld({...old,liveGeometryVerified:false})({},known),null);
 assert.equal(await withOld(old,{worldVersion:99})({},known),null);
 assert.equal(await reader([a])({},{...q,requiredHomeIds:[b.homeId]}),null);
 assert.equal(await reader()({},{...q,requiredHomeIds:[a.door+'#102']}),null);
});

test('Native D1 link excludes occupied supply and can only propose a review without writes', {timeout:120000},async t=>{
 const {Miniflare}=process.env.MINIFLARE_MODULE?await import(pathToFileURL(process.env.MINIFLARE_MODULE).href):await import('miniflare');
 const mf=new Miniflare({modules:true,script:'export default { fetch(){return new Response("fixture")} }',
   d1Databases:{DB:'national-life-fixture'},d1Persist:false,host:'127.0.0.1',port:0,
   telemetry:{enabled:false},compatibilityDate:'2025-04-01'});
 t.after(async()=>mf.dispose());
 const db=await mf.getD1Database('DB'),stmt=(sql,...v)=>db.prepare(sql).bind(...v);
 const schema={
   society_receipts:'actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER',
   society_world:'singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT',
   society_entities:'kind TEXT,entity_id TEXT,revision INTEGER,body TEXT',
   society_pop_members:'epoch_id TEXT,epoch_at INTEGER,current_json TEXT',
   world63_residential_unit_registration_v1:'epoch_id TEXT,epoch_at INTEGER,home_id TEXT',
   world63_residential_family_assignment_v1:'epoch_id TEXT,epoch_at INTEGER,home_id TEXT,household_id TEXT,member_count INTEGER'
 };
 await db.batch(Object.entries(schema).map(([name,fields])=>db.prepare('CREATE TABLE '+name+'('+fields+')')));
 const hold=(id,row)=>stmt('INSERT INTO society_entities VALUES(?,?,?,?)','people',id,41,JSON.stringify(row));
 await db.batch([
   stmt('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)','',pins.epochId,'initial-national-world',0,2,pins.epochAt),
   stmt('INSERT INTO society_world VALUES(?,?,?)',1,42,JSON.stringify({format:2,tick:400,now:1288})),
   hold('existing-lease',{lease:{home:a.homeId,door:a.door,floor:a.floor,until:409}})
 ]);
 const snap=async()=>Promise.all(Object.keys(schema).map(async key=>(await db.prepare('SELECT * FROM '+key).all()).results));
 const opts={readInitializedState:async(_e,{ordinal})=>({...scope,ordinal,cid:'npc-cid-'+sha(ordinal),generation:1,
     ok:true,contract:'formal-population-simulation-state-v1',receiptId:sha('receipt'),stateHash:sha('state'),
     rightsAuthority:false,allowActivityPlanning:true,simulationState:{status:'initialized-synthetic-baseline',
       rightsAuthority:false,household:{modelReference:'example',modelSize:2,position:ordinal-1,kind:'family',
         actualHousehold:null,actualHome:null,model:true}}}),
   readVerifiedHousingCatalogue:createHousingCatalogueReader({supply,readCurrentMap,readCommittedLayouts:store}),
   readTenureIntent:async(_e,h)=>({verified:true,reference:h.reference,memberCount:h.memberCount,
     worldVersion:h.worldVersion,designOnly:true,kind:'public'})};
 const query=(overrides={})=>createInitializedHouseholdHousingLink({...opts,...overrides})(
   {XILE_DB:db},{...pins,ordinals:[1,2]},authority);
 const before=await snap(),result=await query();
 assert.equal(result.ok,true,result.code);
 assert.equal(result.matchedReviewOnly,1);
 assert.equal(result.households[0].matchCandidate.homeId,b.homeId);
 assert.equal(result.households[0].actualHome,null);
 assert.equal(result.readOnly,true);
 assert.equal(result.writes,0);
 assert.equal(result.authorizesHousingRights,false);
 assert.equal(result.authorizesPayment,false);
 assert.equal(result.actualNewLease,null);
 assert.equal(result.actualCharge,null);
 assert.equal((await query()).linkDigest,result.linkDigest);
 const rental=await query({readTenureIntent:async(...args)=>({...await opts.readTenureIntent(...args),kind:'rent'})});
 assert.equal(rental.matchedReviewOnly,0,'a plan cannot create a private listing');
 assert.deepEqual(await snap(),before);
 await hold('existing-title',{homeTitle:{home:b.homeId,door:b.door,floor:b.floor}}).run();
 const protectedState=await snap();
 assert.equal((await query()).matchedReviewOnly,0);
 assert.deepEqual(await snap(),protectedState);
});
