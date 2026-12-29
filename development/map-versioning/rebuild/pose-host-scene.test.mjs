// No sockets, accounts, cookies or production stores. Supply a sealed bundle
// through REVISE_ROOT to exercise the actual HTTP handler and session mirror.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {Readable} from 'node:stream';
import {openMapSnapshot} from '../../../site/city2d-map-reader.js';
import {housingSlots} from '../../../site/city2d-rebuild-housing.js';
import {openRebuildSession} from '../../../site/city2d-rebuild-session.js';
import {sceneHost} from './scene-host.mjs';

const root=process.env.REVISE_ROOT;
const visitor='a'.repeat(64),other='b'.repeat(64),host='127.0.0.1';
const origin='http://'+host;
async function memoryGame() {
  const read=path=>readFile(join(root,path)),pin=JSON.parse(await read('pin.json'));
  const view=await openMapSnapshot({pin,read,acceptCandidate:true}),lines=[];
  for(const d of view.manifest.districts)if(d.lines.length)lines.push(...(await view.district(d.id)).metro.lines);
  const route=lines.reduce((a,b)=>a.lengthM>b.lengthM?a:b),station=route.stations.at(-1);
  const initial=await view.locate(station.plotId);
  const units=initial.spec.kind==='housing'?[housingSlots(initial.spec,1)[0]?.room??'home']:[];
  let now=72000;
  const clock=()=>({motionMs:now,worldMs:50*now,rate:50,revision:1,paused:false,protocol:'world63-dual-phase-v1'});
  const serve=sceneHost({view,initial,lines,clock,units,scope:req=>req.authenticated});
  const match='"'+pin.manifestDigest+'"';
  async function request(action,{body,scope=visitor,method=body?'POST':'GET',headers={},raw}={}) {
    const req=Readable.from(method==='POST'?[Buffer.from(raw??JSON.stringify(body))]:[]);
    Object.assign(req,{method,authenticated:scope,
      headers:{host,origin,'if-match':match,'content-type':'application/json',...headers}});
    let status,output,meta;
    await serve(req,{writeHead(code,h){status=code;meta=h},end(text){output=text}},action);
    assert.equal(meta['Cache-Control'],'private, no-store');
    return {status,body:JSON.parse(output)};
  }
  async function api(action,body,scope) {
    const result=await request(action,{body,scope});
    assert.equal(result.status,200);
    return result.body;
  }
  const base='/world63-map/'+pin.revision+'/';
  async function localFetch(url,options={}) {
    assert(url.startsWith(base));
    assert.equal(options.credentials,'same-origin');
    const part=url.slice(base.length);
    if(part.startsWith('scene/')){
      const headers=Object.fromEntries(new Headers(options.headers));
      const {body,status}=await request(part.slice(6),{method:options.method,raw:options.body,headers});
      return Response.json(body,{status});
    }
    assert.match(part,/^(?:manifest|directory|districts\/[a-zA-Z0-9-]+)\.json$/);
    return new Response(await read(part));
  }
  return {request,api,pin,initial,station,route,units,localFetch,at:ms=>{assert(ms>=now);now=ms}};
}

test('scene HTTP rejects unknown identities, wrong pins, foreign writes and stale tabs',{skip:!root},async()=>{
  const {request,api,pin,initial,units}=await memoryGame();
  const body={pin,seq:0,action:'enter',door:initial.id,points:[]};
  for(const [status,options] of [
    [401,{scope:null}],[401,{scope:null,body}],[405,{method:'PUT'}],
    [412,{headers:{'if-match':'"old"'}}],[412,{body,headers:{'if-match':''}}],
    [403,{body,headers:{origin:'https://other.invalid'}}],[403,{body,headers:{'content-type':'text/plain'}}],
    [400,{body,raw:'{' }],[400,{body,raw:'[]'}],[413,{body,raw:' '.repeat(32769)}]
  ])assert.equal((await request('pose',options)).status,status);
  assert.equal((await api('pose',{...body,scope:other})).ok,false);
  assert.equal((await api('pose',{...body,pin:{...pin,revision:'other'}})).ok,false);
  assert.equal((await api('pose')).pose.seq,0);
  const replies=await Promise.all([api('pose',body),api('pose',body)]);
  assert.deepEqual(replies.map(r=>r.ok).sort(),[false,true]);
  assert.equal(replies.find(r=>!r.ok).reason,'stale-pose');
  const home=await api('pose');
  assert.equal(home.pose.scene,'indoor');
  assert.equal(home.pose.seq,1);
  assert.deepEqual(home.units,units);
  const fresh=await api('pose',null,other);
  assert.equal(fresh.pose.seq,0);
  assert.deepEqual(fresh.units,[]);
  assert.equal(fresh.pose.scene,'street');
});

