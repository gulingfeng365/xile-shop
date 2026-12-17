import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {incidentView} from '../development/society/incidents.mjs';
import {sceneCondition} from '../development/society/player-scene-condition.mjs';
import {bindSceneCondition,privateRecoveryReadout,sceneReadoutAllowed} from '../site/city2d-scene-condition.js';
import {streetReentryStatus,visualReturnMemory} from '../site/city2d-visual-return.js';

const now=1_760_000_000_000;
const saved=(actor)=>({...actor,sceneCondition:sceneCondition(actor,now)});

test('legacy profile data can claim 100 health for a malformed record, but the official private readout agrees with the scene HUD',()=>{
 const person=Object.freeze({display:'读数用角色',health:null,energy:61,fitness:50,vitals:{natural:13}});
 const legacy=incidentView({now,people:{fixture:person}},person,'fixture').life;
 assert.equal(legacy.health,100,'reproduces the misleading legacy display value');
 const snapshot=saved(person);
 assert.equal(snapshot.sceneCondition.health,null);
 assert.equal(privateRecoveryReadout(snapshot),'生命未核对 · 护盾 13/30 · 体力 61/100');
});

test('show only the returned numbers after ordinary rest or care, and keep shield separate from energy and life',()=>{
 const initial={health:35,energy:65,fitness:50,vitals:{natural:7,protection:{key:'fictional-worn-item',max:12,durability:0}}};
 const confirmedRest={...initial,energy:95},confirmedCare={...initial,energy:100,health:70};
 assert.equal(privateRecoveryReadout(saved(initial)),'生命 35/100（重伤） · 护盾 7/42 · 体力 65/100');
 assert.equal(privateRecoveryReadout(saved(confirmedRest)),'生命 35/100（重伤） · 护盾 7/42 · 体力 95/100');
 assert.equal(privateRecoveryReadout(saved(confirmedCare)),'生命 70/100（轻伤） · 护盾 7/42 · 体力 100/100');
 assert.equal(initial.health,35);
 assert.equal(initial.vitals.protection.durability,0);
});

test('actual zero survives; bad values and unconfirmed health never become full gauges or an injury stage',()=>{
 assert.equal(privateRecoveryReadout(saved({health:0,energy:0,vitals:{natural:0}})),
  '生命 0/100 · 护盾 0/30 · 体力 0/100');
 assert.equal(privateRecoveryReadout(saved({health:'12',energy:Infinity,vitals:{natural:999}})),
  '生命未核对 · 护盾未核对 · 体力未核对');
 assert.equal(privateRecoveryReadout(saved({health:100,energy:99.99})),
  '生命 100/100 · 护盾 30/30 · 体力 99.9/100');
});

