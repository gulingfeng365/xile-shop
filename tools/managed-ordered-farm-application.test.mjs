import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from '../development/society/preview.mjs';
import worker from '../development/society/worker.mjs';
import {outdoorFarmTrial as field} from '../site/city2d-farm-sites.js';
import {national} from '../site/city2d-grid.js';
import {farmCropStage,drawFarmCrop} from '../site/city2d-farm-visual.js';
import {mountManagedSeedFarm} from '../site/city2d-ordered-farm-preview.js';
import {enableManagedOrderedFarm,seedApplicationPath as seed} from './managed-ordered-farm-application.mjs';

const node=()=>({
 open:false,children:[],dataset:{},listeners:{},
 append(n){this.children.push(n)},replaceChildren(...items){this.children=items},
 addEventListener(name,fn){(this.listeners[name]??=[]).push(fn)},
 dispatchEvent(e){this.last=Promise.all((this.listeners[e.type]??[]).map(fn=>fn(e)));return true}
});
(national?test:test.skip)('managed application backpack buys and uses one certified seed at the original outdoor plot',async t=>{
 const env=sandbox(':memory:');t.after(()=>env.db.close());
 const origin='http://127.0.0.1',soc='/api/world/society',reader=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
 const [a,b]=await Promise.all([guest(env.db),guest(env.db)]);
 let now=0;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50,paused:false});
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
 await place(a,field.minX-1);
 await open();assert.equal(button(shelf,'播种'),undefined);assert.equal(wallet(),120);
 await button(shelf,'购买').onclick();assert.equal(wallet(),109);
 const own=await response(a,seed);
 assert.ok(own.order);assert.equal((await response(b,seed)).order,null);
 assert.equal(button(shelf,'播种'),undefined);
 const transplant={op:'sow',order:own.order,request:'seed-app-use-once'};
 await response(a,seed,transplant,409); // Remote consumption must not burn the order.
 await place(b,field.x);await response(b,seed,transplant,409);
 assert.equal((await response(a,seed)).order,own.order);
 await place(a,field.x);
 await response(a,soc,{type:'farmTrial',op:'sow',site:field.id,order:own.order,request:'seed-app-raw-sow'},409);
 await open();assert.ok(button(shelf,'播种'));
 await button(shelf,'播种').onclick();await bag.last;
 assert.equal((await response(a,seed)).order,null);
 assert.match(panel.children[0].textContent,/生长进度：0%/);
 assert.equal(wallet(),109);
 const showStage=sample=>{
  const stage=farmCropStage(sample),rows=[];
  const ctx={save(){},restore(){},translate(){},scale(){},fillRect(){},beginPath(){},moveTo(){},lineTo(){},
   stroke(){},ellipse(){},fill(){},fillText(value){rows.push(value)}};
  drawFarmCrop(ctx,stage,field);
  return [stage,...rows];
 };
 const first=(await place(a,field.x)).farmCrop;
 assert.equal(first.source,'managed-paid-sow');
 assert.deepEqual(showStage(first),['sprout','刚出苗']);
 assert.equal((await place(b,field.x)).farmCrop,null,'another actor sees no crop for this field');
 // Do not buy/sow again. Deliberately remove the proof link from this same
 // detached order by using the wrong site for one server read.
 env.db.prepare('UPDATE fixture_farm_seed_use SET site=? WHERE order_id=?').run('not-this-field',own.order);
 assert.equal((await place(a,field.x)).farmCrop,null);
 env.db.prepare('UPDATE fixture_farm_seed_use SET site=? WHERE order_id=?').run(field.id,own.order);
 now=240000;
 const middle=(await place(a,field.x)).farmCrop;
 assert.deepEqual(showStage(middle),['green','生长中']);
 assert.equal(middle.plot.startedAt,first.plot.startedAt);
 assert.ok(!(await place(a,field.maxX+721)).farmCrop);
 now=720000;
 const ripe=(await place(a,field.x)).farmCrop;
 assert.deepEqual(showStage(ripe),['ripe','小麦已熟']);
 assert.equal(ripe.plot.startedAt,first.plot.startedAt);
 const preHarvest=await response(a,soc);
 assert.ok(!preHarvest.me.bag[10],'drawing maturity is not a harvest transfer');
 await open();assert.ok(button(panel,'收获'));
 await button(panel,'收获').onclick();
 assert.match(panel.children[0].textContent,/已收获/);
 const world=await response(a,soc);assert.equal(world.me.bag[10],2);
 assert.equal(world.farmTrial.plot,null);
 assert.equal(wallet(),109);
 assert.equal(env.db.prepare('SELECT COUNT(*) n FROM fixture_farm_seed_use').get().n,1);
});
