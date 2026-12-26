import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import {join} from 'node:path';
import {prepareManufacturingSeed,verifyManufacturingSeed} from '../development/society/world63-pop-manufacturing-seed.mjs';
const env=process.env,base=env.XILE_MFG_BASELINE,main=env.XILE_MFG_MAIN,rt=env.XILE_MFG_RUNTIME,dest=env.XILE_MFG_EVIDENCE;
const module=env.XILE_MFG_MINIFLARE;
const names=['pop-pilot-runtime.mjs','pop-service-pilot-runtime.mjs','pop-lifecycle-pilot-runtime.mjs','pop-named-market-runtime.mjs','pop-retail-pilot-runtime.mjs','pop-catalog-staffing-runtime.mjs'];
const hash=x=>createHash('sha256').update(x).digest('hex');
const runChild=(args)=>new Promise((resolve,reject)=>{const c=spawn('python3',args,{stdio:['ignore','pipe','pipe']});let out='',err='';c.stdout.on('data',d=>out+=d);c.stderr.on('data',d=>err+=d);c.on('exit',code=>code===0?resolve(out):reject(Error(err+'\n'+out)));});
test('exact R516 host original A2 native D1 and real Chromium desktop/mobile manufacturing walkthrough',{skip:!(module&&base&&main&&rt&&dest),timeout:600000},async()=>{
 const {Miniflare}=await import(module);const seed=await prepareManufacturingSeed(),token='mfg-native-approved-fixture';
 const mods=[{type:'ESModule',path:'main.mjs',contents:readFileSync(main,'utf8')},...names.map(n=>({type:'ESModule',path:n,contents:readFileSync(join(base,n),'utf8')})),{type:'ESModule',path:'pop-manufacturing-runtime.mjs',contents:readFileSync(rt,'utf8')}];
 const views=[[0,[1280,800]],[1,[390,844]]].filter(([n])=>!env.XILE_MFG_VIEW||env.XILE_MFG_VIEW===(n===0?'desktop':'mobile'));assert.ok(views.length,'unknown test viewport');
 for(const [n,[width,height]] of views){
  const mf=new Miniflare({host:'127.0.0.1',port:0,https:true,compatibilityDate:'2025-04-01',modules:mods,
   serviceBindings:{WORLD_CLOCK:()=>new Response('No formal clock reads allowed in this test',{status:503})},
   bindings:{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_POP_MFG_ACTIVE:seed.mode,WORLD63_POP_MFG_UID:'qa-mfg-native',WORLD63_POP_MFG_ID:seed.pilotId,WORLD63_POP_MFG_EPOCH:seed.epoch},
   d1Databases:{POP_MFG_PILOT_DB:'99999999-9999-4999-8999-999999999981',XILE_DB:'99999999-9999-4999-8999-999999999982'}});
  try{
   const [db,formal]=await Promise.all([mf.getD1Database('POP_MFG_PILOT_DB'),mf.getD1Database('XILE_DB')]);
   await db.batch(seed.statements.map(({sql,args})=>db.prepare(sql).bind(...args)));
   assert.equal((await verifyManufacturingSeed(db,seed)).ok,true);
   await formal.batch([
    formal.prepare('CREATE TABLE users(id TEXT PRIMARY KEY)'),
    formal.prepare('CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL,expires_at TEXT NOT NULL)'),
    formal.prepare('INSERT INTO users VALUES(?),(?)').bind('qa-mfg-native','not-approved'),
    formal.prepare('INSERT INTO sessions VALUES(?,?,?),(?,?,?)').bind(hash(token),'qa-mfg-native','2099-01-01T00:00:00.000Z',hash('mfg-native-other-fixture'),'not-approved','2099-01-01T00:00:00.000Z')
   ]);
   const snap=async()=>JSON.stringify([(await formal.prepare('SELECT * FROM users ORDER BY id').all()).results,(await formal.prepare('SELECT * FROM sessions ORDER BY token_hash').all()).results]);const prior=await snap();
   for(const p of ['/api/world/world63/pop-manufacturing-pilot','/api/world/world63/pop-manufacturing-pilot/page','/api/world/world63/pop-manufacturing-pilot/panel.js'])assert.equal((await mf.dispatchFetch('https://local.invalid'+p,{headers:{'X-Xile-Map-Mode':'national-63'}})).status,404);
   const baseURL='https://local.invalid/api/world/world63/pop-manufacturing-pilot',h={'X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+token};
   for(const p of ['', '/page','/panel.js'])assert.equal((await mf.dispatchFetch(baseURL+p,{headers:{...h,Cookie:'__Host-xile_session=mfg-native-other-fixture'}})).status,404);
   const initial=await mf.dispatchFetch(baseURL,{headers:h});assert.equal(initial.status,200);assert.equal((await initial.json()).pilot.unit.rev,0);
   const pageRes=await mf.dispatchFetch(baseURL+'/page',{headers:h});assert.equal(pageRes.status,200);assert.match(await pageRes.text(),/mfg-pilot-root/);
   assert.match(pageRes.headers.get('Content-Security-Policy'),/frame-ancestors 'none'/);assert.equal(pageRes.headers.get('Cache-Control'),'private, no-store');
   const scriptRes=await mf.dispatchFetch(baseURL+'/panel.js',{headers:h});assert.equal(scriptRes.status,200);assert.match(await scriptRes.text(),/mountManufacturingPanel/);
   const cross=await mf.dispatchFetch(baseURL,{method:'POST',headers:{...h,Origin:'https://wrong.invalid','Content-Type':'application/json'},body:JSON.stringify({action:'seek-work',selection:'local-10633-10690-0',requestId:'wrong-origin-mfg-fixture'})});assert.equal(cross.status,403);
   console.log(JSON.stringify({realA2:true,protectedRoutes:3,anonymousRejected:true,wrongUIDRejected:true,crossOriginRejected:true,viewport:[width,height]}));
   const port=String(await mf.ready);const result=await runChild([new URL('./world63-pop-manufacturing-host-browser.py',import.meta.url).pathname,port,String(width),String(height),token,join(dest,'mfg-'+n+'.png')]);console.log(result.trim());
   const u=await db.prepare('SELECT * FROM pop_pilot_mfg_unit').first();assert.equal(u.rev,4);assert.equal(u.buyer_flour,1);assert.equal(u.factory_cash,62);assert.equal(u.cost,32);assert.equal(u.revenue,30);assert.equal(await snap(),prior);
   const receipts=await db.prepare('SELECT request,step,worker FROM pop_pilot_mfg_receipt ORDER BY before_rev').all();assert.deepEqual(receipts.results.map(r=>r.step),['receive','mill','inspect','ship']);
   const replay=receipts.results[3],r=await mf.dispatchFetch('https://local.invalid/api/world/world63/pop-manufacturing-pilot',{method:'POST',headers:{'X-Xile-Map-Mode':'national-63','Content-Type':'application/json',Origin:'https://local.invalid',Cookie:'__Host-xile_session='+token},body:JSON.stringify({action:replay.step,selection:replay.worker,requestId:replay.request})});
   assert.equal(r.status,200);assert.equal((await r.json()).pilot.replayed,true);assert.equal((await db.prepare('SELECT rev FROM pop_pilot_mfg_unit').first()).rev,4);
  }finally{await mf.dispose()}
 }
 console.log(JSON.stringify({main:hash(readFileSync(main)),runtime:hash(readFileSync(rt)),nativeD1:true,realA2:true,viewports:views.length,formalWrites:0,protectedRoutes:3,exactReplay:true}));
});
