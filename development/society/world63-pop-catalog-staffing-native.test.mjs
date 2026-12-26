// Native local Workerd HTTP + D1. No remote bindings/credentials.
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {seedApprovedCatalogStaffing,approvedCatalogBootstrap} from './world63-pop-catalog-staffing-bootstrap.mjs';
import {catalogStaffingPath,catalogPilotId,catalogEpoch} from './world63-pop-catalog-staffing-gateway.mjs';
const mfModule=process.env.XILE_POP_NATIVE_D1_MODULE,esbuildModule=process.env.XILE_POP_ESBUILD_MODULE;
assert.equal(process.env.CITY_NATIONAL,'1');
assert.ok(mfModule&&esbuildModule,'Native Workerd/ESBuild module paths required');
function split(sql){
 const p=spawnSync('python3',['-c','import sys,sqlite3,json\ns=sys.stdin.read();a=0;r=[]\nfor i,c in enumerate(s):\n if c==";" and sqlite3.complete_statement(s[a:i+1]):r.append(s[a:i+1].strip());a=i+1\nprint(json.dumps(r))'],{input:sql,encoding:'utf8'});
 assert.equal(p.status,0);return JSON.parse(p.stdout)
}
test('protected cross-industry recruitment through actual Workerd HTTP and native D1, contention, reload and replay',async t=>{
 const {Miniflare}=await import(mfModule),{build}=await import(esbuildModule);
 const src=fileURLToPath(new URL('./world63-pop-catalog-staffing-gateway.mjs',import.meta.url));
 const {outputFiles}=await build({entryPoints:[src],bundle:true,write:false,format:'esm',platform:'neutral',define:{'globalThis.process':'{ "env": {"CITY_NATIONAL": "1"} }'}}).catch(async()=>
 build({entryPoints:[src],bundle:true,write:false,format:'esm',platform:'neutral',define:{'globalThis.process':'{ "env": {"CITY_NATIONAL": "1"} }'}}));
 const code=outputFiles[0].text;
 const entry=`import {createProtectedCatalogStaffing,catalogStaffingPage} from './runtime.mjs';
 const user=r=>r.headers.get('cookie')==='catalog-qa=owner'?'owner':'ordinary';
 const handle=createProtectedCatalogStaffing({authorize:user});
 export default {async fetch(r,e){const u=new URL(r.url);
 if(u.pathname==='/open-world'){let flag=catalogStaffingPage(u,e,user(r));return new Response(flag?'<section data-admitted="1">catalog</section>':'<p>not admitted</p>',{headers:{'content-type':'text/html'}});}
 return handle(r,e)}}`;
 const text=value=>({type:'text',value}),d1=id=>({type:'d1',id,dev:{remote:false}});
 const v5worker={config:{name:'local-catalog-staffing',compatibilityDate:'2025-04-01',manifest:{mainModule:'entry.mjs',modules:{'entry.mjs':{type:'esm',contents:entry},'runtime.mjs':{type:'esm',contents:code}}},env:{
 WORLD63_OWNER_ROLLOUT:text('owner-approved-v1'),SOCIETY:text('enabled'),WORLD63_POP_CATALOG_ACTIVE:text('isolated-nonplayer-v1'),
 WORLD63_POP_CATALOG_ID:text(catalogPilotId),WORLD63_POP_CATALOG_EPOCH:text(catalogEpoch),WORLD63_POP_CATALOG_UID:text('owner'),
 POP_CATALOG_STAFFING_DB:d1('65434343-6543-4654-8654-654365436543'),XILE_DB:d1('54323232-5432-4543-8543-543254325432')}}};
 let server;
 const options={host:'127.0.0.1',port:0,telemetry:{enabled:false}};
 try{server=new Miniflare({...options,workers:[v5worker]})}
 catch(e){if(e.code!=='ERR_VALIDATION')throw e;
 const c=v5worker.config;
 server=new Miniflare({...options,workers:[{name:c.name,compatibilityDate:c.compatibilityDate,modules:[{type:'ESModule',path:'entry.mjs',contents:entry},{type:'ESModule',path:'runtime.mjs',contents:code}],bindings:Object.fromEntries(Object.entries(c.env).filter(([,v])=>v.type==='text').map(([k,v])=>[k,v.value])),d1Databases:Object.fromEntries(Object.entries(c.env).filter(([,v])=>v.type==='d1').map(([k,v])=>[k,v.id]))}]});
 }t.after(()=>server.dispose());
 const db=await server.getD1Database('POP_CATALOG_STAFFING_DB'),origin=String(await server.ready).replace(/\/$/,'');
 await db.batch([db.prepare('CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT NOT NULL,mode TEXT NOT NULL)'),db.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').bind(catalogPilotId,catalogEpoch,'isolated-nonplayer-v1')]);
 for(const f of ['world63-occupation-pilot-identity-d1.sql','world63-occupation-economy-pilot.sql'])await db.batch(split(readFileSync(new URL(f,import.meta.url),'utf8')).map(q=>db.prepare(q)));
 const init=await seedApprovedCatalogStaffing(db,approvedCatalogBootstrap);assert.ok(init.ok,JSON.stringify(init));
 // Reproducible initial fixture for a separately owner-approved, physically
 // distinct D1. All rows originate from the isolated bootstrap above.
 if(process.env.XILE_CATALOG_SEED_DUMP){
  const tables=['pop_pilot_meta','pop_pilot_identity_proofs','pop_pilot_identity_records','pop_pilot_identity_receipts','pop_pilot_economy_head'];
  const rows={};for(const table of tables)rows[table]=(await db.prepare('SELECT * FROM '+table).all()).results;
  const schema=['CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT NOT NULL,mode TEXT NOT NULL)',...['world63-occupation-pilot-identity-d1.sql','world63-occupation-economy-pilot.sql'].flatMap(f=>split(readFileSync(new URL(f,import.meta.url),'utf8')))];
  writeFileSync(process.env.XILE_CATALOG_SEED_DUMP,JSON.stringify({pilotId:catalogPilotId,epoch:catalogEpoch,schema,rows},null,2)+'\n');
 }
 const headers={'X-Xile-Map-Mode':'national-63',cookie:'catalog-qa=owner'},url=origin+catalogStaffingPath;
 const get=()=>fetch(url,{headers}).then(r=>r.json()).then(x=>x.pilot);
 const post=(i,k,extra={})=>fetch(url,{method:'POST',headers:{...headers,'content-type':'application/json',origin},body:JSON.stringify({action:'apply',selection:'resident-'+i,requestId:'native-catalog-'+k,...extra})}).then(r=>r.json()).then(x=>x.pilot);
 assert.equal((await fetch(url,{headers:{...headers,cookie:'catalog-qa=other'}})).status,404);
 assert.equal((await fetch(url,{headers:{...headers,'X-Xile-Map-Mode':'local'}})).status,403);
 const page=async suffix=>fetch(origin+'/open-world?'+suffix,{headers}).then(r=>r.text());
 assert.match(await page('pop-catalog-staffing=1'),/data-admitted/);assert.doesNotMatch(await page('pop-catalog-staffing=1&pop-market-pilot=1'),/data-admitted/);
 const v=await get();assert.ok(v?.ok,JSON.stringify(v));assert.equal(v.jobs.length,12);assert.equal(v.searchableRoles,204);assert.equal(v.assigned,0);
 assert.equal(await post(0,'forged-fields',{wage:9999}),undefined);
 assert.equal((await post(9,'no-budget')).result.accepted,false);assert.equal((await post(13,'no-license')).result.accepted,false);
 const race=await Promise.all([post(0,'race-a'),post(12,'race-b')]);assert.equal(race.filter(v=>v?.result?.accepted).length,1);
 let view=await get();assert.equal(view.assigned,1);
 const win=race[0]?.result?.accepted?0:12,winKey=win===0?'race-a':'race-b';
 assert.equal((await post(win,winKey)).result.reason,'replayed');assert.equal((await post(win===0?12:0,winKey)).result.reason,'request-conflict');
 for(let i=1;i<12;i++){if(i===9)continue;let r=await post(i,'good-'+i);assert.ok(r?.result?.accepted,JSON.stringify(r?.result))}
 view=await get();assert.equal(view.assigned,11);assert.equal(view.wagesPaid,0);
 assert.equal(view.applicants.filter(a=>a.assignment?.shift?.durationMinutes===240).length,11);assert.equal(view.jobs.filter(j=>j.assignments===1).length,11);
 assert.equal((await db.prepare('SELECT count(*) n FROM pop_pilot_economy_receipts').first()).n,11);
 assert.equal((await db.prepare('SELECT count(distinct cid) n FROM pop_pilot_identity_records').first()).n,14);
 const forbidden=await server.getD1Database('XILE_DB');assert.equal((await forbidden.prepare('SELECT count(*) n FROM sqlite_master WHERE type="table" AND name LIKE "pop_%"').first()).n,0);
});

