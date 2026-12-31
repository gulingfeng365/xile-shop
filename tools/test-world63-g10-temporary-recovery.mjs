// Exact R838 fictional temporary recovery clock/condition/life source,
// synthetic native SQLite + optional real public HUD local browser.
// No real accounts, world time, weapons, production records or writes.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {createRequire} from 'node:module';
const f=JSON.parse(readFileSync(process.argv[2],'utf8')),sha=s=>createHash('sha256').update(s).digest('hex');
for(const k of ['old','next'])for(const [name,src] of Object.entries(f[k]))assert.equal(sha(src),f.sourceHashes[k][name]);assert.equal(sha(f.hud),f.sourceHashes.hud);
assert.equal(sha(f.next.recovery),'d7960c3e995db84e9435654028edcebc87565d3155cf26fd30705142c55f4249');
const owner=x=>new Function(x.reader+'\n'+x.condition+'\n'+x.policy+'\n'+x.recovery+'\nreturn {player:Cd,npc:U6,progress:Ii,condition:e2,policy:v2,snapshot:H4,lifeUnchanged:Zt};')();
const A=owner(f.old),B=owner(f.next),due=A.policy.recoverMs;
assert.equal(due,B.policy.recoverMs);assert.equal(A.policy.recoverRealMs,B.policy.recoverRealMs);
const clone=x=>structuredClone(x);
const role=(id,flags={})=>({cid:'fixture-cid-'+id,id:'fixture-id-'+id,generation:3,health:1,fitness:50,vitals:{natural:0},...flags});
const terminal=()=>role('archive',{health:0,incident:{stage:'dead',detail:'historical fixture'},combatKnockdown:{until:due}});
const stateAt=now=>({now,people:{
 zero:role('zero',{combatInjuredAt:0}),
 holder:role('holder',{health:100,vitals:{natural:30},armory:{case:{units:[role('unit',{combatKnockdown:{until:due}})]}}}),
 archive:terminal()
 },npcs:[role('legacy-npc',{combatKnockdown:{until:due}}),{id:'fixture-id-only-npc',health:1,vitals:{natural:0},combatKnockdown:{until:due}}],
 streetCombat:{'fixture-id-street':role('street',{combatKnockdown:{until:due}})}});
