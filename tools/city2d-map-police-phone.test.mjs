import test from 'node:test';
import assert from 'node:assert/strict';
import {setTimeout as sleep} from 'node:timers/promises';
import {readFileSync} from 'node:fs';
import {create,act} from '../development/society/model.mjs';
import {guest,sandbox} from '../development/society/preview.mjs';
import {readState,writeState} from '../development/society/storage.mjs';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
import {installWorld63Phone,normalizeMapPoliceDesk,mapPoliceRequest,createMapPoliceSubmission} from '../site/city2d-pocket.js';

test('map accepts only real scoped game call types and checked server receipts',()=>{
 assert.equal(mapPoliceRequest('911'),null);
 assert.equal(mapPoliceRequest('__proto__'),null);
 assert.deepEqual(mapPoliceRequest('property'),{type:'legal',op:'call',kind:'property'});
 assert.equal(normalizeMapPoliceDesk({paused:false,revision:0}),null);
 assert.equal(normalizeMapPoliceDesk({paused:false,atScene:true,revision:0,call:{
  at:1700000000000,reason:'请求协助',status:'dispatched',locationAttached:true
 }}),null);
});

test('true scoped 1.5x Worker and map phone UI: read does not submit, explicit call creates one private receipt',async()=>{
 const nodes=new Map();
 class Element{
  constructor(){this.children=[];this.handlers={};this.open=false}
  setAttribute(name,value){this[name]=value;if(name==='id')nodes.set(value,this)}
  append(...children){this.children.push(...children)}
  replaceChildren(...children){this.children=children}
  addEventListener(name,fn){this.handlers[name]=fn}
  showModal(){this.open=true}
  close(){this.open=false;this.handlers.close?.()}
  emit(name){return this.handlers[name]?.({preventDefault(){}})}
 }
 const env=sandbox(),savedDocument=globalThis.document;
 globalThis.document={createElement:()=>new Element()};
 try{
  const clock={worldMs:1700000000000,motionMs:1900,paused:false,rate:1.5,protocol:'world63-dual-phase-v1',revision:3};
  Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
   WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
  const a=await guest(env.db),b=await guest(env.db),s=create(clock.worldMs);
  for(const u of [a,b])act(s,u.id,{type:'shop',firm:6,price:18});
  await env.XILE_DB.batch(writeState(env.XILE_DB,s,1));
  const owner=world63OwnerEntry({}),origin='https://xile-map-call.invalid',path='/api/world/world63/society';
  // Use the actual browser owner adapter's narrow ordinary-call classification
  // rather than claiming a bare decoded error proves that nothing was written.
  const adapterSource=readFileSync(new URL('../site/city2d-society.js',import.meta.url),'utf8');
  const start=adapterSource.indexOf('function responseFormat('),end=adapterSource.indexOf('// A malformed/redirected edge response',start);
  assert.ok(start>=0&&end>start);
  const {ordinaryCallDefiniteRejection,societyCommandFailure}=new Function(adapterSource.slice(start,end)+';return {ordinaryCallDefiniteRejection,societyCommandFailure}')();
  let actor=a,reads=0,writes=0,positionChecks=0,unstable=false;
  const fetcher=async(command,actorAtStart=actor)=>{
   if(command)writes++;else reads++;
   const r=await owner.fetch(new Request(origin+path+(command?'':'?feed=police'),{
    method:command?'POST':'GET',headers:{Origin:origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',
     Cookie:'__Host-xile_session='+actorAtStart.token},
    ...(command?{body:JSON.stringify({...command,request:'map-phone-'+writes})}:{})
   }),env);
   const decoded=await r.json();
   return command&&!r.ok?societyCommandFailure(command,decoded.error,ordinaryCallDefiniteRejection(command,r,decoded)):decoded;
  };
  const dialog=new Element(),link=new Element(),frame={remove(){this.removed=true}};
  const button=(label,onclick)=>Object.assign(new Element(),{textContent:label,onclick});
  const scope=()=>actor?.id,refreshPosition=async()=>{positionChecks++;if(unstable)actor=b;return true};
  const submitPolice=createMapPoliceSubmission({scope,refreshPosition,submit:fetcher});
  const reconcile=installWorld63Phone({link,dialog,frame,button,scope,
   refreshPosition,submit:()=>assert.fail('official submitPolice must not be bypassed'),submitPolice,fetchDesk:()=>fetcher()});
  const opts=nodes.get('world63PoliceReasons').children,status=nodes.get('world63PoliceStatus'),receipt=nodes.get('world63PoliceReceipt');
  async function until(predicate){
   const deadline=Date.now()+3000;
   while(Date.now()<deadline){if(predicate())return;await sleep(4)}
   assert.fail('timed out: '+status.textContent);
  }
  assert.ok(frame.removed);assert.equal(link.textContent,'手机');
  assert.equal(dialog.children.at(-1).children[0].href,'/phone?app=calls');
  link.emit('click');
  await until(()=>opts.every(b=>!b.disabled));
  assert.equal(writes,0);
  assert.equal(reads,1);
  const before=env.db.prepare('SELECT balance FROM users WHERE id=?').get(a.id).balance;
  await opts[2].onclick();
  assert.match(receipt.textContent,/请求协助.*待核实.*未附游戏内位置/);
  assert.equal(positionChecks,1);assert.equal(writes,1);assert.equal(reads,2);
  assert.equal(env.db.prepare('SELECT balance FROM users WHERE id=?').get(a.id).balance,before);
  assert.equal(env.db.prepare('SELECT COUNT(*) n FROM society_receipts WHERE actor=?').get(a.id).n,1);
  await opts[2].onclick();
  assert.match(status.textContent,/已收到|稍后/);
  assert.equal(env.db.prepare('SELECT COUNT(*) n FROM society_receipts WHERE actor=?').get(a.id).n,1);
  actor=b;reconcile();
  assert.equal(dialog.open,false);assert.equal(receipt.hidden,true);
  link.emit('click');await until(()=>opts.every(b=>!b.disabled));assert.equal(receipt.hidden,true);
  dialog.close();actor=a;link.emit('click');await until(()=>receipt.textContent.includes('请求协助'));
  const beforeRace=writes;
  unstable=true;await opts[0].onclick();
  assert.equal(writes,beforeRace,'A changed role cannot submit a call from the previous role’s phone');
  reconcile();
  assert.equal(receipt.hidden,true);
  const final=(await readState(env.XILE_DB)).state;
  assert.equal(final.people[b.id].policeCall??null,null);
  assert.equal(final.people[a.id].armory?.case??null,null,'manual call never causes fake police dispatch');
 }finally{if(savedDocument===undefined)delete globalThis.document;else globalThis.document=savedDocument;env.db.close()}
});
