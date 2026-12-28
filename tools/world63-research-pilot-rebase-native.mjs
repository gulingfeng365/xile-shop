import assert from 'node:assert/strict';import {SourceTextModule} from 'node:vm';import {DatabaseSync} from 'node:sqlite';import {spawnSync} from 'node:child_process';
let packetText='';process.stdin.setEncoding('utf8');for await(const s of process.stdin)packetText+=s;const packet=JSON.parse(packetText.replace(/[\r\n]/g,''));

const prefix='development/society/',route='/api/world/world63/pop-research-pilot',scope={pilotId:'trial-research-city1',epoch:'synthetic.pop.research.city1.v1',mode:'isolated-nonplayer-v1'};process.env.CITY_NATIONAL='1';
const mods=new Map();for(const [path,z]of Object.entries(packet.graph))mods.set('/'+path,new SourceTextModule(z.source,{identifier:'/'+path}));
const link=(spec,ref)=>{const resolved=new URL(spec,'https://fixture.invalid'+ref.identifier).pathname;if(!mods.has(resolved))throw Error('missing '+resolved);return mods.get(resolved)};
const load=async path=>{const m=mods.get('/'+path);if(m.status==='unlinked')await m.link(link);if(m.status==='linked')await m.evaluate();return m.namespace};
const root=await load(prefix+'world63-research-qa-mount.mjs'),bootstrap=await load(prefix+'world63-pop-research-bootstrap.mjs');const gateway=async(req,env)=>(await root.runResearchQaPilot(req,env,r=>r.headers.get('x-fixture-role')))??new Response(JSON.stringify({ok:false}),{status:404,headers:{'content-type':'application/json'}});
function sqlDB(){const db=new DatabaseSync(':memory:');const plain=x=>JSON.parse(JSON.stringify(x));const prepare=(sql,params=[])=>({bind:(...v)=>prepare(sql,v),first:async col=>{const x=db.prepare(sql).get(...params);return x?(col?x[col]:plain(x)):null},all:async()=>({results:plain(db.prepare(sql).all(...params)),success:true,meta:{changes:0}}),run:async()=>exec(db.prepare(sql),params),_execute:()=>exec(db.prepare(sql),params)});
 function exec(s,v){if(s.columns().length){const results=plain(s.all(...v));const changes=db.prepare('SELECT changes() n').get().n;return{results,success:true,meta:{changes,last_row_id:0}}}const out=s.run(...v);return{results:[],success:true,meta:{changes:Number(out.changes),last_row_id:Number(out.lastInsertRowid)}}}
 return{prepare,batch:async ss=>{db.exec('BEGIN');try{const out=ss.map(s=>s._execute());db.exec('COMMIT');return out}catch(e){db.exec('ROLLBACK');throw e}},close:()=>db.close(),exec:s=>db.exec(s)}
}
const sqlSplit=text=>{const py=spawnSync('python3',['-c',`import sys,sqlite3,json
s=sys.stdin.read();start=0;r=[]
for i,c in enumerate(s):
 if c==';' and sqlite3.complete_statement(s[start:i+1]):r.append(s[start:i+1].strip());start=i+1
print(json.dumps(r))`],{input:text,encoding:'utf8'});assert.equal(py.status,0,py.stderr);return JSON.parse(py.stdout)};
async function fixture(answer){const db=sqlDB(),canary=sqlDB(),env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_POP_RESEARCH_ACTIVE:scope.mode,WORLD63_POP_RESEARCH_RESEARCHER_UID:'researcher',WORLD63_POP_RESEARCH_REVIEWER_UID:'reviewer',POP_RESEARCH_DB:db,XILE_DB:canary};try{
 await db.prepare('CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT,mode TEXT)').run();await db.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').bind(scope.pilotId,scope.epoch,scope.mode).run();
 for(const s of Object.values(packet.schemas))await db.batch(sqlSplit(s.source).map(x=>db.prepare(x)));
 await canary.prepare('CREATE TABLE users(id TEXT PRIMARY KEY)').run();await canary.prepare('CREATE TABLE shop_admins(uid TEXT PRIMARY KEY)').run();for(const id of ['researcher','reviewer','synthetic-canary'])await canary.prepare('INSERT INTO users VALUES(?)').bind(id).run();
 const seed=await bootstrap.bootstrapResearchScene(db,5,bootstrap.approvedResearchSceneBootstrap);if(!seed.ok)throw Error('seed '+JSON.stringify(seed));assert.equal(seed.actors,2);
  const origins={researcher:'https://qa1.xn--fjqs1p.shop',reviewer:'https://qa5.xn--fjqs1p.shop'},origin=origins.researcher;
 async function call(role,body,want=200,over={}){const origin=origins[role];const r=await gateway(new Request(origin+route,{method:body?'POST':'GET',headers:{'x-fixture-role':role,'content-type':'application/json','X-Xile-Map-Mode':'national-63','X-Xile-Research-Role':role,origin,...over},...(body?{body:JSON.stringify(body)}:{})}),env);const j=await r.json();assert.equal(r.status,want,JSON.stringify(j));return j.view??j}
 assert.equal((await gateway(new Request(origin+route+'/ui'),env)).status,404);assert.equal((await gateway(new Request(origin+route+'/ui',{headers:{'x-fixture-role':'reviewer'}}),env)).status,404);assert.equal((await gateway(new Request('https://xn--fjqs1p.shop'+route+'/ui',{headers:{'x-fixture-role':'researcher'}}),env)).status,404);await canary.prepare("INSERT INTO shop_admins VALUES('researcher')").run();assert.equal((await gateway(new Request(origin+route+'/ui',{headers:{'x-fixture-role':'researcher'}}),env)).status,404);await canary.prepare("DELETE FROM shop_admins WHERE uid='researcher'").run();await call('researcher',{action:'start-commute',requestId:'wrong-role-fixture'},404,{'X-Xile-Research-Role':'reviewer'});
 let walked=[];
 for(const role of ['researcher','reviewer']){
  assert.equal((await call(role)).scene,null);assert.equal((await gateway(new Request(origins[role]+route+'/ui',{headers:{'x-fixture-role':role}}),env)).status,200);
  let v=(await call(role,{action:'start-commute',requestId:'commute-start-'+role})).scene;
  await call(role,{action:'check-in',requestId:'early-checkin-'+role},409);
  for(let i=0;i<90&&v.phase!=='arrived';i++){const result=await call(role,{action:'advance-commute',requestId:'receipt-'+role+'-walk-'+i});assert.ok(result.scene.walkedMetres-v.walkedMetres<=32*8/24+1e-5);v=result.scene}
  assert.equal(v.phase,'arrived');assert.equal(v.crossedDoors,2);assert.ok(v.routeMetres>20);walked.push({role,route:v.routeMetres,seq:v.seq});assert.equal((await call(role,{action:'check-in',requestId:'work-checkin-'+role})).scene.confirmedOnDuty,true);
 }
 await call('reviewer',{action:'review'},409);await call('researcher',{action:'submit',answer},409);await call('researcher',{action:'review'},403);
 await call('researcher',{action:'submit',answer,price:1},403);
 const a=await call('researcher',{action:'collect'});assert.equal(a.stage,'collected');assert.equal(a.syntheticMoney.cost,6);assert.deepEqual(a.samples.map(x=>x.count),[6,10,8]);await call('researcher',{action:'collect'},409);
 assert.equal((await call('reviewer')).samples,null);const b=await call('researcher',{action:'submit',answer});assert.equal(b.stage,'submitted');assert.equal(b.syntheticMoney.revenue,0);assert.equal((await call('reviewer')).samples.length,3);
 const c=await call('reviewer',{action:'review'});assert.equal(c.stage,answer===8?'approved':'rejected');assert.equal(c.syntheticMoney.revenue,answer===8?8:0);assert.equal(c.syntheticMoney.net,answer===8?2:-6);await call('reviewer',{action:'review'},409);
 assert.equal((await db.prepare('SELECT count(*) n FROM pop_research_receipt').first()).n,3);assert.equal((await db.prepare("SELECT count(*) n FROM pop_pilot_duty_receipt WHERE kind='checkin'").first()).n,2);assert.deepEqual((await canary.prepare('SELECT * FROM users ORDER BY id').all()).results,[{id:'researcher'},{id:'reviewer'},{id:'synthetic-canary'}]);assert.equal((await canary.prepare('SELECT count(*) n FROM shop_admins').first()).n,0);console.log(JSON.stringify({answer,walked,stage:c.stage,revenue:c.syntheticMoney.revenue,cost:c.syntheticMoney.cost,refund:c.syntheticMoney.customerRefund,receipts:3,formalCanary:true}));

 }finally{db.close();canary.close()}}
await fixture(8);await fixture(9);console.log('Research current-source native Node SQLite full lifecycle two cases PASS, distinct roles and stale context rejected; no production bindings.');