// Exact R838 ordinary fictional armor/condition/view source slices and actual
// public UI; only synthetic roles. No production access, assets or weapons.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {createRequire} from 'node:module';
const f=JSON.parse(readFileSync(process.argv[2],'utf8')),sha=s=>createHash('sha256').update(s).digest('hex');
for(const k of ['old','next'])for(const [name,src] of Object.entries(f[k]))assert.equal(sha(src),f.sourceHashes[k][name]);
for(const k of ['armorCatalog','armorPanel','renderer','stamp','protectionUI'])assert.equal(sha(f[k]),f.sourceHashes[k]);
const expected='fada390d8ab4c84ec5fd86ca92a35136e72e7fa6afb42dc8a7d659cba5c412ae';assert.equal(sha(f.next.gear),expected);
const V3=new Function(f.armorCatalog.replaceAll('export ','')+'\nreturn armorTiers;')(),V4={};
const owner=x=>new Function('V3','V4',x.reader+'\n'+x.condition+'\n'+x.gear+'\nfunction project(e){const i=e.vitals,H={sceneCondition:e2(e,0,true)};'+x.view+';return H}\nreturn {equip:Ei,stow:Ci,condition:e2,project,read:sd};')(V3,V4);
const A=owner(f.old),B=owner(f.next),vest='vest-lv1',other='vest-lv2',head='helmet-lv1';
const raw=(item,durability,fields={})=>({key:item,max:V3[item].max,durability,...fields});
const oldRole=(id='one',item=vest,durability=0,fields={})=>({cid:'fixture-'+id,generation:2,health:67,fitness:50,vitals:{natural:7,protection:raw(item,durability,fields)},armory:{items:{},gear:{owned:{[vest]:2,[other]:1,[head]:1},worn:{}}}});
const equip=(O,a,item)=>{const q=O.equip(a,item);assert.ok(q.ok,q.reason);return q.actor};
const stow=(O,a,item)=>{const q=O.stow(a,item);assert.ok(q.ok,q.reason);return q.actor};
const assertLegacy=(before,after)=>{assert.deepEqual(after.vitals.protection,before.vitals.protection);assert.deepEqual(after.armory,before.armory);assert.equal(after.health,before.health);assert.equal(after.cid,before.cid);assert.equal(after.generation,before.generation)};
const fixture=()=>{const sql=new DatabaseSync(':memory:');sql.exec('CREATE TABLE society_entities(kind TEXT,entity_id TEXT,body TEXT,PRIMARY KEY(kind,entity_id)); CREATE TABLE fixture_receipts(actor TEXT,seq INTEGER,PRIMARY KEY(actor,seq));');
 const put=(id,p)=>sql.prepare("INSERT INTO society_entities VALUES('people',?,?) ON CONFLICT(kind,entity_id) DO UPDATE SET body=excluded.body").run(id,JSON.stringify(p));
 const row=id=>JSON.parse(sql.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(id).body);
 put('one',oldRole());put('two',{...oldRole('two'),vitals:{natural:15,armor:{head:raw(head,3,{slot:'head'})}}});
 const count=()=>sql.prepare('SELECT count(*) n FROM fixture_receipts').get().n;
 const act=(id,op,item)=>{sql.exec('BEGIN IMMEDIATE');try{
  const p=row(id),q=op==='stow'?B.stow(p,item):B.equip(p,item);if(!q.ok)throw Error(q.reason);
  put(id,q.actor);sql.prepare('INSERT INTO fixture_receipts VALUES(?,?)').run(id,count()+1);sql.exec('COMMIT');return q.actor
 }catch(e){sql.exec('ROLLBACK');throw e}};
 const view=id=>{const p=row(id);return {me:{cid:p.cid,generation:p.generation,armory:p.armory,...B.project(p)},paused:false,visualReturnScope:sha(p.cid+'@'+p.generation)}};
 return {sql,put,row,act,count,view};
};
function native(){
 const legacy=oldRole(),oldView=A.project(legacy);
 assert.equal(oldView.wornArmor,undefined);assert.equal(oldView.sceneCondition.shieldDetails.torso.value,0);
 assert.equal(equip(A,legacy,vest).vitals.armor.torso.durability,V3[vest].max,'old erroneous reset');
 assert.deepEqual(stow(A,legacy,vest),legacy,'old stow falsely leaves old item active');
 const oldNew=stow(A,equip(A,legacy,vest),vest);assert.equal(A.condition(oldNew,0,true).shieldDetails.torso.max,V3[vest].max,'old item resurrects');
 const view=B.project(legacy);assert.equal(view.wornArmor.armor.torso.key,vest);assert.equal(view.sceneCondition.shieldDetails.torso.value,0);
 const same=equip(B,legacy,vest);assert.equal(same.vitals.armor.torso.durability,0);assertLegacy(legacy,same);
 const un=stow(B,legacy,vest);assert.equal(un.vitals.armor.torso,null);assert.equal(un.vitals.armorReserve[vest],0);assertLegacy(legacy,un);
 assert.equal(B.project(un).wornArmor,undefined);assert.equal(B.condition(un,0,true).shieldDetails,undefined);
 assert.deepEqual(B.condition(un,0,true).shield,{value:7,max:30});
 const reset=equip(B,un,vest);assert.equal(reset.vitals.armor.torso.durability,0);assertLegacy(legacy,reset);
 const oldHead=oldRole('head',head,2,{slot:'head'}),h=equip(B,oldHead,head);assert.equal(h.vitals.armor.head.durability,2);assertLegacy(oldHead,h);
 const swapped=equip(B,legacy,other);assert.equal(swapped.vitals.armorReserve[vest],0);
 assert.equal(swapped.vitals.armor.torso.key,other);assertLegacy(legacy,swapped);
 const swappedOut=stow(B,swapped,other);assert.equal(swappedOut.vitals.armor.torso,null);assert.equal(swappedOut.vitals.armorReserve[vest],0);
 assert.equal(B.condition(swappedOut,0,true).protection,undefined);
 const back=equip(B,swappedOut,vest);assert.equal(back.vitals.armor.torso.durability,0);
 // Existing canonical active item beats old raw shadow; after stow the
 // shadow stays hidden and the legitimate current reserve is retained.
 const shadow={...legacy,vitals:{...legacy.vitals,armor:{torso:raw(other,4,{slot:'torso'})}}};
 assert.equal(B.project(shadow).wornArmor.armor.torso.key,other);assert.equal(B.condition(shadow,0,true).shieldDetails.torso.value,4);
 assert.equal(B.equip(shadow,vest).ok,false,'masked old catalog item must not default to full while a different piece is active');
 const shadowOut=stow(B,shadow,other);assert.equal(shadowOut.vitals.armor.torso,null);assert.equal(shadowOut.vitals.armorReserve[other],4);assertLegacy(shadow,shadowOut);
 assert.equal(B.project(shadowOut).wornArmor,undefined);assert.equal(B.condition(shadowOut,0,true).shieldDetails,undefined);
 assert.equal(B.equip(shadowOut,vest).ok,false,'unknown hidden old durability cannot refill');
 assert.equal(equip(B,shadowOut,other).vitals.armor.torso.durability,4);
 const empty={...legacy,vitals:{...legacy.vitals,armor:{torso:null}}};
 assert.equal(B.project(empty).wornArmor,undefined);assert.equal(B.equip(empty,vest).ok,false);assert.strictEqual(B.stow(empty,vest).actor,empty);
 const custom={...legacy,vitals:{natural:7,protection:{key:'custom-legacy',max:5,durability:2}}};
 assert.equal(B.project(custom).wornArmor,undefined);const customEq=equip(B,custom,vest);assertLegacy(custom,customEq);
 const customOut=stow(B,customEq,vest);assert.equal(customOut.vitals.armor.torso,null);assertLegacy(custom,customOut);assert.equal(B.condition(customOut,0,true).protection,undefined);
 for(const piece of [{...legacy.vitals.protection,durability:-1},{...legacy.vitals.protection,max:V3[vest].max+1},{...legacy.vitals.protection,slot:'head'}]){
  const bad={...legacy,vitals:{natural:7,protection:piece}},q=B.equip(bad,vest),s=B.stow(bad,vest);assert.equal(q.ok,false);assert.equal(s.ok,false);assert.strictEqual(q.actor,bad);assert.strictEqual(s.actor,bad);
 }
 const fresh={...legacy,vitals:{natural:7}};assert.equal(equip(B,fresh,vest).vitals.armor.torso.durability,V3[vest].max);
 const F=fixture();try{
  const otherBefore=F.row('two'),rawBefore=F.row('one');F.act('one','stow',vest);
  assert.equal(F.row('one').vitals.armor.torso,null);assert.equal(F.row('one').vitals.armorReserve[vest],0);assertLegacy(rawBefore,F.row('one'));
  F.act('one','issue',vest);assert.equal(F.row('one').vitals.armor.torso.durability,0);assertLegacy(rawBefore,F.row('one'));
  assert.deepEqual(F.row('two'),otherBefore);assert.equal(F.count(),2);
  assert.equal(F.view('two').me.wornArmor.armor.head.key,head);assert.equal(F.view('two').me.wornArmor.armor.torso,undefined);
  assert.equal(F.view('one').me.wornArmor.armor.torso.key,vest);
 }finally{F.sql.close()}
 console.log(JSON.stringify({nativeSQLite:true,oldMissingWornProjection:true,oldFullResetAndResurrection:true,knownLegacyZeroPreserved:true,oldFieldsAndOwnedCountPreserved:true,explicitEmptyMasksOld:true,unverifiedHiddenOldNoRefill:true,customRawPreserved:true,invalidLegacyFailsClosed:true,newFormatUnchanged:true,privateRoleReadback:true,productionWrites:0}));
}
native();
if(process.env.CHROMIUM_PATH){
 const F=fixture(),pageSource=`
 const catalog=${JSON.stringify(V3)},catalogItem=id=>catalog[id],WANTED_IMMUNITY_ID='fixture-unused';
 const pendingArmor=new Map(),weaponConfiscated=()=>false,catalogOwnershipLabel=()=> ' · 已拥有';
 const guideVehicle=()=>{},notice=()=>{},touchOptimistic=()=>{},update=()=>{},drawCatalogWeapon=()=>{},vehicleBay=()=>null;
 ${f.armorPanel.replaceAll('export ','')}
 ${f.renderer}
 ${f.stamp}
 ${f.protectionUI.replaceAll('export ','')}
 const el=id=>document.getElementById(id),hud=bindSceneCondition(el('hud')),worn=bindWornProtection(el('protection'),el('details'));
 let snapshot=null,stamp=null;
 function render(){
  const me=snapshot?.me,a=me?.armory;renderEquippedBar(a,me);
  el('catalog').replaceChildren(gearCard(catalog['vest-lv1'],a,me,true),gearCard(catalog['helmet-lv1'],a,me,true));
  hud(me?.sceneCondition);worn.update(snapshot,snapshot?.visualReturnScope);
 }
 async function refresh(force=false){
  snapshot=await fetch('/state?role='+el('role').value,{cache:'no-store'}).then(r=>r.json());
  const s=armorStamp(snapshot);if(force||s!==stamp){stamp=s;render()}else{hud(snapshot.me.sceneCondition);worn.update(snapshot,snapshot.visualReturnScope)}
 }
 async function post(op,{model}){
  const reply=await fetch('/cmd?role='+el('role').value,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op,model})});if(!reply.ok)throw Error(await reply.text());await refresh(true)
 }
 el('role').onchange=()=>refresh(true);el('refresh').onclick=()=>refresh(true);
 // Use the actual protection binder's background suspension, then obtain
 // a newly read same-role snapshot rather than persisting a local guess.
 el('suspend').onclick=()=>{worn.suspend(snapshot);worn.update(snapshot,snapshot.visualReturnScope)};
 refresh(true);
 `;
 const server=createServer(async(req,res)=>{
  const u=new URL(req.url,'http://127.0.0.1'),role=u.searchParams.get('role'),json=(n,b)=>{res.writeHead(n,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(b))};
  try{
   if(u.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end('<meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><style>button{padding:10px}canvas{display:none}article{padding:8px}meter{width:100px}</style><select id=role><option value=one>角色一</option><option value=two>角色二</option></select><button id=refresh>刷新</button><button id=suspend>模拟背景挂起</button><section id=hud><label>生命 <meter data-vital=health></meter><span data-vital-value></span></label><label>护盾 <meter data-vital=shield></meter><span data-vital-value></span></label><p data-scene-injury></p></section><p id=protection></p><p id=details></p><div id=equippedSlots></div><div id=catalog></div><script type=module src=/ui.js></script>');return}
   if(u.pathname==='/ui.js'){res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8'});res.end(pageSource);return}
   if(!['one','two'].includes(role))return json(403,{error:'fixture only'});
   if(req.method==='GET'&&u.pathname==='/state')return json(200,F.view(role));
   if(req.method==='POST'&&u.pathname==='/cmd'){
    let text='';for await(const c of req)text+=c;const q=JSON.parse(text);
    if(!['stow','issue','equip'].includes(q.op)||!Object.hasOwn(V3,q.model))return json(403,{error:'ordinary fixture only'});
    F.act(role,q.op,q.model);return json(200,{ok:true})
   }
   return json(404,{error:'not found'})
  }catch(e){return json(409,{error:e.message})}
 });server.listen(0,'127.0.0.1');await once(server,'listening');let browser;
 const {chromium}=createRequire(import.meta.url)('playwright');
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--disable-dev-shm-usage']});
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const wait=async(s,txt)=>page.waitForFunction(({s,txt})=>document.querySelector(s)?.textContent.includes(txt),{s,txt});
  await page.goto('http://127.0.0.1:'+server.address().port+'/');
  await wait('#catalog [data-model="vest-lv1"] small','已装备 · 耐久 0/12');
  await wait('#details','躯干 0/12');assert.equal(await page.locator('meter[data-vital="shield"]').getAttribute('max'),'42');
  await page.locator('#suspend').click();assert.equal(await page.locator('#protection').isVisible(),false);
  await page.locator('#refresh').click();await wait('#protection','耐久 0/12');await wait('#catalog [data-model="vest-lv1"] small','已装备 · 耐久 0/12');
  await page.locator('#equippedSlots [data-slot="vest"]').getByRole('button',{name:'卸下'}).click();
  await wait('#equippedSlots [data-slot="vest"]','未穿防弹衣');assert.equal(await page.locator('#protection').isVisible(),false);
  assert.equal(await page.locator('meter[data-vital="shield"]').getAttribute('max'),'30');
  await page.reload();await wait('#equippedSlots [data-slot="vest"]','未穿防弹衣');
  await page.locator('#catalog [data-model="vest-lv1"]').getByRole('button',{name:'装备'}).click();
  await wait('#catalog [data-model="vest-lv1"] small','已装备 · 耐久 0/12');
  await page.locator('#role').selectOption('two');await wait('#catalog [data-model="helmet-lv1"] small','已装备 · 耐久 3/10');
  await wait('#equippedSlots [data-slot="vest"]','未穿防弹衣');await wait('#details','头部 3/10');assert.ok(!(await page.locator('#details').textContent()).includes('躯干'));
  await page.locator('#role').selectOption('one');await wait('#catalog [data-model="vest-lv1"] small','已装备 · 耐久 0/12');
  await wait('#equippedSlots [data-slot="helmet"]','未戴头盔');assert.equal(F.count(),2);assert.equal(F.row('one').vitals.armor.torso.durability,0);
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({browser:true,viewport:[390,844],actualPublicArmorCardAndEquippedBar:true,actualHudAndProtectionBinder:true,actualOwnerSlicesLocalHttp:true,backgroundReprojection:true,stowReloadNoResurrection:true,zeroReequip:true,roleSwitchNoLeak:true,syntheticActions:2,productionWrites:0}));
 }finally{await browser?.close();await new Promise(r=>server.close(r));F.sql.close()}
}
