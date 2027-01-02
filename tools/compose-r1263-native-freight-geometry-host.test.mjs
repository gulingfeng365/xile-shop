// Source-only pure contract seam; mock host is a fixture and never actual map/occupancy authority.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {spawnSync} from "node:child_process";
import {composeNativeFreightGeometryDraft,helper,candidateAnchor,originalAnchor} from "./compose-r1263-native-freight-geometry-host.mjs";
const path=process.argv[2];
if(!path)throw Error("usage: node test <exact immutable original water map module>");
const raw=await readFile(path,"utf8"),candidate=composeNativeFreightGeometryDraft(raw);
assert.equal(candidate.replace(candidateAnchor,originalAnchor),raw);
assert.throws(()=>composeNativeFreightGeometryDraft(raw+"\n"));
assert.throws(()=>composeNativeFreightGeometryDraft(candidate));
for(const s of [raw,candidate]){const q=spawnSync(process.execPath,["--input-type=module","--check"],{input:s,encoding:"utf8"});assert.equal(q.status,0,q.stderr)}
const proof=JSON.parse(await readFile(new URL("../development/evidence/r1263-native-freight-pickup-geometry.json",import.meta.url),"utf8")).evidence;
export async function reviewHelperFixture(helper,proof){
 const pin={revision:proof.pin.revision,manifestDigest:proof.pin.manifestDigest},db={},g0=new WeakMap;
 const lot={...proof.door,id:proof.pin.door,district:proof.pin.district,source:{city:0,sector:8},spec:{kind:"service"},facing:"E",bays:proof.candidates.map(q=>q.rect)};
 let active=true,bad=null,count=0;
 const view={pin,districtFor:()=>bad==="wrong-directory"?"wrong":lot.district,districtAt:()=>lot.district,district:async()=>({district:lot.district,locate:()=>bad==="empty"?null:bad==="wrong-lot"?{...lot,source:{city:1,sector:8}}:bad==="change-final"&&count>0?{...lot,point:[lot.point[0]+1,lot.point[1]]}:lot})};
 const owner={pin,releaseDigest:"fixture-only",active:()=>active,open:async()=>({view})};
 g0.set(db,owner);
 const world={at:(x,y)=>{const o=proof.candidates.find(q=>q.point[0]===x&&q.point[1]===y);
 return o?{urbanCity:0,area:lot.district,x:0,y:0,rebuild:{bays:[{id:bad==="wrong-id"?"wrong":o.id,rect:o.rect,x,y,axis:bad==="wrong-axis"?0:1,dir:1,angle:Math.PI/2,length:132,width:60}]}}:
 {urbanCity:0,area:lot.district,rebuild:{bays:[]},stops:{[lot.id]:[...lot.point,lot.id,"fixture",bad==="wrong-door"?[0,0,1,1]:lot.rect]}};}};
 const F4=async()=>{count++;if(bad==="revoked")active=false;return world};
 const fn=new Function("g0","z2","F4","v1",helper+"\nreturn __g10NativeFreightGeometryForOwnerReview")(g0,(a,b)=>JSON.stringify(a)===JSON.stringify(b),F4,(s,i)=>"bay/"+encodeURIComponent(s)+"/"+i);
 const r=await fn(db,0);assert.equal(r.bays.length,6);
 assert.deepEqual(r.bays.map(b=>b.id),proof.candidates.map(b=>b.id));
 assert(r.bays.every(b=>b.occupied===null&&b.assignedTo===null));
 assert.equal(r.committable,false);assert.equal(r.formalPickup,null);assert.equal(r.legalHullVerified,false);
 assert.equal(await fn({},0),null);assert.equal(await fn(db,63),null);
 for(const k of ["wrong-directory","wrong-lot","empty","wrong-id","wrong-axis","wrong-door","change-final","revoked"]){
  bad=k;count=0;active=true;assert.equal(await fn(db,0),null,k);
 }
 return {positiveGeometryOnly:6,negative:10};
}
console.log(await reviewHelperFixture(helper,proof));
