import assert from 'node:assert/strict';
import test from 'node:test';
import {pathToFileURL} from 'node:url';
import {guest,sandbox} from './preview.mjs';
import {create,act} from './model.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {world63CutoverRouter} from './world63-cutover-router.mjs';
import retired from '../v44/transit/clock-guard-release/retired.mjs';
import {metro2Gate} from '../../site/city2d-corridors.js';
import {connections,terminals,ordinaryRailGate,railAxes} from '../../site/city2d-hubs.js';
import {blockKey} from '../../site/city2d-grid.js';
import {railMotionProtocol,railwayPassage} from '../../site/city2d-rail-resume.js';

assert.equal(process.env.CITY_NATIONAL,'1');
test('national rail admissions are not paid tickets: G102 and the sole ordinary pilot K102 each settle with no debit',async t=>{
 const bundle=process.env.WORLD63_AUDIT_BUNDLE;
 const app=bundle?(await import(pathToFileURL(bundle))).default:world63CutoverRouter(world63OwnerEntry({}));
 const origin='https://rail-fare-audit.invalid',api='/api/world/world63/society';
 const {db,XILE_DB}=sandbox();
 const a=await guest(db,123),b=await guest(db,87);
 const worldMs=1700000000000,motionMs=33000000000,state=create(worldMs);
 const clock={protocol:railMotionProtocol,revision:3,motionMs,worldMs,paused:false,rate:1.5};
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',XILE_DB,WORLD_CLOCK:{fetch:()=>Response.json(clock)}};
 const req=(token,route=api,body)=>app.fetch(new Request(origin+route,{method:body?'POST':'GET',headers:{
  origin,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json',Cookie:'__Host-xile_session='+token
 },...(body?{body:JSON.stringify(body)}:{})}),env);
 const balance=actor=>db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(actor.id).deposit;
 const auths=[];
 try{
  for(const actor of [a,b]){
   act(state,actor.id,{type:'shop',firm:6,price:18});
   Object.assign(state.people[actor.id],{cid:'audit-'+actor.id,generation:2});
  }
  db.prepare('INSERT INTO society_world VALUES(1,7,?)').run(JSON.stringify(state));
  assert.deepEqual(connections.filter(l=>l.mode==='普通铁路').map(l=>l.name),['K102']);
  const high=connections.filter(l=>l.mode==='高铁');
  assert.ok(high.some(l=>l.name==='G102'));
  assert.equal((await req(a.token,'/api/world/transit')).status,404);
  assert.equal(retired.fetch(new Request(origin+'/api/world/transit')).status,410);
  const definitions=[['G102',a,metro2Gate,123],['K102',b,ordinaryRailGate,87]];
  for(const [name,actor,gate,start] of definitions){
   const line=connections.find(q=>q.name===name),[from,to]=line.path;
   const terminal=terminals.find(v=>v.name===from),room='metro-'+blockKey(terminal.i,terminal.j)+':1';
   assert.ok(railAxes.some(r=>r.name===(line.alignment??name)));
   assert.equal((await req(actor.token,api+'/presence',{room,x:gate.x,y:gate.y,vehicle:false})).status,200);
   const boarding=await req(actor.token,api,{type:'railLife',op:'board',line:name,from,to,request:'audit-board-'+name});
   const result=await boarding.json();assert.equal(boarding.status,200,JSON.stringify(result));
   const ride=railwayPassage(result.me.railJourney,line,result.me.generation);
   assert.ok(ride);assert.equal(ride.from,from);assert.equal(ride.to,to);
   for(const field of ['fare','price','paid','ticket','ticketId','quoteId','seat'])assert.equal(ride[field],undefined,field);
   assert.equal(balance(actor),start);
   auths.push({actor,name,ride,start});
  }
  // Runtime bookkeeping is isolated: no fare is inferred from vehicle geometry.
  const end=Math.max(...auths.map(q=>q.ride.arriveMotion));clock.motionMs=end;
  clock.worldMs=worldMs+Math.floor((end-motionMs)*1.5);clock.revision++;
  for(const {actor,name,ride,start} of auths){
   const request={type:'railLife',op:'arrive',line:name,journey:ride.id,request:'audit-arrive-'+name};
   const res=await req(actor.token,api,request),result=await res.json();
   assert.equal(res.status,200,JSON.stringify(result));
   assert.equal(result.me.railHistory[0].id,ride.id);
   assert.equal((await(await req(actor.token,api,request)).json()).replay,true);
   assert.equal(balance(actor),start);
   assert.deepEqual(db.prepare('SELECT delta FROM society_receipts WHERE actor=? ORDER BY version').all(actor.id).map(row=>row.delta),[0,0]);
  }
  t.diagnostic(JSON.stringify({highSpeedAlignments:high.length,ordinary:['K102'],probed:auths.map(q=>[q.name,q.ride.from,q.ride.to]),packed:Boolean(bundle)}));
 }finally{db.close()}
});
