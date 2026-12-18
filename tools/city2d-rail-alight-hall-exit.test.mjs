import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
const app=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const transit=readFileSync(new URL('../site/city2d-transit.js',import.meta.url),'utf8');
const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);assert.ok(i>=0&&j>i);return s.slice(i,j)};
const arrival=cut(app,'  arrive({i,j,name,x:homeX,y:homeY,door}', '\n});');
const next=cut(transit,'  async function next()', '  let interfere;');

const makeHall=Function('world63OwnerPlay','tile',`
 let bridgeRide,locationId,floor,x,y,room,trail,throttle;
 const width=840,originY=j=>j*720-160,world={at:()=>tile},car=false;
 const canvas={dataset:{},focus(){}},stop='stop'+tile.key,street={[stop]:[7,9]};
 const visits=[],notes=[],moves=[];
 const book={visited:[]},setWaypoint=()=>{},destinations=()=>{},refresh=()=>{},saveBook=()=>{};
 const subway=t=>{visits.push(t.key);room={exit:[420,499,'出站','回到街道']};locationId='metro-'+t.key;notes.push('既有进站提示')};
 const autoTrip=null,tell=s=>notes.push(s),metroIndoorWalk=p=>moves.push(p);
 return {arrive:({${arrival}}).arrive,visits,notes,moves,where:()=>locationId};
`);
const hub=(name,key)=>({key,terminal:{mode:'高铁',name},stops:{['metro-'+key]:[1,2]}});
const lake={name:'松泽湖站',i:8347,j:10889},west={name:'喜乐西站',i:9396,j:11592};
function ride(answer){
 const called=[];let release;
 const reply=new Promise(resolve=>{release=resolve});
 const step=Function('reply','called','lake',`
  const line={mode:'高铁',name:'G102'},leg={from:'喜乐西站',to:lake.name};
  let trip=[leg],finishing=false,boarded=true,alight=false,from;
  const railRide=true,railTrip={id:'accepted',generation:7},journey=Promise.resolve(),metroRide=null,railRecord=()=>null;
  const progress={},railLife=()=>reply,hud={hidden:true},releaseKeys=null,leave=()=>{},dialog={close(){}};
  const stops=new Map([[leg.to,lake]]),arrive=(...x)=>called.push(x),setTimeout=()=>{};
  ${next}
  return {next,progress};
 `)(reply,called,lake);
 return {...step,called,release:()=>release({me:{railHistory:[{id:'accepted',generation:7,line:'G102',to:answer}]}})};
}

test('confirmed terminal gets its actual exit hint only after the matching arrival receipt',async()=>{
 const r=ride(lake.name),pending=r.next();await Promise.resolve();assert.deepEqual(r.called,[]);
 r.release();await pending;
 assert.deepEqual(r.called,[[lake,'高铁',{railAlightedAt:lake.name}]]);
 const h=makeHall(true,hub(lake.name,226825328));h.arrive(...r.called[0]);
 assert.equal(h.where(),'metro-226825328');
 assert.deepEqual(h.moves,[]);
 assert.match(h.notes.at(-1),/已在 松泽湖站 下车。请走到「出站」，点「回到街道」/);
 const k=makeHall(true,hub(west.name,241469164));k.arrive(west,'普通铁路',{railAlightedAt:west.name});
 assert.match(k.notes.at(-1),/已在 喜乐西站 下车/);
});

test('wrong receipt, failure return, foreign station, nonrail and trial do not get a false arrival hint',async()=>{
 const r=ride(west.name),pending=r.next();r.release();await pending;
 assert.deepEqual(r.called,[]);assert.equal(r.progress.title,'等待到站确认');
 for(const [formal,tile,target,mode,option] of [
  [true,hub(west.name,241469164),west,'高铁',undefined],
  [true,hub(west.name,241469164),lake,'高铁',{railAlightedAt:lake.name}],
  [true,hub(lake.name,226825328),lake,'航空',{railAlightedAt:lake.name}],
  [false,hub(lake.name,226825328),lake,'高铁',{railAlightedAt:lake.name}]
 ]){
  const h=makeHall(formal,tile);h.arrive(target,mode,option);
  assert.deepEqual(h.notes,['既有进站提示']);assert.deepEqual(h.moves,[]);
 }
});
