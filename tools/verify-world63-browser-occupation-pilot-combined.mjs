// Browser + actual isolated pilot identity, economic D1 adapter, coordinator
// and runtime, using the same synthetic seeding approach as coordinator-D1 tests.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {create,view} from '../development/society/model.mjs';
import {createOccupationPilotRuntime} from '../development/society/world63-occupation-pilot-runtime.mjs';
import {occupationCapacityPlan,populationGroup} from '../development/society/world63-occupation-roster.mjs';
import {readLocalResidentEvidence} from '../development/society/world63-occupation-local-identity.mjs';
import {approvedPilotIdentityBootstrap,registerApprovedPilotLocalProof,activatePilotLocalIdentity} from '../development/society/world63-occupation-pilot-identity-d1.mjs';
import {initializeD1OccupationPilot,createD1OccupationEconomy} from '../development/society/world63-occupation-economy-d1.mjs';
import {occupationEconomyScope} from '../development/society/world63-occupation-economy-contract.mjs';
import {wards} from '../site/city2d-atlas.js';
import {identity} from '../site/city2d-routine.js';
import {patchOccupationPilotSociety} from './world63-occupation-pilot-ui-patch.mjs';
const require=createRequire(import.meta.url),{chromium}=require('playwright');
if(process.env.CITY_NATIONAL!=='1'||!process.env.XILE_PUBLIC_R468_SOCIETY)throw Error('runtime flags missing');
const site=fileURLToPath(new URL('../site/',import.meta.url)),exact=patchOccupationPilotSociety(readFileSync(process.env.XILE_PUBLIC_R468_SOCIETY,'utf8'));
const html=readFileSync(resolve(site,'city2d.html'),'utf8').replace('<html ','<html data-nation="63" ')
 .replace('<body>','<body data-world63-owner-play>')
 .replace(/<script type="module" src="\/city2d\.js[^"]*"><\/script>/,'<script type="module" src="/fixture-init.js"></script>');
