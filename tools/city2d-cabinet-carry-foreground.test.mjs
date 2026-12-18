import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {setImmediate as tick} from 'node:timers/promises';
import {create,act} from '../development/society/model.mjs';
import {guest,sandbox} from '../development/society/preview.mjs';
import {readState,writeState} from '../development/society/storage.mjs';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
import {cabinetTool,counters,loanItemName,cabinetVisit,industries} from '../site/city2d-jobs.js';

const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const src=read('../site/city2d-pocket.js');
const manifest=JSON.parse(read('../development/release/r134-cabinet-carry-preflight.json'));
const old=[...manifest.hunks].reverse().reduce((s,h)=>{
 assert.equal(s.split(h.replacement).length,2);return s.replace(h.replacement,h.old)
},src);
function between(s,a,b){
 assert.equal(s.split(a).length,2,a);const start=s.indexOf(a),end=s.indexOf(b,start+a.length);
 assert.ok(end>start,b);return s.slice(start,end)
}
function gate(){let release;const ready=new Promise(r=>{release=r});return {release,ready}}
const at=1700000000000;
async function fixture(){
 const env=sandbox(),app=world63OwnerEntry({}),origin='https://cabinet-foreground-only.invalid',api='/api/world/world63/society';
 try{
  const {db,XILE_DB}=env;
  Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
   WORLD_CLOCK:{fetch:()=>Response.json({worldMs:at,motionMs:1900,rate:1.5,paused:false,
    protocol:'world63-dual-phase-v1',revision:3})}});
  const a=await guest(db),b=await guest(db),s=create(at);
  for(const u of [a,b])act(s,u.id,{type:'stride',run:false});
  Object.assign(s.people[a.id],{cid:'fixture-cabinet-role-a',generation:2});
  Object.assign(s.people[b.id],{cid:'fixture-cabinet-role-b',generation:2});
  const seed=XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(
   '','national-initial-world.formal.v1','initial-national-world',0,1,at-60_000);
  await XILE_DB.batch([seed,...writeState(XILE_DB,s,1)]);
  const send=async(u,body,tail='')=>{
   const r=await app.fetch(new Request(origin+api+tail,{
    headers:{Origin:origin,Cookie:'__Host-xile_session='+u.token,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},
    ...(body?{method:'POST',body:JSON.stringify(body)}:{})
   }),env);
   assert.equal(r.status,200);return r.json()
  };
  // Use only existing game-local loan and virtual indoor position validation.
  await send(a,{room:'district-0-11:1',x:166,y:236},'/presence');
  const taken=await send(a,{type:'counter',choice:'borrowTool',firm:11,tool:'camera',request:'fixture-cabinet-camera-first'});
  assert.equal(taken.me.carried.tool,'camera');
  return {a,b,db,send,count:u=>db.prepare('SELECT count(*) n FROM society_receipts WHERE actor=?').get(u.id).n,
   head:()=>readState(XILE_DB)};
 }catch(e){env.db.close();throw e}
}

function mount(code,frame,readExisting){
 const fixed=code.includes('export function createCabinetCarryDisplay'),rows=[];
 const shape=()=>({replaceChildren(){rows.length=0},querySelector(){return null},children:[]});
 let data=frame,scope=frame.visualReturnScope,sharedReads=0,ownerReads=0,last=Promise.resolve();
 const hiddenNode={hidden:false,events:{}},dialog={open:true,querySelector:()=>null};
 const bindings={state:()=>data,officialIdentity:()=>scope,document:{get hidden(){return hiddenNode.hidden},
  addEventListener:(name,fn)=>{hiddenNode.events[name]=fn}},dialog,equipment:shape(),cabinetTool,counters,loanItemName,cabinetVisit,industries,
  make:(host,kind,textContent)=>{const n={kind,textContent,prepend(){}};if(kind==='p')rows.push(n);return n},
  post:(...args)=>{
   assert.deepEqual(args,[],'foreground revalidation is only the existing read');
   sharedReads++;
   last=readExisting().then(result=>{data=result;runtime.renderMapBag();return result});
   return last
  },refreshOwnerEquipment:async()=>{ownerReads++;return null}};
 const guards=between(code,'  if(!official||!ownerGear||!dialog.open)return;', '  ownerCollection?.reconcile();');
 const render=between(code,' function renderMapBag(){',' const officialUse=createOfficialBackpackUse();');
 const vis=between(code,"  document.addEventListener('visibilitychange',()=>{\n   if(document.hidden){clearNotebook();wornProtection.suspend(state())",
  "  window.addEventListener('pagehide'");
 const helper=fixed?between(code,'export function createCabinetCarryDisplay(isKnownTool){','export function pocket(').replace(/^export /,''):'';
 const readRoutine=fixed?between(code,' function refreshBagCarry(force=false){',' const make=(parent,tag,label)=>{'):'';
 const runtime=new Function('f',
  'const {state,officialIdentity,document,dialog,equipment,cabinetTool,counters,loanItemName,cabinetVisit,industries,make,post,refreshOwnerEquipment}=f;\n'+
  'const official=true,ownerGear={},localEnabled=false,clearNotebook=()=>{},wornProtection={suspend(){}},refreshShelf=()=>{};\n'+
  'const mapBackpackRows=()=>[],counts=()=>{},publicKit={replaceChildren(){}},toolsTitle={},mapItems={children:[]},list={};\n'+
  'const clearOfficial=()=>{shownCabinetScope=null;equipment.replaceChildren()},atCounter=()=>false,loanArt=()=>{throw Error("expected a real registered tool")};\n'+
  'let shownCabinetScope=null,cabinetRead=null;\n'+helper+
  (fixed?'const cabinetView=createCabinetCarryDisplay(q=>!!(Number.isSafeInteger(q?.firm)&&q.firm>=0&&cabinetTool(q.tool,q.firm%12)));\n':'')+
  readRoutine+'function syncOwnerEquipment(){\n'+guards+'\n}\n'+render+'\n'+vis+
  '\nreturn {renderMapBag,syncOwnerEquipment};')(bindings);
 return {render:()=>runtime.renderMapBag(),scope(newScope){scope=newScope;runtime.syncOwnerEquipment()},
  patch(dataNext,newScope=scope){data=dataNext;scope=newScope;runtime.renderMapBag()},
  visibility(hidden){hiddenNode.hidden=hidden;hiddenNode.events.visibilitychange()},
  ready:()=>last,rows:()=>rows.map(n=>n.textContent),reads:()=>sharedReads,oldReads:()=>ownerReads};
}

