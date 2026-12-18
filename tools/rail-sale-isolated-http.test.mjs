import assert from 'node:assert/strict';
import test from 'node:test';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {createIsolatedRailSale} from '../development/society/rail-sale-isolated.mjs';

const source=n=>readFileSync(new URL('../site/'+n,import.meta.url),'utf8');
const clean=s=>s.replace(/^import .*;\n/mg,'').replace(/^export /mg,'');
const fields=(name,exports,bindings)=>new Function(...Object.keys(bindings),clean(source(name))+'\nreturn {'+exports+'}')(...Object.values(bindings));
const seats=JSON.parse(source('city2d-nation-data.js').match(/^export const seats=(.+);$/m)[1]);
const {placeBlock,pixelsPerKm,kilometres,streetTop}=fields('city2d-grid.js','placeBlock,pixelsPerKm,kilometres,streetTop',{seats,document:{documentElement:{dataset:{nation:'63'}}}});
const {makeAlignment}=fields('city2d-alignment.js','makeAlignment',{km:pixelsPerKm});
const hubs=source('city2d-hubs.js').split('\n');
const catalog=clean(hubs.slice(16,20).join('\n')+'\nconst connections=[];\n'+hubs.slice(63,67).join('\n')+'\n'+hubs.slice(90,106).join('\n'));
const {connections}=new Function('placeBlock','makeAlignment','kilometres','width','originY','national',catalog+'\nreturn {connections}')(
 placeBlock,makeAlignment,kilometres,840,streetTop,true);

test('actual G102 corridor: isolated HTTP quote, one seat/charge, durable retries, never fake official sale',async t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec('CREATE TABLE rail_demo_wallet(uid TEXT PRIMARY KEY,coins INTEGER NOT NULL CHECK(coins>=0));'+
  'CREATE TABLE rail_demo_orders(uid TEXT,cid TEXT,generation INTEGER,departure TEXT,request_key TEXT,quote TEXT,ticket TEXT UNIQUE,seat TEXT,fare INTEGER,line TEXT,origin TEXT,destination TEXT,'+
  'UNIQUE(uid,cid,generation,departure),UNIQUE(uid,request_key),UNIQUE(departure,seat));');
 db.exec("INSERT INTO rail_demo_wallet VALUES ('local-a',90),('local-b',90),('local-poor',0)");
 const balance=uid=>db.prepare('SELECT coins FROM rail_demo_wallet WHERE uid=?').get(uid).coins;
 const rows=()=>db.prepare('SELECT count(*) AS n FROM rail_demo_orders').get().n;
 const g=connections.find(x=>x.name==='G102'),[from,to]=g.path;
 assert.deepEqual([from,to],['喜乐西站','松泽湖站']);
 const trip={id:'local-departure',revision:'fixture-v1',fareRule:'unpublished-local-demo',line:g.name,from,to,
  departMotion:40000,arriveMotion:40000+g.seconds*1000,fare:31,seats:['LOCAL-1A']};
 let plan=null,motionMs=10000,paused=false;
 let localARole={uid:'local-a',cid:'local-role-a',generation:4};
 const profiles=new Map([['b',{uid:'local-b',cid:'local-role-b',generation:1}],['poor',{uid:'local-poor',cid:'local-role-poor',generation:1}]]);
 const config={connections,db,authorize:r=>r.headers.get('x-qa-session')==='a'?localARole:profiles.get(r.headers.get('x-qa-session')),
  clock:()=>({protocol:'world63-dual-phase-v1',motionMs,paused}),departure:id=>plan?.id===id?plan:null};
 assert.throws(()=>createIsolatedRailSale(config),/never bind/);
 let endpoint=createIsolatedRailSale({...config,isolation:'ephemeral-local-only'});
 assert.equal((await endpoint(new Request('https://formal-site.invalid/api/world/rail-checkout'))).status,403);
 const server=createServer(async(req,res)=>{
  const chunks=[];for await(const chunk of req)chunks.push(chunk);
  try{
   const response=await endpoint(new Request('http://127.0.0.1:'+server.address().port+req.url,
    {method:req.method,headers:req.headers,body:Buffer.concat(chunks)}));
   res.writeHead(response.status,Object.fromEntries(response.headers));res.end(await response.text());
  }catch(e){res.writeHead(500);res.end(String(e))}
 });
 server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>server.close());
 const ask=async(payload,as='a')=>{
  const r=await fetch('http://127.0.0.1:'+server.address().port+'/api/world/rail-checkout',{
   method:'POST',headers:{'Content-Type':'application/json','x-qa-session':as},body:JSON.stringify(payload)});
  assert.equal(r.headers.get('Cache-Control'),'private, no-store');
  return {status:r.status,body:await r.json()};
 };
 const request={id:trip.id,line:g.name,from,to},quest={op:'quote',...request};
 assert.equal((await ask(quest,'not-an-identity')).status,401);
 assert.deepEqual(await ask(quest),{status:409,body:{code:'not-on-sale'}});
 plan=trip;
 assert.deepEqual(await ask({...quest,line:'K102'}),{status:409,body:{code:'not-on-sale'}});
 assert.deepEqual(await ask({...quest,from:to,to:from}),{status:409,body:{code:'not-on-sale'}});
 const {body:quote}=await ask(quest);
 assert.equal(quote.scope,'isolated-simulation');assert.equal(quote.fare,31);assert.equal(quote.seatsRemaining,1);
 assert.equal(quote.arriveMotion-quote.departMotion,g.seconds*1000);
 const payload={op:'purchase',...request,key:'first',quote:quote.quote};
 assert.equal((await ask({...payload,fare:1})).status,400);
 assert.equal((await ask(payload,'b')).body.code,'quote-changed');
 plan={...trip,fare:32,revision:'fixture-v2'};
 assert.equal((await ask(payload)).body.code,'quote-changed');
 plan=trip;
 const poor=(await ask(quest,'poor')).body;
 assert.equal((await ask({...payload,quote:poor.quote},'poor')).body.code,'insufficient-demo-balance');
 assert.equal(rows(),0);assert.equal(balance('local-a'),90);
 const bquote=(await ask(quest,'b')).body;
 // One socket races the same key; only one simulated charge/seat may commit.
 const crowd=await Promise.all([ask(payload),ask(payload)]);
 assert.deepEqual(crowd.map(x=>x.status).sort(),[200,201]);
 const sale=crowd.find(x=>x.status===201).body.order;
 assert.equal(sale.seat,'LOCAL-1A');assert.equal(sale.to,to);assert.equal(sale.currency,'联邦币');
 assert.deepEqual(crowd.find(x=>x.status===200).body.order,sale);
 assert.equal(rows(),1);assert.equal(balance('local-a'),59);
 assert.equal((await ask({...payload,key:'another'})).body.code,'already-purchased');
 assert.equal((await ask({...payload,key:'b-order',quote:bquote.quote},'b')).body.code,'sold-out');
 assert.equal(balance('local-b'),90);assert.equal(rows(),1);
 // Same committed receipt persists when the handler is restarted or the sale closes.
 endpoint=createIsolatedRailSale({...config,isolation:'ephemeral-local-only'});
 motionMs=trip.departMotion;
 assert.deepEqual((await ask(payload)).body.order,sale);
 localARole={...localARole,cid:'local-role-next',generation:5};
 assert.equal((await ask(payload)).body.code,'request-key-conflict');
 assert.equal((await ask(quest)).body.code,'not-on-sale');
 assert.equal(balance('local-a'),59);assert.equal(rows(),1);
});