const init=`import {connect} from '/city2d-society.js';
const cab={observe(){},active(){return false},error(message){console.error('fixture society: '+message)}};
window.popFixture=connect(()=>{},()=>{},()=>{},true,()=>{},cab,()=>{},()=>0,()=>{},()=>null);`;
const me=view(create(1802479753842),'fixture-pop-runtime',[0]);
const snapshot={...me,paused:false,visualReturnScope:'a'.repeat(64),account:{deposit:0},ledger:[]};
const scope={pilotId:'coordinator-qa',epoch:'synthetic.coordinator.v1',mode:'isolated-nonplayer-v1'};
const city=0,plan=occupationCapacityPlan(),districtId=plan.cities[0].occupations[0].districts[0].id;
const schema1=readFileSync(new URL('../development/society/world63-occupation-pilot-identity-d1.sql',import.meta.url),'utf8');
const schema2=readFileSync(new URL('../development/society/world63-occupation-economy-pilot.sql',import.meta.url),'utf8');
function sqliteD1(sql){
 const bound=(query,args)=>{
  const stmt=sql.prepare(query),params=/\?\d/.test(query)?[Object.fromEntries(args.map((v,i)=>[String(i+1),v]))]:args;
  return {async first(){return stmt.get(...params)??null},async all(){return {success:true,results:stmt.all(...params)}},
   async run(){return {success:true,meta:{changes:Number(stmt.run(...params).changes)}}}};
 };
 return {prepare(query){return {bind(...args){return bound(query,args)}}},async batch(stmts){
  sql.exec('BEGIN IMMEDIATE');try{const out=[];for(const s of stmts)out.push(await s.run());sql.exec('COMMIT');return out}
  catch(e){sql.exec('ROLLBACK');throw e}
 }};
}
const local=[];
for(const w of wards.filter(w=>w.city===city)){
 for(let i=0;i<120;i++){
  const localId='local-'+w.i+'-'+w.j+'-'+i,p=identity(localId);
  if(!p||p.student)continue;
  const result=readLocalResidentEvidence({city,localId});if(!result.ok)continue;
  if(local.some(r=>r.localId===result.localId))continue;
  local.push(result);if(local.length===2)break;
 }
 if(local.length===2)break;
}
assert.equal(local.length,2);
let auth=false,fixture=null,requests=[];
async function seed(){
 const sql=new DatabaseSync(':memory:'),formal=new DatabaseSync(':memory:'),db=sqliteD1(sql),principal='pilot-authority';
 sql.exec("PRAGMA foreign_keys=ON;CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT NOT NULL,mode TEXT NOT NULL CHECK(mode='isolated-nonplayer-v1'));");
 sql.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').run(scope.pilotId,scope.epoch,scope.mode);sql.exec(schema1);sql.exec(schema2);
 const identities=[];
 for(let i=0;i<local.length;i++){
  const m=local[i],proof={source:'synthetic-independent-civil-register',localId:m.localId,proofId:'civil.'+i,proofRevision:1,
   actorIndex:5000+i,generation:1,city,districtId,homePlotId:m.home.plotId,age:30,education:4,experience:6,minWage:10,
   certificates:[],preferences:Array(12).fill(0),employmentStatus:'unemployed'};
  const seeded=await registerApprovedPilotLocalProof(db,scope,proof,approvedPilotIdentityBootstrap);assert.ok(seeded.ok,seeded.code);
  const active=await activatePilotLocalIdentity(db,{...scope,localId:m.localId,proofId:proof.proofId,proofRevision:1,expectedRevision:0,requestId:'activate.'+i});
  assert.ok(active.ok,active.code);identities.push(active.record);
 }
 const g=populationGroup(plan,city,districtId);g.counts.unclassified-=2;g.counts.unemployed=2;
 const employer={scope:occupationEconomyScope,formal:false,existing:true,id:'pilot:qa:school',city,districtId,sector:5,
  revision:1,capacity:1,open:true,hiring:true,funding:{kind:'operating',isolated:true,sourceRef:'school-fund',amount:100},
  roles:[{key:'base:0',capacity:1,verifiedIncumbents:0,wagePerShift:30,currency:'联邦币'}]};
 const base={requestedScope:occupationEconomyScope,...scope,plan};
 const initialized=await initializeD1OccupationPilot(db,{...base,seed:{scope:occupationEconomyScope,formal:false,epoch:scope.epoch,
  groups:[g],employers:[employer],wallets:identities.map((p,i)=>({scope:occupationEconomyScope,formal:false,id:'wallet.'+i,balance:0})),
  members:identities.map((p,i)=>({scope:occupationEconomyScope,formal:false,localId:p.localId,cid:p.cid,generation:p.generation,identityRevision:p.identityRevision,wallet:'wallet.'+i}))}});
 assert.ok(initialized.ok,initialized.reason);
 const policy={approvalId:'qa',principal,workingAge:18,retirementAge:65,syntheticOnly:true,employers:[{id:employer.id,
  city,districtId,sector:5,capacity:1,open:true,syntheticOnly:true,roles:[{roleKey:'base:0',policy:{minAge:18,minEducation:2,minExperience:2,rank:1,openings:1,capacity:1,certificates:[]}}]}]};
 const handler=createOccupationPilotRuntime({authorize:()=>auth?'fixture-uid':'ordinary-uid',manifest:{
  syntheticOnly:true,formal:false,pilotId:scope.pilotId,epoch:scope.epoch,localIds:identities.map(p=>p.localId),policy
 }});
 const env={WORLD63_POP_PILOT_ACTIVE:scope.mode,POP_PILOT_DB:db,XILE_DB:sqliteD1(formal),
  WORLD63_POP_PILOT_ID:scope.pilotId,WORLD63_POP_PILOT_EPOCH:scope.epoch,WORLD63_POP_PILOT_UID:'fixture-uid'};
 const reader=createD1OccupationEconomy(db,{...base,serverPrincipal:principal,readAuthority:()=>null});
 return {sql,formal,handler,env,identities,reader};
}
const server=createServer(async(req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1:'+server.address().port);
 const send=(status,type,data)=>{res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store'});res.end(data)};
 if(url.pathname==='/')return send(200,'text/html; charset=utf-8',html);
 if(url.pathname==='/fixture-init.js')return send(200,'text/javascript',init);
 if(url.pathname==='/city2d-society.js')return send(200,'text/javascript',exact);
 if(url.pathname==='/api/world/world63/pop-pilot'){
  requests.push(req.method);
  const chunks=[];for await(const c of req)chunks.push(c);
  const body=Buffer.concat(chunks),headers=new Headers();
  for(const [k,v] of Object.entries(req.headers))if(typeof v==='string')headers.set(k,v);
  const response=await fixture.handler(new Request(url,{method:req.method,headers,...(req.method==='POST'?{body}:{} )}),fixture.env);
  return send(response.status,'application/json',Buffer.from(await response.arrayBuffer()));
 }
 if(url.pathname==='/api/world/world63/society')return send(200,'application/json',JSON.stringify(snapshot));
 const path=resolve(site,'.'+url.pathname);
 if(!path.startsWith(site.endsWith(sep)?site:site+sep))return send(404,'text/plain','');
 try{return send(200,/\.m?js$/.test(path)?'text/javascript':path.endsWith('.css')?'text/css':'text/plain',readFileSync(path))}
 catch{return send(404,'text/plain','')}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const ready=async(page,query='')=>{
 await page.goto(origin+'/'+query,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.popFixture?.tradeSnapshot()?.me,{},{timeout:12000});
 await page.locator('#civic').click();
};
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true});
 for(const [width,height] of [[320,568],[390,844],[1280,800]]){
  fixture=await seed();requests=[];auth=false;
  const context=await browser.newContext({viewport:{width,height}}),page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
  await ready(page);
  assert.deepEqual(requests,[]);
  await Promise.all([page.waitForResponse(r=>r.url().endsWith('/pop-pilot')&&r.status()===404),ready(page,'?pop-pilot=1')]);
  assert.equal(await page.locator('[data-occupation-pilot]').count(),0);
  auth=true;requests=[];
  await ready(page,'?pop-pilot=1');
  const panel=page.locator('[data-occupation-pilot]');await panel.locator('summary').click();
  const [a,b]=fixture.identities,first=panel.locator('[data-occupation-pilot-actor="'+a.localId+'"]'),
    second=panel.locator('[data-occupation-pilot-actor="'+b.localId+'"]');
  assert.match(await first.innerText(),/教师/);assert.match(await second.innerText(),/教师/);
  assert.deepEqual(requests,['GET']);
  const size=await panel.evaluate(e=>({w:e.scrollWidth,c:e.clientWidth,width:innerWidth,dialog:e.closest('dialog').getBoundingClientRect().width}));
  assert.ok(size.w<=size.c+3&&size.dialog<=width,JSON.stringify(size));
  await first.getByRole('button',{name:'找工作（仅隔离试点）'}).click();
  await first.getByText('服务器状态：试点已就业',{exact:true}).waitFor();
  await second.getByText('服务器状态：暂无可申请岗位',{exact:true}).waitFor();
  assert.deepEqual(requests,['GET','POST','GET']);
  const summary=await fixture.reader.readTrial();assert.equal(summary.assigned,1);assert.equal(summary.placements,1);assert.equal(summary.wagesPaid,0);
  const group=(await fixture.reader.careerSnapshot()).population(city,districtId);assert.equal(group.counts.unemployed,1);
  assert.equal(fixture.formal.prepare('SELECT total_changes() AS n').get().n,0);
  await ready(page,'?pop-pilot=1');await panel.locator('summary').click();
  await first.getByText('服务器状态：试点已就业',{exact:true}).waitFor();
  await second.getByText('服务器状态：暂无可申请岗位',{exact:true}).waitFor();
  assert.equal(requests.filter(x=>x==='POST').length,1);
  assert.equal(fixture.sql.prepare('SELECT count(*) n FROM pop_pilot_economy_receipts').get().n,1);
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({viewport:[width,height],requests,placements:1,assigned:1,paid:0,seeking:1,formalWrites:0,source:'actual isolated runtime+coordinator+D1'}));
  await context.close();fixture.sql.close();fixture.formal.close();fixture=null;
 }
}finally{
 await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r));
 fixture?.sql.close();fixture?.formal.close();
}
