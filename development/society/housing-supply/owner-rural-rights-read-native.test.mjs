import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {join,resolve} from 'node:path';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';
import {createOwnerRuralRightsRead,ownerRuralRightsAuthority as A,ruralRightsPath} from '../world63-owner-rural-rights-read.mjs';
assert.equal(process.env.CITY_NATIONAL,'1');
const dir=process.env.RURAL_TENURE_SHARD_DIR,raw=readFileSync(process.env.RURAL_CATALOGUE_SOURCE,'utf8'),manifestRaw=readFileSync(join(dir,'manifest.json'),'utf8'),sha=x=>createHash('sha256').update(x).digest('hex'),manifest=JSON.parse(manifestRaw),approval={verifiedPublishedMap:true,approvedManifestSha:sha(manifestRaw),sourceRawSha:sha(raw),sourceMainSha:manifest.sourceMainSha};
assert.equal(manifest.totalHomes,17298);assert.equal(manifest.shards.length,18);
const site=process.env.RURAL_MAP_SITE_DIR??resolve('site'),load=n=>import(pathToFileURL(join(site,n)).href),{expand}=await load('city2d-roam.js'),{region,simulate}=await load('city2d-region.js'),{ruralInteriorPlan}=await load('city2d-rural-interior.js'),{residentialUnits}=await load('city2d-residential-units.js');
const map=expand(region(simulate(0)),0,()=>{}),epochId='national-initial-world.formal.v2',epochAt=11,geometry={map,epochId,epochAt,worldVersion:100,worldMs:500,geometryDigest:sha('isolated exact static world fixture')};
const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_MODULE).href),mf=new Miniflare({modules:true,script:'export default {fetch(){return new Response("ok")}}',d1Databases:['DB']});
try{
 const db=await mf.getD1Database('DB'),statements=['CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT)','CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER)','CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT)','CREATE TABLE society_pop_members(epoch_id TEXT,epoch_at INTEGER,current_json TEXT)','CREATE TABLE world63_residential_unit_registration_v1(epoch_id TEXT,epoch_at INTEGER,home_id TEXT)','CREATE TABLE world63_residential_family_assignment_v1(epoch_id TEXT,epoch_at INTEGER,home_id TEXT,household_id TEXT,member_count INTEGER)',"INSERT INTO society_receipts VALUES('','national-initial-world.formal.v2','initial-national-world',0,2,11)","INSERT INTO society_world VALUES(1,100,'{\"format\":2,\"tick\":500,\"now\":500}')"];await db.batch(statements.map(x=>db.prepare(x)));
 const rows=JSON.parse(readFileSync(join(dir,manifest.shards[0].file),'utf8')),existing=rows.find(x=>x.wholeHouseFloors.length===2)||rows[0];await db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').bind('people','synthetic-owner',99,JSON.stringify({homeTitle:{home:existing.doorId+'#201'}})).run();
 const env={XILE_DB:db,XILE_OWNER_UID:'fixture-owner',WORLD63_RURAL_RIGHTS_MODE:'owner-approved-rural-rights-read-v1'},base='https://xn--fjqs1p.shop'+ruralRightsPath;let session='fixture-owner',geometryReads=0,manifestReads=0,shardReads=0,changed=false;
 const deps={approval,authorize:async()=>session,readManifest:async()=>{manifestReads++;return manifestRaw},readShard:async s=>{shardReads++;return readFileSync(join(dir,s.file),'utf8')},readGeometry:async()=>{geometryReads++;return changed?{...geometry,geometryDigest:'0'.repeat(64)}:geometry},interiorPlan:ruralInteriorPlan,residentialUnits};
 const handler=createOwnerRuralRightsRead(deps,A);assert.ok(handler);assert.equal(createOwnerRuralRightsRead(deps,Symbol()),null);
 const req=(url=base,shard='0',method='GET')=>new Request(url,{method,headers:{'X-Xile-Rural-Shard':shard}});
 assert.equal((await handler(req(),{...env,WORLD63_RURAL_RIGHTS_MODE:undefined})).status,404);
 assert.equal((await handler(req(base,'0','POST'),env)).status,405);
 assert.equal((await handler(req('https://not-authorized.example'+ruralRightsPath),env)).status,404);
 assert.equal((await handler(req(base+'?shard=0'),env)).status,404);
 session=null;assert.equal((await handler(req(),env)).status,401);session='fixture-nonowner';assert.equal((await handler(req(),env)).status,403);session='fixture-owner';assert.equal((await handler(req(base,'00'),env)).status,400);
 assert.equal(manifestReads+shardReads+geometryReads,0,'rejected requests never read map or catalogue');
 assert.equal((await handler(req(base,'18'),env)).status,400);
 const response=await handler(req(),env),result=await response.json();assert.equal(response.status,200,JSON.stringify(result));assert.equal(result.geometryVerified,1000);assert.equal(result.rightsCompleteForShard,true);assert.equal(result.tenure['preserve-existing-title'].homes,1);assert.equal(result.publicCandidatesNeedingSpecificLegalApproval,999);assert.equal(result.actualNewTitle+result.actualNewLease+result.actualNewAssignment,0);assert.equal(result.actualRentQuote,null);assert.equal(result.actualPrivateRentalListing,null);assert.ok(!JSON.stringify(result).includes(existing.doorId)&&!JSON.stringify(result).includes('synthetic-owner'));
 assert.equal(response.headers.get('Cache-Control'),'no-store');assert.equal(geometryReads,2);assert.equal(shardReads,1);assert.equal(manifestReads,1);
 const bad=createOwnerRuralRightsRead({...deps,approval:{...approval,approvedManifestSha:'0'.repeat(64)}},A);assert.equal((await bad(req(),env)).status,503);
 assert.equal((await db.prepare('SELECT count(*) n FROM society_entities').first()).n,1);
 console.log(JSON.stringify({actualNativeD1:true,actualPublishedMap:1000,protectedTitle:1,publicEligibilityOnly:999,rejectedReadBeforeAuth:true,exactOwnerGETOnly:true,wrongManifestRejected:true,redacted:true,actualNewRights:0,productionWrites:0}));
}finally{await mf.dispose()}
