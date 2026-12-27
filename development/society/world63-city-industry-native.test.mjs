// Optional native, synthetic-only test. Installs no remote resource.
import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {readFileSync} from 'node:fs';
import {copyFixture} from './world63-statistics-d1-fixture.mjs';
process.env.CITY_NATIONAL='1';
const {guest,sandbox}=await import('./preview.mjs');
const {create,act}=await import('./model.mjs');
const {pilotOrders,verifyDirectory,client}=await import('./world63-city-industry-fixture.mjs');

test('real Workerd + in-memory D1 ordinary overview resolves sixteen directory entries with no world mutations',{timeout:120000},async t=>{
 const {Miniflare,convertV4MiniflareOptions}=await import('miniflare'),{build}=await import('esbuild');
 const {db}=sandbox();t.after(()=>db.close());
 for(const migration of ['nutrition','practice-rounds'])db.exec(readFileSync(new URL('../../database/migrations/'+migration+'.sql',import.meta.url),'utf8'));
 const g=await guest(db),legacy=await guest(db),now=1700000000000,world=create(now);
 act(world,g.id,{type:'shop',firm:6,price:18});
 act(world,legacy.id,{type:'shop',firm:6,price:18});
 Object.assign(world.people[g.id],{cid:'synthetic-local-viewer',generation:2});
 db.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").run(now);
 db.prepare('INSERT INTO society_world VALUES(1,7,?)').run(JSON.stringify(world));
 for(const actor of [g,legacy])db.prepare("INSERT INTO society_entities VALUES('people',?,7,?)").run(actor.id,JSON.stringify(world.people[actor.id]));
 const contents="import {world63OwnerEntry} from './world63-owner-entry.mjs';"+
  "const app=world63OwnerEntry({});export default {fetch(request,env){return app.fetch(request,{...env,WORLD_CLOCK:{fetch:()=>Response.json({worldMs:"+now+",paused:false,rate:50})}})}};";
 const result=await build({stdin:{contents,resolveDir:fileURLToPath(new URL('.',import.meta.url))},bundle:true,
  write:false,format:'esm',target:'es2022',platform:'browser',minify:true,
  plugins:[{name:'local-paths',setup(b){b.onResolve({filter:/\.m?js\?v=/},a=>({path:resolve(a.resolveDir,a.path.split('?')[0])}))}}],
  define:{'globalThis.process':'{"env":{"CITY_NATIONAL":"1"}}'}});
 const options={host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',
  modules:true,script:result.outputFiles[0].text,d1Databases:{XILE_DB:'city1000-isolated'},d1Persist:false,
  bindings:{XILE_OWNER_UID:'not-a-real-owner',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',SOCIETY:'enabled'}};
 const mf=new Miniflare(convertV4MiniflareOptions?.(options)??options);t.after(()=>mf.dispose());
 const local=await mf.getD1Database('XILE_DB');await copyFixture(db,local);
 const get=(city,cookie=g.token,mode='national-63')=>mf.dispatchFetch('https://city1000.invalid/api/world/world63/society?crew='+city+',0',
  {method:'GET',headers:{Cookie:'__Host-xile_session='+cookie,'X-Xile-Map-Mode':mode}});
 const state=async()=>Promise.all(['society_world','society_receipts','society_entities','society_presence','bank_accounts'].map(async name=>
   (await local.prepare('SELECT * FROM '+name).all()).results));
 const before=await state();
 assert.equal((await get(0,'')).status,401);
 assert.equal((await get(0,g.token,'wrong-mode')).status,403);
 let hits=0;
 for(const order of pilotOrders){
  const res=await get(order[0]);assert.equal(res.status,200);
  const d=await res.json();
  assert.equal(d.readOnly,true);assert.equal(d.preview,false);assert.match(d.visualReturnScope,/^[0-9a-f]{64}$/);
  assert.equal(d.ownerEquipment,undefined);
  const old=await get(order[0],legacy.token);assert.equal(old.status,200);
  const first=await old.json();
  assert.equal(Object.hasOwn(first.me,'cid'),false);assert.equal(first.life.generation,1);
  assert.notEqual(first.visualReturnScope,d.visualReturnScope);
  hits+=verifyDirectory(first,order);hits+=verifyDirectory(d,order);
  if(process.env.CITY_PUBLIC_CLIENT)verifyDirectory(first,order,readFileSync(process.env.CITY_PUBLIC_CLIENT,'utf8'));
  if(process.env.CITY_PUBLIC_CLIENT)verifyDirectory(d,order,readFileSync(process.env.CITY_PUBLIC_CLIENT,'utf8'));
 }
 assert.equal(hits,32);
 const after=await state();assert.ok(JSON.stringify(before)===JSON.stringify(after),'all five synthetic tables unchanged');
 t.diagnostic(JSON.stringify({queries:8,origins:2,anonymous:401,wrongMode:403,confirmedFirms:hits,actionChecks:hits*2,publicClientVerified:!!process.env.CITY_PUBLIC_CLIENT,unchangedTables:5}))
});
