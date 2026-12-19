// Read-only formal-shaped game views and actual private backpack opener.
// No combat, medical action, realism simulation, real accounts or purchases.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {create,act} from './model.mjs';
import {guest,sandbox} from './preview.mjs';
import {readState,writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {bindWornProtection,bindSceneCondition} from '../../site/city2d-scene-condition.js';

const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const pocket=read('../../site/city2d-pocket.js'),html=read('../../site/open-world.html');
function part(s,a,b){
 const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return s.slice(i,j)
}
// These are siblings; native showModal leaves the original map status outside
// the dialog. Mount only the existing ordinary private status/router wiring.
const outer=part(html,'<section hidden id="world63Condition"','</section>');
assert.match(outer,/data-vital="health"/);assert.match(outer,/data-vital="shield"/);
assert.doesNotMatch(part(html,'<dialog id="inventory"','</dialog>'),/data-vital/);
const mountStatus=part(pocket,'  ownerCollection=bindOwnerDisplayCollection(collection,{identity:activeScope,visible:collectionVisible,install});',
 "  toolsTitle=make(profile,'h3','公共器材');");
const scopeGate=part(pocket,'  if(!official||!ownerGear||!dialog.open)return;','  const superWalkOn=');
const opener=part(pocket,' open.onclick=()=>{',' for(const [item,name,hint]');
function mount(initial){
 let snap=initial,scope=snap.visualReturnScope;
 function shape(label=''){
  let value=label;
  return {attrs:{},hidden:false,children:[],writes:0,
   get textContent(){return value},set textContent(v){value=v;this.writes++},
   setAttribute(k,v){this.attrs[k]=v},append(...n){this.children.push(...n)}}
 }
 const profile=shape(),dialog={open:false,showModal(){this.open=true}};
 const f={profile,dialog,open:{},official:true,ownerGear:shape(),collection:shape(),document:{hidden:false},collectionVisible:()=>true,
  activeScope:()=>scope,officialIdentity:()=>scope,state:()=>snap,install:null,
  bindOwnerDisplayCollection:()=>({reconcile(){}}),clear(){},refreshShelf(){},refreshOwnerEquipment(){},
  bindWornProtection,make:(parent,tag,label)=>{const node=shape(label);parent.append(node);return node}};
 const app=new Function('f','with(f){let ownerCollection,wornProtection,equipment;'+mountStatus+
  '\nfunction sync(){'+scopeGate+'}const renderMapBag=()=>sync();'+opener+'return {sync,wornProtection}}')(f);
 f.open.onclick();
 return {dialog,profile,tick:app.sync,row:k=>profile.children.find(n=>Object.hasOwn(n.attrs,k)),
  background(){f.document.hidden=true;app.wornProtection.suspend(snap);app.sync()},
  foreground(){f.document.hidden=false;app.sync()},
  update(s){snap=s;scope=s.visualReturnScope;app.sync()}};
}
function mapRead(sc){
 const meters=['health','shield','protection'].map(vital=>{
  const count={textContent:''};
  return {dataset:{vital},value:0,max:100,parentElement:{hidden:true,querySelector:()=>count},count}
 });
 const status={hidden:true,querySelectorAll:()=>meters};
 bindSceneCondition(status)(sc);return Object.fromEntries(meters.map(m=>[m.dataset.vital,m.count.textContent]))
}

const at=1700000000000,origin='https://isolated-vitals-pane.invalid',api='/api/world/world63/society';
async function game(t){
 const env=sandbox(),{db,XILE_DB}=env;t.after(()=>db.close());
 const actors=await Promise.all([guest(db),guest(db),guest(db)]),state=create(at);
 const samples=[
  {energy:28,health:100,fitness:50,vitals:{natural:0,protection:{key:'fixture-game-protection',durability:0,max:18}}},
  {energy:72,health:94,fitness:50,vitals:{natural:12}},
  {energy:33,health:null,fitness:50,vitals:{natural:null}}
 ];
 actors.forEach((user,i)=>{
  act(state,user.id,{type:'stride',run:false});
  Object.assign(state.people[user.id],samples[i],{cid:'ordinary-vital-fixture-'+i,generation:1})
 });
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:at,motionMs:1800,rate:1.5,paused:false,protocol:'world63-dual-phase-v1',revision:3})}});
 await XILE_DB.batch([XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(
  '','national-initial-world.formal.v1','initial-national-world',0,1,at-60_000),...writeState(XILE_DB,state,1)]);
 async function get(i){
  const r=await world63OwnerEntry({}).fetch(new Request(origin+api,{
   headers:{Origin:origin,Cookie:'__Host-xile_session='+actors[i].token,'X-Xile-Map-Mode':'national-63'}
  }),env);
  assert.equal(r.status,200);assert.match(r.headers.get('Cache-Control'),/no-store/);
  return r.json()
 }
 return {get,head:()=>readState(XILE_DB),funds:()=>db.prepare('SELECT deposit FROM bank_accounts ORDER BY user_id').all()};
}

test('real ordinary player view shows confirmed life 100 and shield 0 in the opened private backpack with a separate exhausted row',async t=>{
 const g=await game(t),b=await g.head(),money=g.funds(),own=await g.get(0);
 assert.equal(own.me.energy,28);assert.equal(own.me.sceneCondition.injury,undefined,'ordinary fatigue is not a guessed injury');
 assert.deepEqual(mapRead(own.me.sceneCondition),{health:'100/100',shield:'0/48',protection:'0/18'});
 const ui=mount(own);assert.equal(ui.dialog.open,true);
 assert.match(ui.row('data-worn-protection').textContent,/耐久 0\/18.*已耗尽/);
 const both=ui.row('data-backpack-vitals');assert.ok(both,'original modal lacks the two authoritative readings');
 assert.equal(both.hidden,false);assert.equal(both.textContent,'生命值 100/100 · 护盾值 0/48');
 assert.equal(both.attrs['aria-live'],undefined);
 const writes=both.writes;ui.tick();ui.tick();assert.equal(both.writes,writes);
 assert.deepEqual(await g.head(),b);assert.deepEqual(g.funds(),money);
});

test('an unarmored own view, a different unknown own view, and withheld cached reads do not tell the same story',async t=>{
 const g=await game(t),known=await g.get(1),unknown=await g.get(2);
 assert.notEqual(known.visualReturnScope,unknown.visualReturnScope);
 assert.equal(known.me.sceneCondition.protection,undefined);
 assert.deepEqual(mapRead(known.me.sceneCondition),{health:'94/100',shield:'12/30',protection:''});
 const ui=mount(known),rows=ui.row('data-backpack-vitals'),armor=ui.row('data-worn-protection');
 assert.ok(rows);assert.equal(rows.textContent,'生命值 94/100 · 护盾值 12/30');assert.equal(armor.hidden,true);
 ui.background();assert.equal(rows.hidden,true);assert.equal(rows.textContent,'');assert.equal(armor.hidden,true);
 ui.foreground();assert.equal(rows.hidden,true,'a hidden exact cached snapshot is withheld until verified read');
 ui.update(await g.get(1));assert.equal(rows.hidden,false);assert.match(rows.textContent,/护盾值 12\/30/);
 ui.update(unknown);
 assert.deepEqual(mapRead(unknown.me.sceneCondition),{health:'',shield:'',protection:''});
 assert.equal(rows.hidden,true);assert.equal(rows.textContent,'');assert.equal(armor.hidden,true);
});
