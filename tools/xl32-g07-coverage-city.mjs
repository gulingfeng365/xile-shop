// Disposable Workerd test of the server-only city reader on native D1.
// No route is connected to the host. This fixture never opens a formal DB.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {create,act} from '../development/society/model.mjs';
import {writeState} from '../development/society/storage.mjs';
import {employmentTick} from '../site/city2d-employment.js';
import {sha} from './xl32-g07-build.mjs';

const {Miniflare} = await import(process.env.MINIFLARE_PACKAGE ?? 'miniflare');
const {build,version} = await import(process.env.ESBUILD_PACKAGE ?? 'esbuild-service');
assert.equal(version,'0.28.2');
const here=fileURLToPath(new URL('../development/society/',import.meta.url));
const uid=crypto.randomUUID(), now=Date.UTC(2026,11,25,0,0);
const source = `import {createSafetyCityReader} from './world63-public-safety-coverage.mjs';
import {pilotSceneMap} from './world63-occupation-pilot-scene.mjs';
let local;
export default {async fetch(r,env) {
 const city=Number(new URL(r.url).pathname.slice(1));
 if (r.method!=='GET'||!Number.isSafeInteger(city)||city<0||city>=63) return new Response(null,{status:400});
 local ??= createSafetyCityReader({map:pilotSceneMap(),db:env.ISOLATED,inspectUnit:true});
 return Response.json(await local({city,uid:r.headers.get('x-local-actor'),version:7,processedMs:${now}}));
}};`;
const out=await build({stdin:{contents:source,resolveDir:here},platform:'browser',target:'es2022',
  format:'esm',bundle:true,write:false,minify:true,charset:'utf8',define:{'globalThis.process':'{"env":{"CITY_NATIONAL":"1"}}'}});
const code=out.outputFiles[0].text;
const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[{config:{
  name:'g07-read-only-coverage',compatibilityDate:'2025-04-01',
  env:{ISOLATED:{type:'d1',id:crypto.randomUUID(),dev:{remote:false}}},
  manifest:{mainModule:'test.mjs',modules:{'test.mjs':{type:'esm',contents:code}}}
}}]});
try {
  const db=await mf.getD1Database('ISOLATED'),origin=new URL(await mf.ready).origin;
  const schema=readFileSync(new URL('../database/migrations/city2d-society.sql',import.meta.url),'utf8');
  const tables=['society_world','society_receipts','society_entities'].map(name=>{
    const start=schema.indexOf('CREATE TABLE IF NOT EXISTS '+name+'(');
    assert.ok(start>=0);
    return db.prepare(schema.slice(start,schema.indexOf(';',start)));
  });
  await db.batch(tables);
  const s=create(now);
  act(s,uid,{type:'shop',firm:6,price:18});
  for(let i=0;i<24;i++) {
    for(const f of s.firms) f.stock=24;
    s.tick++;
    employmentTick(s);
  }
  await db.batch([db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
    .bind('','national-initial-world.formal.v2','initial-national-world',0,2,now-1),...writeState(db,s,7)]);
  const before=await db.prepare('SELECT * FROM society_world').first();
  const observe=async(city,actor=uid)=>(await mf.dispatchFetch(origin+'/'+city,{headers:{'x-local-actor':actor}})).json();
  assert.equal((await observe(1,'no-character')).ok,false);
  let population=0,districts=0,stations=0,retained=0,stored=0;
  for(let city=0;city<63;city++) {
    const r=await observe(city);
    assert.ok(r.ok,r.reason);
    assert.ok(!r.dispatchEligible && r.readOnly && r.actualAttendance===null && !r.newRosterRecords);
    assert.ok(r.stations.police && r.stations.fire && r.headquarters.completeCivilFields===0);
    assert.ok(r.districts.every(d=>!d.police.qualifiedOpenings && !d.fire.qualifiedOpenings && d.employmentDelta<0));
    assert.doesNotMatch(JSON.stringify(r),/wallet|cid|bookCash|sourceRef|uid|token|generation/);
    assert.ok(!JSON.stringify(r).includes(uid));
    population+=r.population;
    districts+=r.districts.length;
    stations+=2;
    retained+=r.headquarters.retained;
    stored+=r.headquarters.storedRecords;
  }
  assert.deepEqual([population,districts,stations,retained,stored],[25000000,296,126,315,315]);
  assert.deepEqual(await db.prepare('SELECT * FROM society_world').first(),before);
  assert.equal((await db.prepare('SELECT count(*) AS n FROM society_receipts').first()).n,1);
  console.log(JSON.stringify({fixture:sha(code),nativeD1:true,synthetic:true,cities:63,population,districts,stations,
    retained,stored,admissions:0,wages:0,formal:false}));
} finally { await mf.dispose(); }
