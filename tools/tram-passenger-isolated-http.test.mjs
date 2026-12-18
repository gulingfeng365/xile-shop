import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {createServer} from 'node:http';
import {once} from 'node:events';
import test from 'node:test';
import {railways,railClock} from '../site/city2d-corridors.js';
import {createLocalTramPassage} from '../development/society/tram-passenger-isolated.mjs';

test('Xinglin T1 isolated HTTP: north platform boards once, reload follows only original train receipt',async t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec('CREATE TABLE tram_test_rides(uid TEXT,cid TEXT,generation INTEGER,scope TEXT,payload TEXT,signature TEXT,PRIMARY KEY(uid,cid,generation,scope))');
 const line=railways.find(l=>l.name==='杏林 T1'&&l.mode==='有轨电车');
 // Same surveyed actual map pair independently measured in 7d46910.
 const from={name:'杏林广场',id:'tram-241552485',x:7897402,y:8349061};
 const to={name:'杏林书院',id:'tram-241552488',x:7899922,y:8349061};
 const role={uid:'fixture-user',cid:'fixture-cid',generation:4,scope:'fixture-world'};
 let p=role,motionMs=1000,spot={...role,station:from.id,side:'north',x:from.x,y:from.y,motionMs:1000},paused=false;
 const config={isolation:'memory-loopback-only',line,from,to,railClock,db,secret:new Uint8Array(32).fill(27),
  authorize:r=>r.headers.get('x-tram-qa')==='only-local'?p:null,
  clock:()=>({protocol:'world63-dual-phase-v1',motionMs,paused}),presence:()=>spot};
 let checkout=createLocalTramPassage(config);
 let reloads=0;
 const http=createServer(async(req,res)=>{
  if(req.url==='/open-world'&&req.method==='GET'){reloads++;res.writeHead(200,{'Content-Type':'text/html'});res.end('<main>isolated QA tram reload</main>');return}
  const chunks=[];for await(const chunk of req)chunks.push(chunk);
  try{
   const r=await checkout(new Request('http://127.0.0.1:'+http.address().port+req.url,
    {method:req.method,headers:req.headers,...(req.method==='POST'?{body:Buffer.concat(chunks)}:{})}));
   res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text())
  }catch(e){res.writeHead(500);res.end(String(e))}
 });
 http.listen(0,'127.0.0.1');await once(http,'listening');t.after(()=>http.close());
 const url='http://127.0.0.1:'+http.address().port;
 const req=async (board,authenticated=true)=>{
  const headers={'Content-Type':'application/json'};
  if(authenticated)headers['x-tram-qa']='only-local';
  const r=await fetch(url+'/api/world/tram-passenger',{headers,...(board?{method:'POST',body:JSON.stringify(board)}:{})});
  assert.equal(r.headers.get('Cache-Control'),'private, no-store');
  return {status:r.status,body:await r.json()};
 };
 const b={op:'board',train:'sandbox-T1:4000'};
 assert.equal((await req(null,false)).status,401);
 assert.equal((await req(null)).body.code,'not-onboard');
 assert.equal((await req({...b,train:'sandbox-T1:20000'})).body.code,'not-current-tram-at-door');
 spot={...spot,side:'south'};assert.equal((await req(b)).body.code,'not-at-authorized-door');
 spot={...spot,side:'north',motionMs:499};assert.equal((await req(b)).body.code,'not-at-authorized-door');
 spot={...spot,motionMs:1000};assert.equal((await req({...b,x:from.x})).status,400);
 const attempts=await Promise.all([req(b),req(b)]);
 assert.deepEqual(attempts.map(x=>x.status).sort(),[201,409]);
 const boarded=attempts.find(x=>x.status===201);
 assert.equal(boarded.body.receipt.train,b.train);assert.equal(boarded.body.receipt.from,from.id);assert.equal(boarded.body.receipt.to,to.id);
 assert.equal(boarded.body.receipt.departure,4000);assert.equal(boarded.body.receipt.arrival,4000+line.seconds*1000);
 assert.equal(attempts.find(x=>x.status===409).body.code,'already-onboard');
 motionMs=5600;assert.equal((await fetch(url+'/open-world')).status,200);
 checkout=createLocalTramPassage(config); // new UI and handler, original isolated authority remains
 const read=await req(null);
 assert.deepEqual(read.body.receipt,boarded.body.receipt);assert.equal(read.body.signature,boarded.body.signature);
 assert.equal(read.body.progress,.4);assert.equal(reloads,1);
 assert.equal((await req({...b,train:'sandbox-T1:20000'})).body.code,'different-tram');
 p={...role,cid:'fixture-cid-next'};assert.equal((await req(null)).body.code,'not-onboard');
 p={...role,generation:5};assert.equal((await req(null)).body.code,'not-onboard');
 p=role;
 db.exec("UPDATE tram_test_rides SET payload='{}'");
 assert.equal((await req(null)).body.code,'receipt-invalid');
 db.prepare('UPDATE tram_test_rides SET payload=?').run(JSON.stringify(boarded.body.receipt));
 paused=true;assert.equal((await req(null)).body.code,'motion-unavailable');paused=false;
 motionMs=boarded.body.receipt.arrival;
 assert.equal((await req(null)).body.code,'past-stop');
 assert.equal((await req(b)).body.code,'not-current-tram-at-door');
 assert.equal(db.prepare('SELECT COUNT(*) AS n FROM tram_test_rides').get().n,1);
});