test('registered ordinary camera display withholds the old foreground frame and restores the same title immediately on verified read',async()=>{
 const f=await fixture(),held=gate();let ui;
 try{
  const before=await f.head(),frame=await f.send(f.a);
  assert.equal(frame.readOnly,true);assert.equal(frame.preview,false);assert.match(frame.visualReturnScope,/^[a-f0-9]{64}$/);
  assert.equal(frame.me.carried.tool,'camera');
  const baseline=mount(old,frame,()=>{throw Error('old did not request ordinary foreground proof')});
  baseline.render();baseline.visibility(true);baseline.visibility(false);
  assert.deepEqual(baseline.rows(),['拍立得 · 手持'],'old revives a cached row before any joint world read');
  assert.equal(baseline.reads(),0);
  ui=mount(src,frame,async()=>{await held.ready;return f.send(f.a)});
  ui.render();assert.deepEqual(ui.rows(),['拍立得 · 手持']);
  ui.visibility(true);assert.deepEqual(ui.rows(),[]);
  ui.visibility(false);await tick();
  assert.deepEqual(ui.rows(),['正在核对已领用器材。']);
  assert.equal(ui.reads(),1);
  assert.deepEqual(await f.head(),before,'waiting has no inventory mutation');
  held.release();await ui.ready();
  assert.deepEqual(ui.rows(),['拍立得 · 手持'],'do not wait an extra timer after the actual verified result');
  assert.equal(ui.reads(),1);
  assert.deepEqual(await f.head(),before);
  assert.equal(f.count(f.a),1);assert.equal(f.count(f.b),0);
 }finally{held.release();await ui?.ready();f.db.close()}
});

test('a changed authoritative scope clears the old hand row and a delayed old valid-world result cannot bring it back',async()=>{
 const f=await fixture(),held=gate();let ui;
 try{
  const a=await f.send(f.a),b=await f.send(f.b);
  assert.notEqual(a.visualReturnScope,b.visualReturnScope);
  assert.equal(b.me.carried,undefined);
  ui=mount(src,a,async()=>{await held.ready;return f.send(f.a)});
  ui.render();assert.deepEqual(ui.rows(),['拍立得 · 手持']);
  ui.scope(b.visualReturnScope);assert.deepEqual(ui.rows(),[],'explicit scope change clears old row before a new render');
  ui.patch(a,a.visualReturnScope);ui.visibility(true);ui.visibility(false);await tick();
  assert.equal(ui.reads(),1);
  ui.patch(b,b.visualReturnScope);
  assert.deepEqual(ui.rows(),['当前没有正式领用或拾获的装备。']);
  held.release();await ui.ready();
  assert.ok(ui.rows().every(text=>!text.includes('拍立得')));
  assert.equal((await f.send(f.a)).me.carried.ticket,a.me.carried.ticket);
  assert.equal((await f.send(f.b)).me.carried,undefined);
  assert.equal(f.count(f.a),1);assert.equal(f.count(f.b),0);
 }finally{held.release();await ui?.ready();f.db.close()}
});

test('an unconfirmed foreground read cannot recreate the old hand row, and does not change the real loan',async()=>{
 const f=await fixture();
 try{
  const before=await f.head(),frame=await f.send(f.a);
  const ui=mount(src,frame,async()=>null);
  ui.visibility(true);ui.visibility(false);await tick();await ui.ready();
  assert.equal(ui.reads(),1);
  assert.ok(ui.rows().every(text=>!text.includes('拍立得')));
  ui.patch(frame,frame.visualReturnScope);
  assert.deepEqual(ui.rows(),['正在核对已领用器材。'],'old cached object stays withheld');
  assert.deepEqual(await f.head(),before);
 }finally{f.db.close()}
});