const fixture=()=>{const sql=new DatabaseSync(':memory:');sql.exec("CREATE TABLE state(k TEXT PRIMARY KEY,v TEXT);CREATE TABLE fixture_recovery(id INTEGER PRIMARY KEY,world_ms INTEGER);");
 const put=s=>sql.prepare("INSERT INTO state VALUES('world',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").run(JSON.stringify(s));
 const read=()=>JSON.parse(sql.prepare("SELECT v FROM state WHERE k='world'").get().v);
 const count=()=>sql.prepare("SELECT count(*) n FROM fixture_recovery").get().n;
 put(stateAt(due-1));
 const setClock=now=>{const s=read();s.now=now;put(s)};
 const progress=owner=>{sql.exec('BEGIN IMMEDIATE');try{
  const s=read(),before=owner.snapshot(s),ok=owner.progress(s);
  if(ok){assert.equal(owner.lifeUnchanged(before,s),true);put(s);sql.prepare('INSERT INTO fixture_recovery VALUES(?,?)').run(count()+1,s.now)}
  sql.exec('COMMIT');return ok
 }catch(e){sql.exec('ROLLBACK');throw e}};
 const view=role=>{const s=read(),p=role==='zero'?s.people.zero:role==='npc'?s.npcs[0]:s.people.archive;return B.condition(p,s.now,true)};
 return {sql,put,read,count,setClock,progress,view};
};
function native(){
 // Old exact state is stuck although valid original deadline evidence exists.
 const prev=stateAt(due),snapshot=clone(prev);
 assert.equal(A.progress(prev),false);assert.deepEqual(prev,snapshot);
 assert.equal(A.player(prev.people.zero,due).applied,true,'old pure player accepts epoch-zero injury');
 assert.equal(A.npc(prev.npcs[0],due).applied,false,'old pure NPC ignores the persisted knockdown deadline');
 // Actual native SQLite serialization and all four existing entity groups.
 const F=fixture();try{
  const before=F.read();assert.equal(F.progress(B),false);assert.deepEqual(F.read(),before);assert.equal(F.count(),0);
  F.setClock(due);const at=F.read(),life=B.snapshot(at);assert.equal(F.progress(B),true);
  const after=F.read();assert.equal(B.lifeUnchanged(life,after),true);
  for(const [p,old] of [[after.people.zero,at.people.zero],[after.people.holder.armory.case.units[0],at.people.holder.armory.case.units[0]],
   [after.npcs[0],at.npcs[0]],[after.npcs[1],at.npcs[1]],[after.streetCombat['fixture-id-street'],at.streetCombat['fixture-id-street']]]){
   assert.equal(p.health,100);assert.equal(p.vitals.natural,30);
   for(const k of ['id','cid','generation'])assert.equal(p[k],old[k]);
   for(const k of ['combatInjuredAt','combatRecoverAt','combatKnockdown'])assert.equal(p[k],undefined);
  }
  assert.equal(Object.hasOwn(after.npcs[1],'cid'),false);assert.deepEqual(after.people.archive,at.people.archive);
  assert.equal(F.progress(B),false);assert.equal(F.count(),1);assert.deepEqual(F.read(),after);
 }finally{F.sql.close()}
 // Invalid clock is not recovery evidence. Existing terminal archives remain
 // unchanged; explicit zero is accepted only with a valid original timer.
 const bad=[{combatRecoverAt:-1},{combatRecoverAt:'5'},{combatKnockdown:{until:-2}},
  {combatInjuredAt:-1,combatRecoverAt:1},{combatInjuredAt:10,combatRecoverAt:5},
  {combatInjuredAt:'0',combatRecoverAt:1},{combatRecoverAt:0}];
 for(const fields of bad){const p=role('bad',fields),s={now:due,people:{p},npcs:[clone(p)]},old=clone(s);
  assert.equal(B.player(p,due).applied,false);assert.equal(B.npc(p,due).applied,false);assert.equal(B.progress(s),false);assert.deepEqual(s,old)}
 const negative=role('negative',{combatRecoverAt:-1});
 assert.equal(A.player(negative,0).applied,true); // old incorrect refill
 const noClock={people:{p:role('no-clock',{combatKnockdown:{until:0}})}};
 assert.equal(B.progress(noClock),false);assert.equal(B.progress({...noClock,now:-1}),false);
 const exactZero={now:0,people:{p:role('explicit-zero',{combatKnockdown:{until:0}})},npcs:[role('npc-zero',{combatInjuredAt:0,combatRecoverAt:0})]};
 assert.equal(B.progress(exactZero),true);assert.equal(exactZero.people.p.health,100);assert.equal(exactZero.npcs[0].health,100);
 const precedence=role('explicit-priority',{combatInjuredAt:0,combatRecoverAt:600,combatKnockdown:{until:1}});
 assert.equal(B.player(precedence,599).applied,false);assert.equal(B.player(precedence,600).applied,true);
 assert.equal(B.npc(precedence,599).applied,false);assert.equal(B.npc(precedence,600).applied,true);
 const legacyCustom=role('custom',{combatInjuredAt:0});
 assert.equal(B.npc(legacyCustom,599,{recoverMs:600}).applied,false);assert.equal(B.npc(legacyCustom,600,{recoverMs:600}).applied,true);
 const idOnly={now:due,npcs:[{id:'old-id-only',health:1,combatRecoverAt:due}]};
 const oldId=clone(idOnly);assert.equal(A.progress(oldId),true);assert.equal(oldId.npcs[0].cid,'old-id-only');
 assert.equal(B.progress(idOnly),true);assert.equal(Object.hasOwn(idOnly.npcs[0],'cid'),false);
 assert.equal(B.player(terminal(),due).applied,false);assert.equal(B.npc(terminal(),due).applied,false);
 console.log(JSON.stringify({nativeSQLite:true,oldEpochZeroSkipped:true,oldNpcKnockdownDeadlineIgnored:true,allFourExistingGroupsRecoverAtDeadline:true,originalPolicyUnchanged:true,noEarlyOrReplay:true,malformedOrMissingClockDenied:true,loneZeroSentinelDenied:true,explicitZeroValid:true,noNewIdentity:true,historicalTerminalPreserved:true,productionWrites:0}));
}
native();
if(process.env.CHROMIUM_PATH){
 const F=fixture(),source=`${f.hud.replaceAll('export ','')}\n
 const $=id=>document.getElementById(id),render=bindSceneCondition($('hud'));async function refresh(){const q=await fetch('/state?role='+$('role').value,{cache:'no-store'}).then(r=>r.json());render(q)}$('role').onchange=refresh;$('refresh').onclick=refresh;refresh();`;
 const server=createServer(async(req,res)=>{
  const u=new URL(req.url,'http://127.0.0.1'),role=u.searchParams.get('role');
  if(u.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end('<meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><select id=role><option value=zero>人物一</option><option value=npc>街坊</option><option value=archive>旧档案</option></select><button id=refresh>刷新状态</button><section id=hud><label>生命 <meter data-vital=health></meter><span data-vital-value></span></label><label>护盾 <meter data-vital=shield></meter><span data-vital-value></span></label><p data-scene-injury></p></section><script type=module src=/ui.js></script>');return}
  if(u.pathname==='/ui.js'){res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8'});res.end(source);return}
  if(u.pathname==='/state'&&['zero','npc','archive'].includes(role)){res.writeHead(200,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(F.view(role)));return}
  res.writeHead(404);res.end();
 });server.listen(0,'127.0.0.1');await once(server,'listening');let browser;
 const {chromium}=createRequire(import.meta.url)('playwright');
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--disable-dev-shm-usage']});
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const awaitBar=async(key,value)=>page.waitForFunction(({key,value})=>document.querySelector('meter[data-vital="'+key+'"]')?.parentElement.querySelector('[data-vital-value]').textContent===value,{key,value});
  await page.goto('http://127.0.0.1:'+server.address().port+'/');
  await awaitBar('health','1/100');await awaitBar('shield','0/30');assert.equal(F.progress(B),false);
  await page.locator('#role').selectOption('npc');await awaitBar('health','1/100');
  F.setClock(due);assert.equal(F.progress(B),true);
  await page.locator('#refresh').click();await awaitBar('health','100/100');await awaitBar('shield','30/30');assert.equal(await page.locator('[data-scene-injury]').isVisible(),false);
  await page.reload();await awaitBar('health','100/100');await awaitBar('shield','30/30');
  await page.locator('#role').selectOption('archive');await awaitBar('health','0/100');assert.equal(await page.locator('[data-scene-injury]').isVisible(),false);
  await page.locator('#role').selectOption('npc');await awaitBar('health','100/100');
  assert.equal(F.progress(B),false);assert.equal(F.count(),1);assert.deepEqual(errors,[]);
  console.log(JSON.stringify({browser:true,viewport:[390,844],actualPublicHud:true,actualNativeRecoveryOwner:true,localHttp:true,beforeDeadlineLow:true,atOriginalDeadlineRestored:true,actualReloadSameState:true,historicalArchiveNotRevived:true,syntheticRecoveryCommits:1,productionWrites:0}));
 }finally{await browser?.close();await new Promise(r=>server.close(r));F.sql.close()}
}
