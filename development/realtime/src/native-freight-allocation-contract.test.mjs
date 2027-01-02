// Pure static source-only tests: no D1/SQLite, no SQL execution, no game runtime.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {nativeAllocationReadiness,reviewClaimMetadata,reviewReleaseMetadata} from "./native-freight-allocation-contract.mjs";
const sql=await readFile(new URL("./native-freight-allocation-candidate.sql",import.meta.url),"utf8");
const original=await readFile(new URL("../../../database/migrations/city2d-society.sql",import.meta.url),"utf8");
const sha=s=>createHash("sha256").update(s).digest("hex");
export function staticMigrationReview(sql,original){
 assert.equal(sha(original),"09f373e65337d5d3291567a392d701ca8a3cc06dc771297cc40a904362863879");
 assert(original.includes("PRIMARY KEY(actor,request_id)")&&original.includes("PRIMARY KEY(kind,entity_id)")&&original.includes("society_conflict"));
 // Review exact artifact and explicit permanent blockers. This does not parse or execute SQL.
 assert.equal(sha(sql),"ff6fd84d0a874971c011d0034a8006e0bd1011e74c2d5159f7cf12fac98e58b6");
 assert.equal((sql.match(/CREATE TABLE /g)||[]).length,1);
 assert.equal((sql.match(/CREATE UNIQUE INDEX /g)||[]).length,3);
 assert.equal((sql.match(/CREATE TRIGGER /g)||[]).length,5);
 assert.equal((sql.match(/native_freight_original_owner_unbound/g)||[]).length,2);
 assert(!/(?:^|;|\n)\s*(?:DROP|ALTER|INSERT|UPDATE|DELETE|REPLACE)\s+(?:TABLE|INTO|FROM|society_)/im.test(sql));
 assert(sql.includes("FOREIGN KEY(actor,claim_request_id) REFERENCES society_receipts(actor,request_id)")&&sql.includes("FOREIGN KEY(actor,release_request_id) REFERENCES society_receipts(actor,request_id)"));
 assert(sql.includes("ON world63_native_freight_bay_allocation_v1(bay_id) WHERE release_request_id IS NULL")&&sql.includes("ON world63_native_freight_bay_allocation_v1(vehicle_instance_id) WHERE release_request_id IS NULL"));
 assert(sql.includes("w.version=r.version")&&sql.includes("e.revision=r.version")&&sql.includes("r.delta=0"));
}
staticMigrationReview(sql,original);
for(const changed of [sql.replace("native_freight_original_owner_unbound","owner-active"),sql.replace("WHERE release_request_id IS NULL","WHERE release_request_id IS NOT NULL"),sql.replace("r.delta=0","r.delta=1")])assert.throws(()=>staticMigrationReview(changed,original));
// Synthetic metadata only; no account, receipt, allocation or map authority generated.
const h="a".repeat(64),p={x:120,y:240,angle:Math.PI/2};
const c={actor:"fixture",claimRequestId:"fixture-claim",cid:"fixture-life",generation:1,vehicleInstanceId:"fixture-car",plate:"fixture-plate",purchased:100,model:1,city:0,tenure:"rented",tenureUntil:200,district:"fixture-district",door:"district-0-8",ordinal:1,bay:"bay/district-0-8/1",manifest:h,release:h,epochId:"fixture-epoch",epochAt:10,geometryDigest:h,occupancyGeneration:1,occupancyDigest:h,worldVersion:10,parkingRevision:1,pose:p,releaseRequestId:null};
const person={cid:c.cid,generation:c.generation,caravan:{vehicleInstanceId:c.vehicleInstanceId,plate:c.plate,purchased:c.purchased,model:c.model,city:c.city,rentedUntil:c.tenureUntil,vehicleParking:{status:"parked",kind:"depot",key:c.bay,revision:1,pose:p}}};
const receipt={actor:c.actor,requestId:c.claimRequestId,version:10,delta:0,command:JSON.stringify({type:"vehicleParking",op:"preparePickup",plate:c.plate,purchased:c.purchased})};
const geometry={source:"native-freight-geometry-only",actualGeometryRead:true,committable:false,formalPickup:null,pin:{manifestDigest:h},releaseDigest:h,district:c.district,door:{id:c.door},bays:[{id:c.bay,point:[p.x,p.y],angle:p.angle,occupied:null,assignedTo:null}]};
const x={receipt,person,entityRevision:10,worldVersion:10,activeClaims:[],geometry};
const a=reviewClaimMetadata(c,x);assert.equal(a.metadataMatches,true);assert.equal(a.committable,false);assert.equal(a.authorized,false);
assert.equal(nativeAllocationReadiness().ready,false);
const copy=v=>JSON.parse(JSON.stringify(v));
for(const mutate of [
 (c,x)=>{c.cid="wrong"},(c,x)=>{c.generation++},(c,x)=>{c.vehicleInstanceId=null},(c,x)=>{c.plate="wrong"},
 (c,x)=>{c.tenureUntil++},(c,x)=>{c.city=1},(c,x)=>{c.manifest="b".repeat(64)},(c,x)=>{c.bay="bay/other/1"},
 (c,x)=>{x.receipt.delta=1},(c,x)=>{x.entityRevision--},(c,x)=>{x.worldVersion++},
 (c,x)=>{x.activeClaims=[null]},(c,x)=>{x.activeClaims=[{...c,actor:"another"}]},(c,x)=>{x.activeClaims=[{...c,bay:"other"}]},
 (c,x)=>{x.geometry.bays[0].occupied=false},(c,x)=>{x.geometry.bays=[]},(c,x)=>{c.occupancyGeneration=0},(c,x)=>{c.occupancyDigest=null}
]){
 const y=copy(c),z=copy(x);mutate(y,z);const r=reviewClaimMetadata(y,z);assert.equal(r.metadataMatches,false);assert.equal(r.authorized,false);
}
const release={actor:c.actor,requestId:"fixture-depart",worldVersion:11,parkingRevision:2};
const rr={...receipt,requestId:release.requestId,version:11,command:JSON.stringify({type:"vehicleParking",op:"depart",plate:c.plate,purchased:c.purchased})};
const next=copy(person);next.caravan.vehicleParking={status:"driving",revision:2,pose:p};
const y={receipt:rr,person:next,entityRevision:11,worldVersion:11,existingReleaseClaims:[]};
assert.equal(reviewReleaseMetadata(c,release,y).metadataMatches,true);
assert.equal(reviewReleaseMetadata(c,release,y).authorized,false);
for(const mutate of [(c,r,x)=>{c.releaseRequestId="prior"},(c,r,x)=>{r.requestId=c.claimRequestId},(c,r,x)=>{x.receipt.delta=1},(c,r,x)=>{x.worldVersion++},(c,r,x)=>{x.person.caravan.vehicleParking.status="parked"},(c,r,x)=>{x.person.generation++},(c,r,x)=>{x.existingReleaseClaims=[{actor:c.actor,requestId:r.requestId}]}]){
 const k=copy(c),r=copy(release),x=copy(y);mutate(k,r,x);assert.equal(reviewReleaseMetadata(k,r,x).metadataMatches,false)
}
console.log("pure source review: exact schema pins, 3 artifact mutations, 18 claim negatives, 7 release negatives; positive metadata never authorized");
