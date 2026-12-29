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
import {readArtifact} from './artifact.mjs';
import {createDoorSearch} from './door-search.mjs';
import {createDoorGuide,firstLeg,connectionFrom} from '../../../site/city2d-rebuild-guide.js';
import {expand} from '../../../site/city2d-roam.js';
import {region,simulate} from '../../../site/city2d-region.js';

const root=process.env.REVISE_ROOT;
const visitor='a'.repeat(64),other='b'.repeat(64),host='127.0.0.1';
const origin='http://'+host;
async function memoryGame({lineId,directory}={}) {
  const read=path=>readFile(join(root,path)),pin=JSON.parse(await read('pin.json'));
  const view=await openMapSnapshot({pin,read,acceptCandidate:true}),lines=[];
  for(const d of view.manifest.districts)if(lineId?d.lines.includes(lineId):d.lines.some(l=>l.startsWith('xlm-')))
    lines.push(...(await view.district(d.id)).metro.lines.filter(l=>l.id===lineId||l.id.startsWith('xlm-')));
  const route=lineId?lines.find(l=>l.id===lineId):lines.reduce((a,b)=>a.lengthM>b.lengthM?a:b),station=route.stations.at(-1);
  const initial=await view.locate(station.plotId);
  const units=initial.spec.kind==='housing'?[housingSlots(initial.spec,1)[0]?.room??'home']:[];
  let now=72000;
  const clock=()=>({motionMs:now,worldMs:50*now,rate:50,revision:1,paused:false,protocol:'world63-dual-phase-v1'});
  const serve=sceneHost({view,initial,clock,units,directory,scope:req=>req.authenticated});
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
  return {request,api,pin,view,initial,station,route,units,localFetch,at:ms=>{assert(ms>=now);now=ms}};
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
  await assert.rejects(openRebuildSession({mode:'approved',pin}),/untrusted/);
  await assert.rejects(openRebuildSession({mode:'approved',pin,reviewedManifestDigest:'0'.repeat(64)}),/untrusted/);
  const bound=await openRebuildSession({mode:'approved',pin,reviewedManifestDigest:pin.manifestDigest});
  assert.deepEqual(bound.street(),initial.point);
  let session=await load();
  assert.deepEqual(session.street(),initial.point);
  assert(await session.transition('enter',{door:initial.id}));
  session=await load();
  assert.equal(session.scene(),'floor');
  assert.equal(session.lot().id,initial.id);
  assert.equal((await session.confirm()).pose.door,initial.id);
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

function installLocalGame(t,{localFetch,pin}){
  const previous=Object.getOwnPropertyDescriptor(globalThis,'location');
  Object.defineProperty(globalThis,'location',{value:{hostname:host},configurable:true});
  t.after(()=>{if(previous)Object.defineProperty(globalThis,'location',previous);else delete globalThis.location});
  t.mock.method(globalThis,'fetch',localFetch);
  return async()=>{
    const s=await openRebuildSession({mode:'managed-memory',pin});
    s.world.install(expand(region(simulate(0)),0,()=>{}),()=>{});
    s.world.at(...s.street());
    return s;
  };
}

test('the finder rechecks a real doorstep, keeps its destination across a reload and never awards movement',{skip:!root},async t=>{
  const directory=createDoorSearch(readArtifact(root)),game=await memoryGame({directory});
  const {initial,api,request}=game;
  const load=installLocalGame(t,game);
  const session=await load(),area=session.world.area();
  const link=connectionFrom(area,session.street());
  assert.equal(link.from,initial.id);
  const rows=await session.search(initial.name);
  assert.equal(rows[0].id,initial.id);
  assert.deepEqual(rows[0].point,initial.point);
  assert.equal((await session.search('喜乐城市政厅'))[0].id,'district-0-0');
  assert.deepEqual(await session.search('101室'),[]);
  assert.equal((await request('search',{scope:null,body:{term:'医院'}})).status,401);
  assert.equal((await api('search',{term:'医院',point:[0,0]})).ok,false);
  assert.equal((await api('guide',{door:initial.id,scope:other})).ok,false);
  assert.equal((await api('guide',{door:'station/'+initial.id})).ok,false);
  let leg=null;
  const ui={available:()=>true,point:session.street,railEnabled:()=>true,close(){},
    follow:value=>{leg=value},stopGuide(){},tell:assert.fail};
  const guide=createDoorGuide(session,ui);
  assert.equal(guide.stage(initial.point).id,link.destination);
  assert.equal(await guide.begin(link.destination,'autoPublicTrip',()=>false),false);
  assert.equal(await guide.begin(link.destination),true);
  assert.equal(leg.transfer.lineId,game.route.id);
  assert.deepEqual(leg.points[0],initial.point);
  assert.deepEqual(leg.points.at(-1),game.station.point);
  assert.deepEqual((await api('pose')).pose.point,initial.point);
  assert.equal((await api('pose',null,other)).guide,null);
  const reconnected=await load(),continued=createDoorGuide(reconnected,ui);
  await continued.resume();
  assert.equal(continued.goal().id,link.destination);
  assert.deepEqual(reconnected.street(),initial.point);
  await continued.cancel();
  assert.equal((await api('pose')).guide,null);
  assert.deepEqual((await api('pose')).pose.point,initial.point);
});

test('all city lounge lines return to the real gate and to their measured door via the same authenticated scene',{skip:!root},async t=>{
  const artifact=readArtifact(root);
  const lines=artifact.manifest.districts.flatMap(d=>d.lines).filter(id=>id.startsWith('xlt-'));
  assert.equal(lines.length,artifact.manifest.summary.streets.terminalMetroDoors);
  for(const lineId of lines)await t.test(lineId,async t=>{
    const game=await memoryGame({lineId}),{route,at,initial,api}=game;
    const load=installLocalGame(t,game);
    const session=await load();
    for(const [from,to] of [route.stations.toReversed(),route.stations]){
      assert.deepEqual(session.street(),from.point);
      const link=connectionFrom(session.world.area(),from.point);
      const dest=from===route.stations[1]?'station/'+initial.id:initial.id;
      assert.equal(link.destination,dest);
      const plan=await session.directions(dest);
      assert.equal(plan.route.mode,'metro');
      const leg=firstLeg(plan);
      assert.deepEqual(leg.points.at(-1),from.point);
      assert.equal(leg.transfer.to,to.id);
      assert.equal(leg.id,from.id);
      await session.bookmark(dest);
      assert(await session.transition('metro',plan.route.entry));
      let mirror=await api('metro');
      at(mirror.pose.proof.readyMs);
      assert(await session.metro().sync());
      assert(await session.transition('ride',{id:'wait'}));
      mirror=await api('metro');
      at(Math.max(mirror.clock.motionMs,mirror.pose.openMs));
      assert(await session.metro().sync());
      assert(await session.transition('ride',{id:'board'}));
      mirror=await api('metro');
      at(mirror.pose.trip.arriveMs+400);
      assert(await session.metro().sync());
      assert(await session.transition('ride',{id:'alight'}));
      assert(await session.transition('ride',{id:'exit'}));
      const end=await api('metro');
      at(end.pose.proof.readyMs);
      assert(await session.metro().sync());
      assert(await session.transition('landing'),session.fault());
      assert.deepEqual(session.street(),to.point);
      assert.deepEqual((await api('pose')).pose.point,to.point);
      assert.equal((await api('pose')).guide,dest);
      assert.equal(session.scene(),'street');
      session.world.at(...to.point);
    }
    const reload=await load();
    assert.deepEqual(reload.street(),initial.point);
    assert(await reload.transition('enter',{door:initial.id}));
    assert.equal(reload.lot().spec.cityHall,true);
  });
});