test('the private tab uses only the confirmed official view; rest labels identify the affected resource',()=>{
 const page=readFileSync(new URL('../site/city2d-society.js',import.meta.url),'utf8');
 const errands=readFileSync(new URL('../site/city2d-trades.js',import.meta.url),'utf8');
 assert.match(page,/sceneReadoutAllowed\(\{hidden:document\.hidden,formal:true,scope:visualReturnScope,rejected:sessionRejected\}\)/);
 assert.match(page,/visible&&admittedReadoutScope\(visualReturnScope\)&&data\?\.me&&data\?\.life/);
 assert.match(page,/pagehide',clearPrivateRecovery/);
 assert.match(page,/visualReturnScope=null;npcAgeOrigin=null;clearPrivateRecovery\(\)/);
 assert.match(page,/医院护理可恢复生命和体力，不补护盾/);
 assert.match(page,/休息 · 补体力','rest'/);
 assert.match(errands,/最多补 30 体力/);
});

function assembledRecovery(){
 const src=readFileSync(new URL('../site/city2d-society.js',import.meta.url),'utf8');
 const main=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const part=(start,end)=>{
  const a=src.indexOf(start),b=src.indexOf(end,a+1);
  assert.ok(a>=0&&b>a,'missing current render path '+start);
  return src.slice(a,b)
 };
 const scope='a'.repeat(64),other='b'.repeat(64),state={scope:null,rejected:false};
 const memory=visualReturnMemory({storage:()=>({getItem:()=>null}),walkable:()=>true});
 const events=new Map(),page=new Map(),closed=new Map(),document={hidden:false,addEventListener:(name,fn)=>events.set(name,fn)};
 const paragraph={textContent:''},body={querySelector:()=>paragraph},window={addEventListener:(name,fn)=>page.set(name,fn)};
 const dialog={open:false,addEventListener:(name,fn)=>closed.set(name,fn)};
 const make=new Function('E','document','window','dialog','body','sceneReadoutAllowed','privateRecoveryReadout','admittedReadoutScope',
  'let data,visualReturnScope,sessionRejected;const tab=3,journal={reset(){}};\n'+
  part(' const recoveryUnknown=', ' const ambientRoadClock=')+
  part(' if(journal){',' function renderOfficialShelf()')+
  'return {privateRecoveryDetail,receive(view,scope,rejected){data=view;visualReturnScope=scope;sessionRejected=rejected;refreshPrivateRecovery()}}');
 const result=make(state,document,window,dialog,body,sceneReadoutAllowed,privateRecoveryReadout,value=>memory.matches(value));
 const rows={};for(const vital of ['health','shield']){
  const count={textContent:''},parentElement={hidden:true,querySelector:()=>count};
  rows[vital]={meter:{dataset:{vital},value:0,max:100,parentElement},count};
 }
 const injury={textContent:'',hidden:true},panel={hidden:true,querySelectorAll:()=>Object.values(rows).map(({meter})=>meter),querySelector:()=>injury};
 const paint=bindSceneCondition(panel);
 const frame=()=>{
  const status=streetReentryStatus({painted:true,clockReady:true,pending:false,scope:state.scope,locked:memory.locked()});
  if(status==='ready')memory.observe(state.scope);
  const allow=status==='ready'&&!memory.locked()&&sceneReadoutAllowed({hidden:document.hidden,formal:true,scope:state.scope,rejected:state.rejected});
  paint(allow?state.view?.me?.sceneCondition:null)
 };
 const receive=(view,s=scope,rejected=false)=>{
  Object.assign(state,{view,scope:s,rejected});result.receive(view,s,rejected)
 };
 return {state,main,document,events,page,closed,memory,scope,other,frame,receive,paragraph,rows,injury,panel}
}
const returnedView=(health,energy,shield)=>Object.freeze({
 me:Object.freeze(saved({health,energy,fitness:50,vitals:{natural:shield}})),
 life:{fitness:50,health:100}
});

test('assembled recovery and map agree on life and shield, while authorized rest changes only the separate energy value',()=>{
 const a=assembledRecovery();
 const initial=returnedView(35,65,7);
 a.receive(initial);
 assert.equal(a.paragraph.textContent,'角色状态尚未核对。','the recovery panel waits for the canonical map admission');
 a.frame();a.receive(initial);
 assert.equal(a.rows.health.count.textContent,'35/100');assert.equal(a.rows.shield.count.textContent,'7/30');
 assert.equal(a.injury.textContent,'重伤');
 assert.equal(a.paragraph.textContent,'体魄 50 · 生命 35/100（重伤） · 护盾 7/30 · 体力 65/100');
 const rested=returnedView(35,95,7);
 a.receive(rested);a.frame();
 assert.equal(a.rows.health.count.textContent,'35/100');assert.equal(a.rows.shield.count.textContent,'7/30');
 assert.equal(a.paragraph.textContent,'体魄 50 · 生命 35/100（重伤） · 护盾 7/30 · 体力 95/100');
 a.receive(returnedView(null,0,0));a.frame();
 assert.equal(a.rows.health.count.textContent,'');assert.equal(a.rows.shield.count.textContent,'0/30');
 assert.equal(a.injury.textContent,'');assert.equal(a.paragraph.textContent,'体魄 50 · 生命未核对 · 护盾 0/30 · 体力 0/100');
});

test('assembled recovery clears alongside the map on background, and never follows a different valid account in the same view',()=>{
 const a=assembledRecovery(),initial=returnedView(79,60,12);
 a.receive(initial);a.frame();a.receive(initial);
 a.document.hidden=true;a.events.get('visibilitychange')();a.frame();
 assert.equal(a.panel.hidden,true);assert.equal(a.paragraph.textContent,'角色状态尚未核对。');
 a.document.hidden=false;a.events.get('visibilitychange')();a.frame();
 assert.equal(a.rows.health.count.textContent,'79/100');assert.match(a.paragraph.textContent,/生命 79\/100/);
 a.page.get('pagehide')();assert.equal(a.paragraph.textContent,'角色状态尚未核对。');
 a.page.get('pageshow')({persisted:true});assert.match(a.paragraph.textContent,/生命 79\/100/);
 a.receive(returnedView(12,89,2),a.other);
 assert.equal(a.paragraph.textContent,'角色状态尚未核对。','a distinct well-formed scope must not paint before the frame catches up');
 a.frame();assert.equal(a.memory.locked(),true);assert.equal(a.panel.hidden,true);
 a.receive(initial);a.frame();
 assert.equal(a.panel.hidden,true);assert.equal(a.paragraph.textContent,'角色状态尚未核对。','even an older valid response cannot unlock the page');
 assert.match(a.main,/joinWalk,scope=>visualReturn\?\.matches\(scope\)===true/);
 assert.match(a.main,/state==='identity-changed'\|\|state==='ready'&&!resumeStreetView\(\)/);
});
