import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join,resolve,posix} from 'node:path';import {fileURLToPath,pathToFileURL} from 'node:url';
import {prepareNationalD1Seed,bootstrapPermit} from './world63-pop-national-d1.mjs';
const {Miniflare}=process.env.MINIFLARE_PACKAGE?await import(pathToFileURL(process.env.MINIFLARE_PACKAGE).href):await import('miniflare');
const runtime=process.env.NATIONAL_RUNTIME;
const root=fileURLToPath(new URL('../../',import.meta.url)),entry='development/society/world63-pop-national-gateway.mjs';
const schema=readFileSync(resolve(root,'development/society/world63-pop-national-d1.sql'),'utf8').split(/^-- statement\s*$/m).map(s=>s.trim()).filter(Boolean);
function modules(){
 if(runtime)return [{path:entry,type:'ESModule',contents:readFileSync(runtime,'utf8')}];
 const m=new Map();function add(path){
  if(m.has(path))return;const contents=readFileSync(resolve(root,path.split(/[?#]/,1)[0]),'utf8');m.set(path,{path,type:'ESModule',contents});
  for(const x of contents.matchAll(/(?:\bimport\s+(?:[^'";]*?\bfrom\s*)?|\bexport\s+[^'";]*?\bfrom\s*)['"]([^'"]+)['"]/g)){if(!x[1].startsWith('.'))throw Error('unexpected non-Worker import '+x[1]);add(posix.normalize(posix.join(posix.dirname(path),x[1])))}
 }add(entry);return [...m.values()];
}
test('native persisted D1 and Worker protected endpoint: full nation two years, concurrency, restart, replay, account isolation',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'national-d1-')),seed=prepareNationalD1Seed(bootstrapPermit);let mf;
 t.after(async()=>{await mf?.dispose();rmSync(dir,{recursive:true,force:true})});
 const auth='authorized-qa';
 const options={modules:[{path:'main.mjs',type:'ESModule',contents:`globalThis.process={env:{CITY_NATIONAL:'1'}};export default {async fetch(r,e){const {fetchNationalPopulationPilot}=await import('./${entry}');return fetchNationalPopulationPilot(r,e,()=>r.headers.get('x-fixture-uid'))}}`},...modules()],compatibilityDate:'2025-04-01',
 d1Databases:{POP_NATIONAL_DB:'national-isolated',XILE_DB:'unrelated-live-fixture'},d1Persist:dir,bindings:{WORLD63_POP_NATIONAL_UID:auth,WORLD63_POP_NATIONAL_ACTIVE:'isolated-national-pop-v1',WORLD63_POP_NATIONAL_ID:'world63-national-pop-v1',WORLD63_POP_NATIONAL_EPOCH:'synthetic.pop.national.v2'}};
 // Support native Miniflare v4 and v5 configurations. Both use dedicated,
 // temporary persisted D1 instances; no remote service binding.
 const modern={resourcePersistencePath:dir,telemetry:{enabled:false},workers:[{config:{name:'national-fixture',compatibilityDate:options.compatibilityDate,
  manifest:{mainModule:'main.mjs',modules:Object.fromEntries(options.modules.map(m=>[m.path,{type:'esm',contents:m.contents}]))},
  env:{...Object.fromEntries(Object.entries(options.bindings).map(([k,value])=>[k,{type:'text',value}])),
   POP_NATIONAL_DB:{type:'d1',id:'11111111-1111-4111-8111-111111111111',dev:{remote:false}},
   XILE_DB:{type:'d1',id:'22222222-2222-4222-8222-222222222222',dev:{remote:false}}}}}]};
 let isModern=false;
 const open=async()=>{try{mf=new Miniflare(options)}catch(e){if(!String(e?.message).includes('option')&&!String(e?.cause??'').includes('workers')&&e?.code!=='ERR_VALIDATION')throw e;mf=new Miniflare(modern);isModern=true}
 return isModern?mf.getD1Database('POP_NATIONAL_DB','national-fixture'):mf.getD1Database('POP_NATIONAL_DB')};
 let db=await open();
 for(const sql of schema)await db.prepare(sql).run();
 await db.prepare('INSERT INTO nb_meta VALUES(1,?,?,0,0,0,296,?)').bind(options.bindings.WORLD63_POP_NATIONAL_ID,seed.epoch,JSON.stringify(seed.manifest)).run();
 for(let i=0;i<296;i+=8)await db.batch(seed.shards.slice(i,i+8).map((d,j)=>db.prepare('INSERT INTO nb_district VALUES(?,?,?,?,?,?,?)').bind(i+j,d.city,d.districtId,0,0,JSON.stringify(d.state),JSON.stringify({population:d.state.career.groups[0].population,counts:d.state.career.groups[0].counts,cohorts:d.state.career.cohorts.length}))));
 await db.prepare('UPDATE nb_meta SET ready=1 WHERE (SELECT count(*) FROM nb_district)=296').run();
 const call=(path='/api',body=null,user=auth,origin='http://pilot.test')=>mf.dispatchFetch('http://pilot.test/occupation-national-pilot'+path,{method:body?'POST':'GET',headers:{'x-fixture-uid':user,origin,'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
 const get=async()=>{const r=await call();const d=await r.json();assert.equal(r.status,200,JSON.stringify(d));return d};
 const post=async q=>{const r=await call('/api',q);return {status:r.status,body:await r.json()}};
 assert.equal((await call('/api',null,'wrong')).status,404);assert.equal((await call('',null,'wrong')).status,404);
 assert.match(await (await call('')).text(),/全国人口与职业模拟/);
 const start={id:'year-one',op:'start',expectedRevision:0};
 assert.equal((await call('/api',start,auth,'https://untrusted.test')).status,403);
 assert.equal((await post({...start,clientClock:1})).status,409);
 console.log(JSON.stringify((await db.prepare('SELECT name,type FROM sqlite_master').all()).results));assert.equal((await get()).population,25000000);
 assert.equal((await post(start)).body.ok,true);
 assert.equal((await post(start)).body.replay,true);
 let rev=1,totals={ageCohorts:0,graduates:0,laborEntry:0,retirees:0,modeledHires:0};
 const step={id:'racing-a',op:'step',expectedRevision:rev},other={...step,id:'racing-b'};
 const races=await Promise.all([post(step),post(other)]);assert.equal(races.filter(x=>x.body.ok).length,1);
 const r=races.find(x=>x.body.ok).body.receipt;rev++;
 for(const k of Object.keys(totals))totals[k]+=r[k]??0;
 for(let i=1;i<296;i++){
  let p=await post({id:'district-'+i,op:'step',expectedRevision:rev});assert.equal(p.body.ok,true,JSON.stringify(p.body));rev++;
  for(const k of Object.keys(totals))totals[k]+=p.body.receipt[k]??0;
  if(i===99){await mf.dispose();db=await open();const h=await get();assert.equal(h.completedDistricts,100);assert.equal(h.revision,rev);assert.equal(h.education.coverageDistricts,100);assert.equal(h.education.complete,false)}
 }
 const first=await get();assert.equal(first.complete,true);assert.equal(first.population,25000000);assert.equal(totals.ageCohorts,seed.manifest.cohortCount);assert.ok(totals.modeledHires>0);assert.equal(first.education.coverageDistricts,296);assert.equal(first.education.complete,true);
 assert.equal((await post({id:'year-two',op:'start',expectedRevision:rev++})).body.ok,true);
 const blank=await get();assert.equal(blank.education.year,2);assert.equal(blank.education.coverageDistricts,0);assert.equal(blank.education.counts,null);
 const y2={ageCohorts:0,graduates:0,laborEntry:0,retirees:0,modeledHires:0,modeledTransfers:0},educationStats={schoolEnrolled:0,trainingCompleted:0,experienceCredits:0};
 for(let i=0;i<296;i++){
  const p=await post({id:'y2-'+i,op:'step',expectedRevision:rev++});assert.equal(p.body.ok,true,JSON.stringify(p.body));
  for(const k of Object.keys(y2))y2[k]+=p.body.receipt[k]??0;
  assert.equal(p.body.receipt.educationPolicy,'synthetic-national-learning-v2');for(const k of Object.keys(educationStats))educationStats[k]+=p.body.receipt.learning[k];
 }
 const second=await get();assert.equal(second.complete,true);assert.equal(second.population,25000000);assert.equal(second.year,2);assert.ok(y2.graduates>0);assert.ok(y2.retirees>0);assert.ok(educationStats.schoolEnrolled>2000000&&educationStats.trainingCompleted>0&&educationStats.experienceCredits>10000000);assert.equal(second.education.complete,true);
 // Existing old-version start receipt can resume with no mixed policy.
 await db.prepare('INSERT INTO nb_event VALUES(?,?,?,?,?,?,?,?,?)').bind('legacy-start-fixture',rev,'start',2,296,-1,'{}','{}',JSON.stringify({year:3,revision:rev+1,completedDistricts:0})).run();rev++;
 const old=await post({id:'legacy-step-fixture',op:'step',expectedRevision:rev++});
 assert.ok(old.body.ok,JSON.stringify(old.body));assert.equal(old.body.receipt.educationPolicy,'legacy-v1');
 assert.equal(old.body.receipt.learning,undefined);assert.equal((await get()).education.coverageDistricts,0);
 const live=await mf.getD1Database('XILE_DB',...(isModern?['national-fixture']:[]));assert.equal((await live.prepare("SELECT count(*) n FROM sqlite_master WHERE lower(name) NOT LIKE 'sqlite_%' AND lower(name) NOT IN ('_cf_kv','_cf_metadata')").first()).n,0);
 await db.prepare('CREATE TABLE unrelated(id INTEGER)').run();assert.equal((await call()).status,409);
 console.log(JSON.stringify({first,totals,second,y2,educationStats}));
});
