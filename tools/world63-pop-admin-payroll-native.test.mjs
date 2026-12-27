import {siteImports} from './world63-pop-site-imports.mjs';
// Native Workerd HTTP and local physical D1 bindings. Server auth is a
// synthetic fixture; actual gateway code and economic owner unmodified.
import test from 'node:test';import assert from 'node:assert/strict';import {fileURLToPath,pathToFileURL} from 'node:url';import {readFileSync} from 'node:fs';import {spawnSync} from 'node:child_process';
import {pilotId,epoch,mode,endpoint,caseSchema,schemaFiles,approvedManifest,adminPayrollBootstrapApproval,bootstrapAdminPayroll} from '../development/society/world63-pop-admin-payroll.mjs';
const mfPath=process.env.XILE_MINIFLARE,esPath=process.env.XILE_ESBUILD;if(!mfPath||!esPath)throw Error('set native Workerd and esbuild module paths');
const {Miniflare}=await import(pathToFileURL(mfPath).href),{build}=await import(pathToFileURL(esPath).href);
function split(s){const p=spawnSync('python3',['-c',"import sys,sqlite3,json\ns=sys.stdin.read();start=0;r=[]\nfor i,c in enumerate(s):\n if c==';' and sqlite3.complete_statement(s[start:i+1]):r.append(s[start:i+1].strip());start=i+1\nif s[start:].strip():r.append(s[start:].strip())\nprint(json.dumps(r))"],{input:s,encoding:'utf8'});assert.equal(p.status,0,p.stderr);return JSON.parse(p.stdout)}
const module=fileURLToPath(new URL('../development/society/world63-pop-admin-payroll.mjs',import.meta.url));
const entry=`import {createAdminPayrollGateway} from ${JSON.stringify(module)};export default {fetch:createAdminPayrollGateway({authorize:r=>r.headers.get('cookie')==='fixture=clerk'?'qa-admin-payroll':'qa-other'})};`;
const script=(await build({plugins:[siteImports],stdin:{contents:entry,resolveDir:fileURLToPath(new URL('..',import.meta.url)),sourcefile:'payroll-native.mjs'},bundle:true,write:false,format:'esm',platform:'browser',define:{'globalThis.process':JSON.stringify({env:{CITY_NATIONAL:'1'}})}})).outputFiles[0].text;
async function fixture(t,budget){
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},modules:true,script,compatibilityDate:'2025-04-01',d1Databases:{POP_ADMIN_PAYROLL_DB:'local-admin-payroll-'+budget,XILE_DB:'local-formal-canary-'+budget},bindings:{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_POP_ADMIN_PAYROLL_ACTIVE:mode,WORLD63_POP_ADMIN_PAYROLL_UID:'qa-admin-payroll'}});
 t.after(()=>mf.dispose());const db=await mf.getD1Database('POP_ADMIN_PAYROLL_DB'),formal=await mf.getD1Database('XILE_DB');
 const schemas=['CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT NOT NULL,mode TEXT NOT NULL);',...schemaFiles.map(p=>readFileSync(new URL('../development/society/'+p,import.meta.url),'utf8')),caseSchema+';'].flatMap(split);
 await db.batch(schemas.map(q=>db.prepare(q)));await db.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').bind(pilotId,epoch,mode).run();
 assert.equal((await bootstrapAdminPayroll(db,{approved:true,budget},null)).ok,false);
 const seeded=await bootstrapAdminPayroll(db,{approved:true,budget},adminPayrollBootstrapApproval);assert.ok(seeded.ok,JSON.stringify(seeded));
 await formal.prepare('CREATE TABLE users(id TEXT)').run();await formal.prepare('INSERT INTO users VALUES(?)').bind('canary').run();
 const origin='http://admin-payroll.invalid',url=origin+endpoint;
 let serial=0;async function request(action,key,cookie='fixture=clerk',extras={}){
  const body=action?{action,requestId:key??'request-'+String(++serial).padStart(6,'0'),...extras}:null;
  return mf.dispatchFetch(url,{method:action?'POST':'GET',headers:{cookie,'X-Xile-Map-Mode':'national-63',...(body?{'content-type':'application/json',origin}:{})},...(body?{body:JSON.stringify(body)}:{})});
 }
 const read=async()=>{const r=await request();assert.equal(r.status,200);return r.json()},act=async(...a)=>{const r=await request(...a);return r.json()};
 const snapshot=async()=>JSON.parse((await db.prepare('SELECT body FROM pop_pilot_economy_head').first()).body);
 return {db,formal,request,read,act,snapshot};
}
test('approved role and funding, real map arrival, actual case and 4-hour sealed interval, wage exactly once',async t=>{
 const f=await fixture(t,'funded');assert.equal((await f.request(null,null,'fixture=resident')).status,404);assert.equal((await f.request('seek-work','bad-role-01','fixture=resident')).status,404);
 assert.equal((await f.request('seek-work','bad-shape-01','fixture=clerk',{selection:'local-other'})).status,400);
 let v=await f.read();assert.equal(v.career.state,'eligible-offer');assert.equal(v.career.offer.wagePerShift,14);assert.equal(v.wagesPaid,0);
 assert.ok((await f.act('seek-work')).ok);assert.equal((await f.act('hold-shift')).ok,false);
 assert.ok((await f.act('start-commute')).ok);for(let k=0;k<120;k++){v=await f.read();if(v.scene.phase==='arrived')break;assert.ok((await f.act('advance-commute')).ok);}
 assert.equal(v.scene.phase,'arrived');assert.equal(v.scene.crossedDoors,2);assert.ok(v.scene.walkedMetres>20);const metres=v.scene.walkedMetres;
 assert.equal((await f.act('check-in')).ok,false);for(let k=0;k<8;k++){v=await f.read();if(v.scene.scheduledNow)break;assert.ok((await f.act('wait-for-shift')).ok);}
 assert.equal(v.scene.scheduledNow,true);assert.ok((await f.act('check-in')).ok);assert.ok((await f.act('hold-shift')).ok);
 assert.equal((await f.act('settle-wage')).ok,false);const reviewed=await f.act('review-training-registration','training-case-01');assert.ok(reviewed.ok,JSON.stringify(reviewed));assert.equal((await f.act('review-training-registration','training-case-01')).replayed,true);
 for(let k=0;k<24;k++){
  const result=await f.act('advance-work','work-interval-'+String(k).padStart(3,'0'));assert.ok(result.ok,JSON.stringify(result));
  if(k===0)assert.equal((await f.act('advance-work','work-interval-000')).replayed,true);
 }
 v=await f.read();assert.equal(v.wagesPaid,0);assert.equal(v.payroll.workedMs,14400000);assert.equal(v.payroll.verifiedIntervals,24);assert.equal(v.payroll.stage,'eligible-for-isolated-wage');
 const final=await f.act('settle-wage','settle-wage-01');assert.ok(final.ok,JSON.stringify(final));assert.equal(final.paid,14);
 assert.equal((await f.act('settle-wage','settle-wage-01')).replayed,true);assert.equal((await f.act('settle-wage','settle-wage-01')).replayed,true);assert.equal((await f.act('settle-wage','other-wage-01')).ok,false);
 const end=await f.snapshot();assert.equal(end.wallets[0].balance,14);assert.equal(end.employers[0].balance,46);assert.equal(end.employers[0].wagesPaid,14);assert.equal(end.shifts.filter(r=>r.status==='paid').length,1);
 assert.equal((await f.db.prepare('SELECT count(*) n FROM pop_pilot_work_interval').first()).n,24);assert.equal((await f.db.prepare('SELECT count(*) n FROM pop_pilot_admin_payroll_case').first()).n,1);
 const dossier=JSON.parse((await f.db.prepare('SELECT body FROM pop_pilot_admin_payroll_case').first()).body);assert.deepEqual(dossier,{form:'registration-training',applicantLocalId:'local-10631-10692-0',residencePlot:'road-890897197',formalPermit:false});
 assert.equal((await f.formal.prepare('SELECT id FROM users').first()).id,'canary');
 t.diagnostic(JSON.stringify({workerd:true,nativeD1:true,metres,shiftHours:4,intervals:24,caseCount:1,wage:14,remainingBudget:46,duplicatePaid:0,formalWrites:0}));
});
test('authoritatively approved but inadequate budget cannot hire, attend or grant wage',async t=>{
 const f=await fixture(t,'insufficient'),v=await f.read();assert.equal(v.career.state,'no-eligible-offer');assert.equal((await f.act('seek-work')).ok,false);assert.equal((await f.act('hold-shift')).ok,false);assert.equal((await f.act('settle-wage')).ok,false);
 const end=await f.snapshot();assert.equal(end.wallets[0].balance,0);assert.equal(end.employers[0].balance,12);assert.equal(end.assignments.length,0);assert.equal(end.shifts.length,0);
});
