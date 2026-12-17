import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {guest,sandbox} from '../development/society/preview.mjs';
import {create,act} from '../development/society/model.mjs';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
import {neighborhood} from '../site/city2d-online.js';
import {connections,terminals,ordinaryRailGate} from '../site/city2d-hubs.js';
import {blockKey} from '../site/city2d-grid.js';
import {metro2Gate} from '../site/city2d-corridors.js';
import {lines,stops} from '../site/city2d-transit.js';

const main=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const src=main.split(' railLife:')[1].split(',\n railRecord:')[0];
const build=new Function('world63OwnerPlay','society','transportStops','transportLines','arrivedAtTransitPlatform','online',
 'return ('+src+');');
const wait=()=>new Promise(resolve=>setImmediate(resolve));

async function fixture(t,lineName){
 const env=sandbox();t.after(()=>env.db.close());
 const person=await guest(env.db,123);
 env.SOCIETY='enabled';env.WORLD63_OWNER_ROLLOUT='owner-approved-v1';env.WORLD63_DUAL_PHASE='cutover-v1';
 const now=1800000000000,clock={worldMs:now,protocol:'world63-dual-phase-v1',motionMs:10_000,revision:1,rate:1.5,paused:false};
 env.WORLD_CLOCK={fetch:()=>Response.json(clock)};
 const s=create(now);
 act(s,person.id,{type:'shop',firm:6,price:18});
 Object.assign(s.people[person.id],{cid:'rail-fixture-'+person.id,generation:2});
 env.db.prepare('INSERT INTO society_world VALUES (1,7,?)').run(JSON.stringify(s));
 const [from,to]=connections.find(l=>l.name===lineName).path,constStation=terminals.find(q=>q.name===from);
 const room='metro-'+blockKey(constStation.i,constStation.j)+':1',gate=lineName==='K102'?ordinaryRailGate:metro2Gate;
 const worker=world63OwnerEntry({}),origin='https://example.invalid';
 function send(path,body){
  return worker.fetch(new Request(origin+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',
   'X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+person.token},body:JSON.stringify(body)}),env);
 }
 let foot={room,x:420,y:469,vehicle:false},scope='living-scope',enabled=true,arm=null;
 const samples=[],commands=[];
 const stubDom={hidden:false,addEventListener(){},getElementById(){return null}};
 const old=Object.fromEntries(['document','addEventListener','setInterval','fetch'].map(k=>[k,globalThis[k]]));
 Object.assign(globalThis,{document:stubDom,addEventListener(){},setInterval(){return 1},async fetch(_url,options){
  const sample=JSON.parse(options.body);samples.push(sample);
  const take=arm;arm=null;if(take){const status=await take;if(status)return new Response(null,{status})}
  return send('/api/world/world63/society/presence',sample);
 }});
 t.after(()=>{for(const [k,v] of Object.entries(old))if(v===undefined)delete globalThis[k];else globalThis[k]=v});
 const oldScope=()=>scope,online=neighborhood(()=>({...foot}),()=>enabled,null,null);
 const society={tradeSnapshot:()=>({me:s.people[person.id]}),visualReturnScope:oldScope,live:()=>enabled,sessionRejected:()=>false,
  compete(cmd){commands.push(cmd);return send('/api/world/world63/society',{...cmd,request:'raildesk-'+lineName+'-'+commands.length}).then(r=>r.json())}};
 const arrived=(station,mode)=>station?.name===from&&mode===(lineName==='K102'?'普通铁路':'高铁')&&foot.room===room&&
  Math.hypot(foot.x-gate.x,foot.y-gate.y)<gate.radius;
 const rail=build(true,society,stops,lines,arrived,online);
 let release;
 const hold=()=>{arm=new Promise(resolve=>{release=resolve});return status=>release(status)};
 return {online,hold,stubDom,clock,samples,commands,route:{line:lineName,from,to},
  board:()=>rail({op:'board',line:lineName,from,to}),stand:()=>{foot={room,x:gate.x,y:gate.y,vehicle:false}},
  move:()=>{foot={room,x:435,y:471,vehicle:false}},newIdentity:()=>{scope='another-role'},newCid:()=>{s.people[person.id].cid='same-generation-replacement'},
  rows:()=>env.db.prepare('SELECT command,delta FROM society_receipts WHERE actor=?').all(person.id),
  balance:()=>env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(person.id).deposit,
  latest:()=>env.db.prepare('SELECT x,y,room FROM society_presence WHERE actor=?').get(person.id),gate,room};
}
test('G102 manual gate waits for old hallway presence then acknowledges current feet before sending exactly one original zero-fare board',async t=>{
 const f=await fixture(t,'G102'),unblock=f.hold();
 const auto=f.online.refresh();
 assert.equal(f.samples[0].y,469);
 f.stand();const outcome=f.board();
 await wait();assert.equal(f.samples.length,1);assert.deepEqual(f.commands,[]);
 unblock();await auto;
 const r=await outcome;
 assert.equal(r.me.railJourney.line,'G102',JSON.stringify(r));
 assert.equal(f.samples.length,2);
 assert.equal(f.samples[1].y,f.gate.y);
 assert.deepEqual({...f.latest()},{x:f.gate.x,y:f.gate.y,room:f.room});
 assert.deepEqual(f.commands,[{type:'railLife',op:'board',...f.route}]);
 assert.deepEqual(f.rows().map(e=>[JSON.parse(e.command).op,e.delta]),[['board',0]]);
 assert.equal(f.balance(),123);
});
test('both gate workflows fail closed on stale position, new role, background or missing acknowledgement',async t=>{
 const f=await fixture(t,'K102');
 let release=f.hold();const outside=f.online.refresh();f.stand();const walkedAway=f.board();f.move();
 release();await outside;
 assert.match((await walkedAway).error,/未发送登乘请求/);assert.deepEqual(f.commands,[]);
 release=f.hold();f.stand();const differentRole=f.board();f.newIdentity();release();
 assert.match((await differentRole).error,/未发送登乘请求/);assert.deepEqual(f.commands,[]);
 release=f.hold();const replaced=f.board();f.newCid();release();
 assert.match((await replaced).error,/未发送登乘请求/);assert.deepEqual(f.commands,[]);
 release=f.hold();const hidden=f.board();f.stubDom.hidden=true;release();
 assert.match((await hidden).error,/未发送登乘请求/);assert.deepEqual(f.commands,[]);
 f.stubDom.hidden=false;
 release=f.hold();const lost=f.board();release(503);
 assert.match((await lost).error,/未发送登乘请求/);assert.deepEqual(f.commands,[]);
 assert.equal(f.rows().length,0);assert.equal(f.balance(),123);
 const valid=await f.board();assert.equal(valid.me.railJourney.line,'K102',JSON.stringify(valid));
 assert.equal(f.commands.length,1);assert.equal(f.balance(),123);
});
test('manual rail panel truthfully labels the no-ticket workflow and sync progress',()=>{
 const code=readFileSync(new URL('../site/city2d-transit.js',import.meta.url),'utf8');
 assert.match(code,/目前是站内手动登乘，不收票款，也不出票。正式售票尚未开放/);
 assert.match(code,/正在同步当前位置。请停留在对应检票口/);
 assert.match(code,/manualRail\?'手动检票上车'/);
 assert.doesNotMatch(src,/type:'purchase'|ticketPurchase|wallet\.debit/);
});
