// Disposable workerd + real D1 SQL only. Test the proposed call inside the
// current housing read, without editing the owner file or enabling routes.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {build,transform} from 'esbuild';
import {Miniflare} from 'miniflare';
import {setup,encoded,privateFields} from '../development/society/world63-household-demand-anonymous.fixture.mjs';
import {advance} from '../development/society/model.mjs';
import {shiftMs} from '../site/city2d-jobs.js';
import {formalHouseholdPath} from '../development/society/world63-formal-household-economy.mjs';

const dir=fileURLToPath(new URL('../development/society/',import.meta.url));
const digest=source=>createHash('sha256').update(source).digest('hex');
async function scriptForFixture(snapshot){
 const source=readFileSync(dir+'world63-formal-household-economy.mjs','utf8');
 const hook='const data=housing?await readFormalHousingSupply(env.XILE_DB,actor,housingCity):';
 assert.equal(source.split(hook).length,2);
 const insert='const data=housing?await withDemand(env.XILE_DB,()=>readFormalHousingSupply(env.XILE_DB,actor,housingCity)):';
 const composed=`
 import {withAnonymousHouseholdDemand,captureHouseholdMealQuotes} from './world63-household-demand-anonymous.mjs';
 const quotes=captureHouseholdMealQuotes(${JSON.stringify(snapshot)});
 const withDemand=withAnonymousHouseholdDemand({encoded:${JSON.stringify(encoded)},readCommittedQuotes:()=>quotes});
 ${source.replace(hook,insert)}
 `;
 const contents=`
 import {fetchFormalHouseholdEconomy} from './world63-formal-household-economy.mjs';
 export default {fetch(req,env){
  if(new URL(req.url).hostname!=='household.invalid')return new Response(null,{status:404});
  const local={XILE_DB:env.DB,SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1'};
  return fetchFormalHouseholdEconomy(req,local,async r=>r.headers.get('X-Fixture-Role')==='member'?'self':null);
 }};
 `;
 // Compare the panel against the unchanged bundle with identical esbuild
 // options. The original handler serializes functions using toString().
 const options={stdin:{contents,resolveDir:dir},define:{'globalThis.process.env.CITY_NATIONAL':'"1"'},
  write:false,bundle:true,minifyWhitespace:true,platform:'browser',target:'es2022',format:'esm'};
 const baseline=await build(options);
 const old=(await import('data:text/javascript;base64,'+Buffer.from(baseline.outputFiles[0].contents).toString('base64'))).default;
 const result=await build({...options,
  plugins:[{name:'local-composition',setup(api){
   api.onLoad({filter:/\/world63-formal-household-economy\.mjs$/},()=>({contents:composed,loader:'js',resolveDir:dir}));
  }}]});
 return {script:result.outputFiles[0].text,owner:digest(source),old};
}
async function seed(source,db){
 const tables=source.prepare("SELECT name,sql FROM sqlite_master WHERE type='table' AND name NOT GLOB 'sqlite_*' ORDER BY name").all();
 await db.batch(tables.map(t=>db.prepare(t.sql)));
 for(const {name} of tables){
  assert.match(name,/^[a-z0-9_]+$/);
  const rows=source.prepare('SELECT * FROM '+name).all();
  if(!rows.length)continue;
  const values=Object.keys(rows[0]).map(()=>'?').join(',');
  const put=db.prepare('INSERT INTO '+name+' VALUES('+values+')');
  for(let i=0;i<rows.length;i+=40)await db.batch(rows.slice(i,i+40).map(row=>put.bind(...Object.values(row))));
 }
}
test('in-memory R594 hook works in the original housing handler on disposable local D1 only',async ctx=>{
 const f=setup(ctx);
 // The regular production turn opens local firms beyond index 755.
 advance(f.s,f.s.now+shiftMs);f.commit();
 const {script,owner,old}=await scriptForFixture(f.quotes());
 const config={name:'qa-g10-household',compatibilityDate:'2026-01-01',
  env:{DB:{type:'d1',id:crypto.randomUUID(),dev:{remote:false}}},
  manifest:{mainModule:'entry.mjs',modules:{'entry.mjs':{type:'esm',contents:script}}}};
 const dev={outboundService:{type:'fetcher',handler:()=>new Response(null,{status:403})}};
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[{config,dev}]});
 try{
  const db=await mf.getD1Database('DB');await seed(f.db,db);
  const origin='https://household.invalid',call=(city,member=true,method='GET',path=formalHouseholdPath)=>
   mf.dispatchFetch(origin+path,{method,headers:{'X-Xile-Map-Mode':'national-63',
    ...(city===undefined?{}:{'X-Xile-Housing-View':'supply-v1','X-Xile-Housing-City':String(city)}),
    ...(member?{'X-Fixture-Role':'member'}:{})}});
  const state=()=>db.prepare(`SELECT (SELECT count(*) FROM society_receipts) receipts,
    (SELECT sum(deposit) FROM bank_accounts) money,(SELECT version FROM society_world) version,
    (SELECT count(*) FROM society_entities) entities,(SELECT sum(json_extract(body,'$.stock'))
    FROM society_entities WHERE kind='firms') stock`).first();
  const before=await state();
  assert.equal((await call(0,false)).status,404);
  assert.equal((await call(0,true,'POST')).status,405);
  const panel=formalHouseholdPath+'/panel.js';
  const beforePanel=await old.fetch(new Request(origin+panel,{headers:{'X-Fixture-Role':'member'}}),{DB:db});
  const afterPanel=await call(undefined,true,'GET',panel);assert.equal(afterPanel.status,200);
  // The additional dependencies can rename local bindings (n -> n2).
  // Canonicalize only identifiers in the isolated client script.
  const panelHash=async r=>digest((await transform(await r.text(),{minifyIdentifiers:true})).code);
  const panelDigest=await panelHash(afterPanel);
  assert.equal(panelDigest,await panelHash(beforePanel));
  const personal=await call();assert.equal(personal.status,200);
  assert.equal((await personal.json()).anonymousDemand,undefined);
  const read=async city=>{
   const r=await call(city);assert.equal(r.status,200);assert.match(r.headers.get('Cache-Control'),/no-store/);
   const q=await r.json();assert.equal(q.city.city,city);return q;
  };
  const [city,closed]=await Promise.all([read(0),read(1)]),result=city.anonymousDemand;
  assert.ok(result,'no synchronized stock and household report');
  assert.equal(result.food.openUnits,2);assert.equal(result.food.price,null);
  assert.deepEqual(result.food.postedPriceRange,{lower:21,upper:33});
  assert.doesNotMatch(JSON.stringify(result),privateFields);
  assert.deepEqual(result,await f.observe());assert.deepEqual(await read(0),city);
  assert.equal(closed.anonymousDemand.housing.offerable,0);
  assert.equal((await read(62)).anonymousDemand.people,70000);
  assert.deepEqual(await state(),before);
  // Deliberate fixture-only revision and revocation. Do not reuse a quote
  // from the earlier version or substitute a full count for the old scope.
  await db.prepare('UPDATE society_world SET version=version+1').run();
  assert.equal((await read(0)).anonymousDemand,null);
  await db.prepare("INSERT INTO society_pop_append_tranche_revocations VALUES('fixture-approval')").run();
  const partial=await read(0);assert.equal(partial.anonymousDemand,undefined);
  assert.equal(partial.planningStatus,'verified-approved-original-scope');
  ctx.diagnostic(JSON.stringify({local:true,deployed:false,owner,panelDigest,script:digest(script),bytes:Buffer.byteLength(script),
   verifiedCities:[0,1,62],version:city.version,historicalHouseholds:result.households,stock:result.food.stock,
   prices:result.food.postedPriceRange,mutationsDuringReads:0}));
 }finally{await mf.dispose()}
});
