// Isolated, disposable original business handlers and signed-map release regression.
// CITY_NATIONAL=1 XILE_WORKERD_PACKAGE=/path/to/package.json node tools/verify-native-civil-egress.workerd.mjs walk|reboard|abort|retire|rollback|rollbackrights|legacyunsigned
import {fileURLToPath} from 'node:url';import {createRequire} from 'node:module';import {readFile,mkdtemp,rm} from 'node:fs/promises';import {join,resolve} from 'node:path';import {tmpdir} from 'node:os';import assert from 'node:assert/strict';
const run=fileURLToPath(new URL('../',import.meta.url)),require=createRequire(process.env.XILE_WORKERD_PACKAGE??import.meta.url),{Miniflare}=require('miniflare'),es=require('esbuild');
if(process.env.CITY_NATIONAL!=='1')throw Error('CITY_NATIONAL=1 required');
const imp=async path=>import('file://'+run+'/'+path),{sandbox,guest}=await imp('development/society/preview.mjs'),{processWorld}=await imp('development/society/worker.mjs'),{fleet,quoteCar}=await imp('site/city2d-fleet.js'),{simulate,region}=await imp('site/city2d-region.js'),{expand}=await imp('site/city2d-roam.js'),{chooseRegisteredDepotBay}=await imp('site/city2d-depot-bays.js');
const dir=await mkdtemp(join(tmpdir(),'self-drive-d1-')),script=dir+'/fixture.mjs',map=run+'/development/map-versioning/rebuild/rail-map',pin=JSON.parse(await readFile(map+'/pin.json','utf8'));
await es.build({entryPoints:[run+'/tools/fixtures/qa6-native-egress-worker.mjs'],outfile:script,bundle:true,plugins:[{name:'unpinned-file-read',setup(b){b.onResolve({filter:/[?]/},a=>({path:resolve(a.resolveDir,a.path.split('?')[0])}))}}],platform:'browser',format:'esm',define:{'globalThis.process.env.CITY_NATIONAL':'"1"'},minify:true,logLevel:'warning'});
const opts={host:'127.0.0.1',port:0,telemetry:{enabled:false},modules:true,scriptPath:script,modulesRoot:dir,compatibilityDate:'2025-04-01',d1Databases:{XILE_DB:'synthetic-only-driver'},d1Persist:dir+'/d1',serviceBindings:{FIXTURE_MAP:async r=>{const path=new URL(r.url).pathname;if(!/^\/[\w.\/-]+$/.test(path)||path.includes('..'))return new Response(null,{status:404});return new Response(await readFile(map+path))}},outboundService:()=>new Response('External network disabled',{status:403})};
let mf=new Miniflare(opts),db=await mf.getD1Database('XILE_DB'),now=3600000,motion=0;const seed=sandbox(),a=await guest(seed.db,5000),b=await guest(seed.db,5000),operator=process.argv[2]??'walk';const clocks=()=>({worldMs:now,rate:1.5,paused:false,revision:3,offsetMinutes:480,protocol:'world63-dual-phase-v1',motionMs:motion});const clock=()=>Response.json(clocks());
try{
 seed.WORLD63_DUAL_PHASE='isolated-v1';seed.WORLD_CLOCK.fetch=clock;for(const id of [a.id,b.id])await processWorld(seed,id,{type:'stride',request:crypto.randomUUID(),run:false});
 seed.db.prepare("UPDATE society_receipts SET request_id='national-initial-world.formal.v1',command='initial-national-world',actor='' WHERE version=1").run();
 for(const [id,cid]of [[a.id,'fixture-a-cid'],[b.id,'fixture-b-cid']])seed.db.prepare("UPDATE society_entities SET body=json_set(body,'$.cid',?,'$.generation',1) WHERE kind='people' AND entity_id=?").run(cid,id);
 for(const file of ['world63-pop-formal-durable-candidate.sql','world63-pop-formal-generated-admission-candidate.sql','world63-c38-formal-allocation-candidate.sql','world63-formal-motion-encounter-candidate.sql'])seed.db.exec(await readFile(run+'/development/society/'+file,'utf8'));seed.db.exec(await readFile(run+'/development/map-versioning/rebuild/official/journeys.sql','utf8'));
 seed.db.exec(await readFile(run+'/database/migrations/account-tools.sql','utf8'));
 seed.db.prepare("UPDATE users SET username='xile_qa_06' WHERE id=?").run(a.id);
 const ddl=seed.db.prepare("SELECT type,name,sql FROM sqlite_schema WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END, rowid").all();await db.batch(ddl.filter(r=>r.type==='table').map(row=>db.prepare(row.sql)));
 for(const row of ddl.filter(r=>r.type==='table')){
 const rows=seed.db.prepare('SELECT * FROM "'+row.name+'"').all();if(!rows.length)continue;
 const cols=Object.keys(rows[0]);const unpack=cols.map((_,n)=>"json_extract(value,'$["+n+"]')").join(',');
 for(let i=0;i<rows.length;i+=80){const list=rows.slice(i,i+80).map(x=>Object.values(x));if(list.some(v=>v.some(x=>ArrayBuffer.isView(x))))throw Error('fixture not JSON');await db.prepare('INSERT INTO "'+row.name+'" SELECT '+unpack+' FROM json_each(?)').bind(JSON.stringify(list)).run()}
 }
 const extraDDL=ddl.filter(r=>r.type!=='table');for(let i=0;i<extraDDL.length;i+=50)await db.batch(extraDDL.slice(i,i+50).map(row=>db.prepare(row.sql)));
 let grant=null,qa6Active=false,late=null;const invoke=async(obj,status=200)=>{const race=late;late=null;const r=await mf.dispatchFetch('https://isolated.invalid/fixture',{method:'POST',body:JSON.stringify({...obj,clock:clocks(),enable:grant,qa6Active,late:race})});const v=await r.json();assert.ok([status].flat().includes(r.status),JSON.stringify({op:obj.req?.body?.op??obj.op,status:r.status,error:v.error??v.fixtureFault??v}));if(race)assert.equal(r.headers.get('X-Fixture-Commit-Guard-Race'),'1','exact final original D1 guard was reached '+race);return v},info=who=>invoke({user:who.id,op:'person'}),origin0='https://registered-parking-proof.invalid';let origin=origin0;const call=(who,body,status=200,suffix='')=>invoke({user:who.id,op:'business',req:{url:origin+'/api/world/world63/society'+suffix,headers:{Origin:origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+who.token},body}},status);
 const model=fleet.findIndex(m=>m[4]==='v-bean'),rent=who=>call(who,{type:'rentCar',model,city:0,price:quoteCar(model).daily,request:crypto.randomUUID()});
 const me=(await rent(a)).me.caravan,peer=(await rent(b)).me.caravan,original=await info(a),scope=original.scope;
 const act=(op,status=200,extra={})=>call(a,{type:'vehicleParking',op,scope,plate:me.plate,purchased:me.purchased,request:crypto.randomUUID(),...extra},status);
 const fresh=async(pos,veh=true,who=a,status=200)=>{motion+=10000;now+=300;return call(who,{room:'street',...pos,emote:null,vehicle:veh,directing:false,driving:veh,parkingDriving:true,...veh?{style:'v-bean',angle:pos.angle??0,paint:0,livery:0,color:'#112233',working:false,brake:false}:{item:'',playing:false}},status,'/presence')},mapCall=(pose,status,who=a)=>invoke({op:'map',user:who.id,pose,token:who.token},status);
  const w=expand(region(simulate(0)),0,()=>{}),bay=chooseRegisteredDepotBay(w,{city:0,model}).pickup,door={x:Math.round(bay.door.x),y:Math.round(bay.door.y)},p={x:Math.round(bay.x),y:Math.round(bay.y),angle:bay.heading},q={...p,x:p.x+92},wait=ms=>new Promise(r=>setTimeout(r,ms));
 origin='https://qa6.xn--fjqs1p.shop';grant={v:1,uid:a.id,cid:original.person.cid,generation:1,expiresAt:Date.now()+600000};
 // Existing car acquired via the synthetic main original owner before enabling.
 await act('preparePickup',403);await mapCall(null,403);qa6Active=true;
 await mapCall(null,403,b);await fresh(p,true,b,403);
 await fresh(door,false);await wait(350);await fresh(door,false);const old=(await mapCall()).pose;
 // Each mutation is injected immediately before the underlying D1 batch,
 // after both original authenticated gate checks and all prior business awaits.
 const savedState=()=>db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").bind(a.id).first();
 const snapshot=async()=>({
  presence:await db.prepare('SELECT * FROM society_presence WHERE actor=?').bind(a.id).first(),
  outfit:await db.prepare('SELECT * FROM society_outfits WHERE actor=?').bind(a.id).first(),
  receipts:(await db.prepare('SELECT count(*) n FROM society_receipts').first()).n,
  map:(await db.prepare("SELECT seq,state_json FROM world63_map_journeys_v1 ORDER BY scope").all()).results,
  balance:await db.prepare("SELECT deposit FROM bank_accounts WHERE user_id=?").bind(a.id).first()
 });
 const lateRace=async(kind,action)=>{
  const person=await savedState(),sessions=(await db.prepare('SELECT * FROM sessions WHERE user_id=?').bind(a.id).all()).results,
    prior=await snapshot(),savedGrant=grant;
  if(kind==='expiry')grant={...grant,expiresAt:Date.now()+4000};
  late=kind;await action();assert.deepEqual(await snapshot(),prior,kind+' may not write any partial original state');
  // Only restore the intentionally changed disposable synthetic fixture role/session.
  if(kind==='cid'||kind==='title')await db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?").bind(person.body,a.id).run();
  if(kind==='session')for(const row of sessions){const cols=Object.keys(row);await db.prepare('INSERT INTO sessions ('+cols.join(',')+') VALUES('+cols.map(()=>'?').join(',')+')').bind(...cols.map(k=>row[k])).run()}
  grant=savedGrant;console.log('PASS final real D1 transaction guard, isolated '+kind);
 };
 await lateRace('cid',()=>fresh({...door,x:door.x+1},false,a,[409,503]));
 await lateRace('cid',()=>call(a,{leave:true},[409,503],'/presence'));
 await lateRace('title',()=>act('preparePickup',[409,503]));
 await lateRace('session',()=>fresh({...door,x:door.x+1},false,a,[409,503]));
 await lateRace('expiry',()=>fresh({...door,x:door.x+1},false,a,[409,503]));
 await fresh(door,false);await wait(350);await fresh(door,false);
 await act('preparePickup',403,{plate:peer.plate});
 await call(a,{type:'pay',request:crypto.randomUUID()},403);
 const prep=await act('preparePickup');await fresh(p);await act('depart',200,{pickupId:prep.me.caravan.vehicleParking.pickup.id});await fresh(p);
 for(let dx=2;dx<=92;dx+=2){await wait(105);await fresh({...p,x:p.x+dx})}
 await wait(350);await fresh(q);const result=await act('park'),car=result.me.caravan.vehicleParking,point=car.footHead.position;
 assert.deepEqual(point,[7895509,8349693]);assert.equal(car.status,'stopped');assert.equal(car.key,null);
 await mf.dispose();mf=new Miniflare(opts);db=await mf.getD1Database('XILE_DB');
 assert.deepEqual((await mapCall()).pose.point,point);
 motion+=1000;const next=[point[0]+2,point[1]];
 await lateRace('cid',()=>mapCall({pin,action:'move',seq:old.seq+1,points:[next]},[409,503]));
 await mapCall({pin,action:'move',seq:old.seq+1,points:[next]});assert.deepEqual((await mapCall()).pose.point,next);
 const mine=(await info(a)).person,other=(await info(b)).person;
 assert.equal(mine.money,original.person.money);assert.equal(mine.caravan.vehicleInstanceId,original.person.caravan.vehicleInstanceId);assert.equal(other.caravan.plate,peer.plate);
 assert.equal((await db.prepare('SELECT count(*) n FROM world63_formal_motion_heads').first()).n,0);
 qa6Active=false;await act('preparePickup',403);await mapCall(null,403);const unchanged=(await info(a)).person;assert.deepEqual(unchanged.caravan,mine.caravan);console.log('PASS QA6 exact original synthetic ordinary account, cold signed side door, subsequent real foot, peer/other transaction rejected, expiry gate removed without changing car or funds.');
  }finally{seed.db.close();await mf.dispose();await rm(dir,{force:true,recursive:true})}
