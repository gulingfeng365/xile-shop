import vm from 'node:vm';
import assert from "node:assert/strict";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
let text="";
process.stdin.setEncoding("utf8");
for await (const chunk of process.stdin){text+=chunk;if(text.includes("\n__XL664_END__\n"))break;}
process.stdin.pause();
const encoded=text.split("\n__XL664_END__\n")[0].replace(/\s+/g,"");
const raw=gunzipSync(Buffer.from(encoded,"base64")).toString("utf8");
const boundary=raw.slice(0,raw.indexOf("\r\n")),expected={"pop-lifecycle-pilot-runtime.mjs":"c74c373a3909955635659e242eb1e3794d31e7b5c725e42ee78a0c1c8fdfb035","pop-named-market-runtime.mjs":"385ebef1ae9becbf3b7e5f912eff68d6734640e552c9e23468395d2d06a8baf8","pop-national-runtime.mjs":"c15034a59602231443c866a8591dafa4511a27d4b939a2ab63cc4fbff59d51ce","pop-pilot-runtime.mjs":"0c523b87806b466bb3d2266887cfeb465db5e31d1a041a83c877ab2ba3f56803","pop-retail-pilot-runtime.mjs":"bafb9515349e165291d41c397690e87177c732599d7ed5d600b0fecf584f141c","pop-service-pilot-runtime.mjs":"b75ab454bd50ba5b6de41c10469e416e1abba01686db0af837e9c45f3ed34eb5","worker.js":"e486915ac46ac84ee1eab55ca2e956c39740367dbd306bfe79e11bbc0689a7ff","pop-catalog-staffing-runtime.mjs":"1a1675838d34b998dec827d0a0d6ba6be958d26f10a8998fd1cdb30e74196bcc"},sources=new Map();
for(const p of raw.split(boundary).slice(1,-1)){
 const split=p.indexOf("\r\n\r\n"),name=/filename="([^"]+)"/.exec(p.slice(0,split))?.[1],source=p.slice(split+4,-2);assert.ok(name);assert.equal(createHash("sha256").update(source).digest("hex"),expected[name],name);sources.set(name,source)
}
assert.equal(sources.size,8);const hash=expected["worker.js"];
const modules=new Map();
const linker=(specifier,ref)=>{const name=new URL(specifier,ref.identifier).pathname.split("/").at(-1);const m=modules.get(name);assert.ok(m,"missing exact module "+name);return m};
for(const [name,source] of sources)modules.set(name,new vm.SourceTextModule(source,{identifier:"file:///exact-r522-candidate/"+name,importModuleDynamically:async(specifier,ref)=>{const m=linker(specifier,ref);if(m.status==="unlinked")await m.link(linker);if(m.status==="linked")await m.evaluate();return m}}));
const main=modules.get("worker.js");await main.link(linker);await main.evaluate();const app=main.namespace.default;
const root=resolve(process.env.FIXTURE_REPO||".");
const load=p=>import(pathToFileURL(resolve(root,p)));
const {sandbox,guest}=await load("development/society/preview.mjs");
const {create,act}=await load("development/society/model.mjs");
const {writeState}=await load("development/society/storage.mjs");
const {markets}=await load("site/city2d-employment.js");
const env=sandbox(),now=1802479753842;
Object.assign(env,{SOCIETY:"enabled",WORLD63_OWNER_ROLLOUT:"owner-approved-v1",WORLD63_HIGHWAY_TOLL:"authorized-v1",WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now,paused:false,rate:50,revision:1})}});
const {id,token}=await guest(env.db),other=await guest(env.db);
env.db.prepare("INSERT INTO society_world VALUES(1,1,?)").run(JSON.stringify({now,format:2}));
env.db.prepare("INSERT INTO society_receipts VALUES(?,?,?,?,?,?)").run("","national-initial-world.formal.v2","initial-national-world",0,2,now-1000);
const state=create(now),d=markets.find(r=>r.sector===0);
state.labour={[d.key]:[0,-5]};state.seeking={[d.id]:5};act(state,id,{type:"shop",firm:6,price:18});act(state,other.id,{type:"shop",firm:6,price:18});state.people[other.id].cid="formal-fixture-private-cid";state.people[other.id].generation=2;await env.XILE_DB.batch(writeState(env.XILE_DB,state,7));
const headers={Cookie:"__Host-xile_session="+token,"X-Xile-Map-Mode":"national-63"},api="https://fixture.invalid/api/world/world63/society";
const get=(q="",method="GET",h=headers)=>app.fetch(new Request(api+q,{method,headers:h}),env);
const checks=[];
const writes=env.db.prepare("SELECT total_changes() n").get().n;
const plain=await get();assert.equal(plain.status,200);const snapshot=await plain.json();assert.deepEqual(snapshot.highwayToll,{enabled:true,fee:2});checks.push("R520 highway projection preserved");
for(const q of ["?feed=occupation&city=0","?feed=occupation-city&city=0"]){const r=await get(q);assert.equal(r.status,200,q);checks.push(q)}
for(const feed of ["occupation-formal","occupation-population-index"]){const q="?feed="+feed;assert.equal((await get(q,"GET",{})).status,403);assert.equal((await get(q,"GET",{"X-Xile-Map-Mode":"national-63"})).status,401);assert.equal((await get(q,"POST")).status,405);assert.equal((await get(q+"&feed=occupation")).status,400)}
const q=await get("?feed=occupation-formal");assert.equal(q.status,200);const reg=(await q.json()).formalPopulationRegistry;assert.equal(reg.model.population,25000000);assert.equal(reg.formal.knownUniqueCivilIdentity,1);assert.equal(reg.formal.registeredTotal,null);assert.equal(reg.formal.actualDutyTotal,null);assert.ok(!JSON.stringify(reg).includes(other.id)&&!JSON.stringify(reg).includes("formal-fixture-private-cid"));
for(const q of ["&uid="+other.id,"&cid=formal-fixture-private-cid","&role=0","&firm=0&firm=1&role=0"])assert.equal((await get("?feed=occupation-formal"+q)).status,400);
const r=await get("?feed=occupation-population-index");assert.equal(r.status,200);const pop=(await r.json()).populationIndex;assert.equal(pop.index.population,25000000);assert.equal(pop.index.districtCount,296);assert.equal(pop.index.cityCount,63);assert.equal(pop.currentAggregate.employed+pop.currentAggregate.seeking+pop.currentAggregate.unclassified,25000000);
for(const n of [1,25000000]){const x=await get("?feed=occupation-population-index&resident="+n);assert.equal(x.status,200);const p=(await x.json()).populationIndex.resident;assert.equal(p.ordinal,n);assert.equal(p.registeredCid,null);assert.equal(p.materialized,false);assert.equal(p.current.attendance,null);assert.equal(p.initialOccupation.actualAssignment,false)}
for(const x of ["&resident=0","&resident=25000001","&resident=01","&resident=1&resident=2","&uid="+other.id,"&cid=formal-fixture-private-cid"])assert.equal((await get("?feed=occupation-population-index"+x)).status,400);
const district=pop.index.districts[0],dr=await get("?feed=occupation-population-index&district="+district.district);assert.equal(dr.status,200);assert.equal((await dr.json()).populationIndex.district.population,district.population);
assert.equal(env.db.prepare("SELECT total_changes() n").get().n,writes);env.db.close();
console.log(JSON.stringify({actualStagedMain:hash,authenticated:true,GETOnly:true,oldProjectionChecks:checks,population:pop.index.population,stableOrdinals:[1,25000000],districts:296,formalCID:reg.formal.knownUniqueCivilIdentity,actualDuty:reg.formal.actualDutyTotal,privateOtherNotExposed:true,zeroWrites:true}));process.exit(0);
