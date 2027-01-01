// An in-memory managed guest server. No HTTP listener, accounts, cookies,
// release pointer or production bindings. Evict the station district even
// between its verified read and the action that consumes it.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {readFileSync} from 'node:fs';
import {openMapSnapshot} from '../../../site/city2d-map-reader.js';
import {mapFormat} from '../../../site/city2d-map-contract.js';
import {mapUpdate} from '../../../site/city2d-map-updates.js';
import {railMotionProtocol} from '../../../site/city2d-rail-resume.js';
import {sceneHost} from './scene-host.mjs';

const a='a'.repeat(64),b='b'.repeat(64);
const expected=JSON.parse(readFileSync(new URL('./review/evidence/pin.json',import.meta.url)));
async function example(){
 const view=await openMapSnapshot({pin:expected,acceptCandidate:true,
  read:key=>readFileSync(new URL('./candidate/'+key,import.meta.url))});
 for(const d of view.manifest.districts){
  if(!d.lines.some(id=>id.startsWith('xlu-')))continue;
  const district=await view.district(d.id);
  const hub=district.metro.city.stations.find(h=>h.lines.length===2);
  if(!hub)continue;
  const metro=structuredClone(district.metro);
  const [[left,s],[right,t]]=hub.lines.map(id=>{
   const line=metro.lines.find(l=>l.id===id);
   return [line,line.stations.find(s=>s.hub===hub.id)];
  });
  for(const [gate,line,other] of [[s,right,t],[t,left,s]]){
   gate.transfers=[{lineId:line.id,stationId:other.id,lineName:line.name,stationName:other.name,
    viaM:12,shaft:[...other.shaft]}];
  }
  const initial=district.locate(hub.plotId);
  assert.deepEqual(initial.point,s.point);
  return {view,area:{...district,metro},initial,left,right,s,t};
 }
 throw Error('missing measured city interchange');
}

test('guest station actions survive eviction, recheck both ends and retain only active district ids',async()=>{
 const {view,area,initial,left,right,s,t}=await example();
 const pin={...mapFormat,revision:'isolated-eviction',manifestDigest:'a'.repeat(64)};
 const blocked=new Map();
 for(const [l,gate] of [[left,s],[right,t]]){
  const metro=structuredClone(area.metro);
  metro.lines.find(q=>q.id===l.id).stations.find(q=>q.id===gate.id).access[1][0]++;
  blocked.set(l.id,{...area,metro});
 }
 const missing=structuredClone(area.metro);
 delete missing.lines.find(q=>q.id===right.id).stations.find(q=>q.id===t.id).transfers;
 blocked.set('withdrawn',{...area,metro:missing});
 let cold=false,available=true,closed=null,reads=0,now=100000,current=pin;
 const changes=[{kind:'building',id:'sample',layer:'interiors',before:{
  district:area.district,bounds:[0,0,1,1],plots:['sample'],streets:[]}}];
 function snapshot(version){
  const districts=view.manifest.districts.map(d=>d.id===area.district?{...d,digest:version.manifestDigest}:d);
  const amendment=version===pin?null:{parent:pin,changes};
  return {...view,pin:version,manifest:{...view.manifest,districts,amendment},
   ref:id=>districts.find(d=>d.id===id),cached:id=>id===area.district?cold?null:area:view.cached(id),
   async district(id,p){
    assert.deepEqual(p,version);
    assert.equal(id,area.district);
    if(!available)throw Error('temporarily unavailable');
    reads++;
    return blocked.get(closed)??area;
   }};
 }
 const previous=snapshot(pin),child=snapshot({...pin,revision:'isolated-child',manifestDigest:'c'.repeat(64)});
 const game=sceneHost({initial,units:[],scope:req=>req.verified,view:previous,
  clock:()=>({worldMs:now*50,motionMs:now,rate:50,revision:1,paused:false,protocol:railMotionProtocol})});
 cold=true;
 const host='localhost';
 async function call(scope,body=null,action='metro',status=200){
  const req=Readable.from(body?[Buffer.from(JSON.stringify(body))]:[]);
  Object.assign(req,{method:body?'POST':'GET',verified:scope,headers:{host,origin:'http://'+host,
    'content-type':'application/json','if-match':'"'+current.manifestDigest+'"'}});
  let code,result;
  await game(req,{writeHead(n){code=n},end(text){result=JSON.parse(text)}},action);
  assert.equal(code,status);
  return result;
 }
 const enter={id:'enter',seq:0,lineId:left.id,stationId:s.id};
 const first=await Promise.all([call(a,enter),call(b,enter)]);
 assert(first.every(q=>q.ok));
 now=first[0].pose.proof.readyMs;
 const action={id:'transfer:'+right.id+':'+t.id,seq:1};
 const offers=reply=>reply.actions.some(q=>q.id===action.id&&!q.disabled);
 const platforms=await Promise.all([call(a),call(b,null,'pose')]);
 assert(offers(platforms[0])&&offers(platforms[1].journey));
 for(const id of blocked.keys()){
  closed=id;
  assert(!offers(await call(a)));
  assert.equal((await call(a,action)).reason,'action-unavailable');
 }
 closed=null;
 available=false;
 assert.equal((await call(a,action,'metro',503)).reason,'scene-unavailable');
 available=true;
 const pair=await Promise.all([call(a,action),call(a,action)]);
 const started=pair.find(q=>q.ok);
 assert.equal(pair.filter(q=>q.ok).length,1);
 assert.equal(pair.find(q=>!q.ok).reason,'out-of-date');
 assert.equal(started.pose.stage,'transfer');
 assert(offers(await call(b)));
 now+=Math.floor((started.pose.proof.readyMs-now)/2);
 for(const [from,to] of [[previous,child],[child,previous]]){
  const before=await call(a);
  const delta=from===previous?changes:changes.map(({before,...q})=>({...q,before:undefined,after:before}));
  const event=mapUpdate(from.pin,to.pin,delta),change={previous:from,current:to,event};
  available=false;
  await assert.rejects(game.stageMapChange(change));
  available=true;
  assert.deepEqual(await call(a),before);
  const stage=await game.stageMapChange(change);
  assert.equal((await call(a,null,'metro',503)).reason,'map-update-pending');
  stage.commit();
  current=to.pin;
  const after=await call(a);
  assert.equal(after.seq,before.seq+1);
  assert.equal(after.pose.stage,'transfer');
  assert.deepEqual(after.pose.point,before.pose.point);
  assert.equal(after.pose.remainingMs,before.pose.remainingMs);
  assert.equal(after.saved.proof.manifestDigest,current.manifestDigest);
  assert(offers(await call(b)));
 }
 now=started.pose.proof.readyMs;
 const arrival=await call(a);
 assert.deepEqual(arrival.pose.point,t.platform);
 const exit=await call(a,{id:'exit',seq:arrival.seq});
 now=exit.pose.proof.readyMs;
 assert((await call(a,{id:'ack',seq:exit.seq})).settled);
 const before=reads;
 available=false;
 const done=await call(a,null,'pose');
 assert.deepEqual(done.pose.point,t.point);
 assert.equal(done.journey.pose,null);
 assert.equal(reads,before);
 assert.equal((await call(b,null,'metro',503)).reason,'scene-unavailable');
 available=true;
 assert(offers(await call(b)));
 assert(reads>before);
});