test('game session survives reloads, rejects an invented foot and hands off only at the verified exit',{skip:!root},async t=>{
  const {api,pin,initial,station,route,at,localFetch}=await memoryGame();
  const previous=Object.getOwnPropertyDescriptor(globalThis,'location');
  Object.defineProperty(globalThis,'location',{value:{hostname:host},configurable:true});
  t.after(()=>{if(previous)Object.defineProperty(globalThis,'location',previous);else delete globalThis.location});
  let observeLanding;
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    const reply=await localFetch(url,options);
    if(observeLanding&&url.endsWith('/scene/pose'))observeLanding();
    return reply;
  });
  const load=()=>openRebuildSession({mode:'managed-memory',pin});
  let session=await load();
  assert.deepEqual(session.street(),initial.point);
  assert(await session.transition('enter',{door:initial.id}));
  session=await load();
  assert.equal(session.scene(),'floor');
  assert.equal(session.lot().id,initial.id);
  const gate={lineId:route.id,stationId:station.id};
  assert.equal((await api('metro',{id:'enter',seq:0,...gate})).reason,'foot-required');
  assert(await session.transition('exit'));
  assert.equal((await api('metro',{id:'enter',seq:0,...gate,point:station.point})).reason,'invalid-request');
  assert.equal((await api('metro',{id:'enter',seq:0,...gate})).reason,'invalid-entrance');
  at(74000);
  session.mark(initial.sidewalk);session.mark(station.point);
  assert(await session.flush());
  assert(await session.transition('metro',gate));
  const entry=await api('metro');
  assert.equal(entry.pose.stage,'enter');
  const foot=await api('pose');
  assert.equal((await api('pose',{pin,seq:foot.pose.seq,points:[initial.point]})).reason,'transit-active');
  at(entry.pose.proof.readyMs);
  session=await load();
  assert.equal(session.metro().pose().stage,'platform');
  assert(await session.transition('ride',{id:'wait'}));
  const queue=await api('metro');
  at(Math.max(queue.clock.motionMs,queue.pose.openMs));
  assert(await session.metro().sync());
  assert(await session.transition('ride',{id:'board'}));
  const ride=await api('metro');
  assert.equal(ride.pose.stage,'ride');
  session=await load();
  assert.equal(session.metro().pose().trip.runId,ride.pose.trip.runId);
  at(ride.pose.trip.arriveMs+400);
  assert(await session.metro().sync());
  assert(await session.transition('ride',{id:'alight'}));
  assert(await session.transition('ride',{id:'exit'}));
  const exit=await api('metro');
  const ack={id:'ack',seq:exit.seq};
  assert.equal((await api('metro',ack)).reason,'ground-unconfirmed');
  at(exit.pose.proof.readyMs);
  assert.equal((await api('metro',{...ack,point:station.point})).reason,'ground-unconfirmed');
  assert.deepEqual((await api('pose')).pose.point,station.point);
  session=await load();
  assert.equal(session.metro().pose().stage,'outside');
  let checked=false;
  observeLanding=()=>{
    // The transport mirror was cleared by the receipt, but the response
    // containing our new street position has yet to reach the renderer.
    assert.equal(session.metro().pose(),null);
    assert.equal(session.scene(),'metro');
    assert.equal(session.locked(),true);
    assert.deepEqual(session.street(),station.point);
    checked=true;
  };
  assert(await session.transition('landing'));
  observeLanding=null;
  assert(checked);
  assert.equal((await api('metro',ack)).ok,false);
  const otherStop=route.stations.find(s=>s.id===ride.pose.trip.to);
  assert.notEqual(station.id,otherStop.id);
  assert.deepEqual(session.street(),otherStop.point);
  assert.equal(session.scene(),'street');
  const saved=await api('pose');
  assert.equal(saved.pose.seq,foot.pose.seq+1);
  assert.equal(saved.pose.district,otherStop.district);
  assert.deepEqual((await load()).street(),otherStop.point);
  assert.deepEqual((await api('pose',null,other)).pose.point,initial.point);
});
