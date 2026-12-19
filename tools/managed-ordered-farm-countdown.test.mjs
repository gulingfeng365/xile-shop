import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from '../development/society/preview.mjs';
import worker from '../development/society/worker.mjs';
import {outdoorFarmTrial as field} from '../site/city2d-farm-sites.js';
import {national} from '../site/city2d-grid.js';
import {mountManagedSeedFarm} from '../site/city2d-ordered-farm-preview.js';
import {enableManagedOrderedFarm,seedApplicationPath as seed} from './managed-ordered-farm-application.mjs';

const node=()=>({
 open:false,children:[],dataset:{},listeners:{},
 append(n){this.children.push(n)},replaceChildren(...items){this.children=items},
 addEventListener(name,fn){(this.listeners[name]??=[]).push(fn)},
 dispatchEvent(e){this.last=Promise.all((this.listeners[e.type]??[]).map(fn=>fn(e)));return true}
});
(national?test:test.skip)('the existing managed field countdown survives reopen and pause without harvesting',async t=>{
 const env=sandbox(':memory:');t.after(()=>env.db.close());
 const origin='http://127.0.0.1',soc='/api/world/society',reader=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
 const [a,b]=await Promise.all([guest(env.db),guest(env.db)]);
 let now=0,paused=false;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50,paused});
 await assert.rejects(()=>enableManagedOrderedFarm(env,worker,reader,{database:'prod.sqlite',managed:true}),/memory-only/);
 await assert.rejects(()=>enableManagedOrderedFarm(env,worker,reader,{database:':memory:',managed:false}),/memory-only/);
 const app=await enableManagedOrderedFarm(env,worker,reader,{database:':memory:',managed:true});
 app.seedNewGuest(a.id);
 const req=(who,path,body)=>app.fetch(new Request(origin+path,{
  ...(body?{method:'POST',body:JSON.stringify(body)}:{}),
  headers:{origin,'content-type':'application/json',cookie:'trial_id='+who.token}
 }));
 async function response(who,url,body,status=200){
  const r=await req(who,url,body);assert.equal(r.status,status,await r.clone().text());return r.json();
 }
 const place=(who,x)=>response(who,soc+'/presence',{room:field.room,x,y:field.y});
 const opener=node(),bag=node(),html=node();
 const document={documentElement:html,getElementById:id=>id==='pocket'?opener:id==='inventory'?bag:null,createElement:node};
 const request=(url,body)=>req(a,url,body);
 assert.equal(mountManagedSeedFarm(document,{request}),false);
 html.dataset.orderedFarmPreview='memory-v1';
 assert.equal(mountManagedSeedFarm(document,{request}),true);
 const shelf=bag.children.find(n=>Object.hasOwn(n.dataset,'managedSeedShelf'));
 const panel=bag.children.find(n=>Object.hasOwn(n.dataset,'orderedFarmBackpack'));
 const open=async()=>{bag.open=true;opener.dispatchEvent(new Event('click'));await opener.last};
 const button=(parent,name)=>parent.children.find(n=>n.textContent.startsWith(name));
 const wallet=()=>env.db.prepare('SELECT balance FROM users WHERE id=?').get(a.id).balance;
 await place(a,field.x);
 await open();
 // Establish the existing authorized fixture once. Countdown means subsequent
 // GET only; the history, order and unharvested inventory must stay unchanged.
 await button(shelf,'购买').onclick();
 await button(shelf,'播种').onclick();await bag.last;
 const route='/api/world/society/farm-backpack';
 const first=await response(a,route);
 assert.deepEqual(first,{state:'growing',site:field.id,startedAt:0,readyAt:720000,worldMs:0,percent:0});
 assert.match(panel.children[0].textContent,/距成熟还需 12 分 0 秒/);
 const snapshot=()=>({
  balance:wallet(),
  orders:env.db.prepare('SELECT COUNT(*) n FROM orders').get().n,
  used:env.db.prepare('SELECT COUNT(*) n FROM fixture_farm_seed_use').get().n
 });
 const baseline=snapshot();
 now=219001;
 await place(a,field.x);
 await button(panel,'更新生长进度').onclick();
 assert.match(panel.children[0].textContent,/距成熟还需 8 分 21 秒/);
 bag.open=false;bag.dispatchEvent(new Event('close'));await bag.last;
 await open();
 assert.match(panel.children[0].textContent,/距成熟还需 8 分 21 秒/);
 await place(b,field.x);
 const denied=await response(b,route,undefined,409);
 assert.deepEqual(denied,{state:'crop-unverified'});
 const reloadedOpener=node(),reloadedBag=node();
 assert.equal(mountManagedSeedFarm({documentElement:html,createElement:node,
  getElementById:id=>id==='pocket'?reloadedOpener:id==='inventory'?reloadedBag:null},{request}),true);
 reloadedBag.open=true;reloadedOpener.dispatchEvent(new Event('click'));await reloadedOpener.last;
 assert.match(reloadedBag.children[0].children[0].textContent,/距成熟还需 8 分 21 秒/);
 paused=true;now+=1000;
 await open();
 assert.match(panel.children[0].textContent,/已暂停.*距成熟还需 8 分 20 秒/);
 assert.equal(button(panel,'收获'),undefined);
 assert.equal((await response(a,route)).startedAt,first.startedAt);
 paused=false;now=720000;
 await place(a,field.x);await open();
 assert.match(panel.children[0].textContent,/小麦已成熟/);
 assert.equal(button(panel,'更新生长进度'),undefined);
 // Never click harvest: maturity and re-reading are not inventory delivery.
 const world=await response(a,soc);
 assert.ok(!world.me.bag[10]);
 assert.equal(world.farmTrial.plot.startedAt,first.startedAt);
 assert.deepEqual(snapshot(),baseline);
});
