import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
import {create,act} from '../../society/model.mjs';
import {associationView} from '../../society/associations.mjs';
import {junctionAt} from '../../society/traffic.mjs';
import {instruction} from '../../../site/city2d-junction.js';
import {marchPoint,square,attendance,assemblyBounds} from '../../../site/city2d-associations.js';
import {activityView,localCounts,followTarget,nearbyMarchers,ActivityCursor} from '../src/assembly.mjs';
import {Interest,countVisible} from '../src/interest.mjs';
import {member} from '../fixtures/connection.mjs';

const go=(s,id,op,args={},spot)=>act(s,id,{type:'association',op,...args},null,spot);
const read=(s,id)=>associationView(s,id).events[0];
const options={permitted:()=>true,version:1};
function setup(size,kind=0,city=0){
 const s=create(0),base=square(city),spot={room:'street',x:base.x+184,y:base.y};
 go(s,'p0','start',{city,kind,slogan:'市民图书馆'},spot);
 const event=s.assemblies[0].id;
 for(let i=1;i<size;i++)go(s,'p'+i,'attend',{event},spot);
 return {s,spot,event,city,kind};
}
test('100 attendees, 300 stationary demonstrators, 500 marchers, 1000 in one area use original registration and separate estimates',t=>{
 for(const n of [100,300,500,1000]){
  const {s,spot,event}=setup(n,n===300?1:0);
  const e=read(s,'p0'),expected=attendance(e,s.now);
  assert.equal(e.registered,n);assert.equal(e.count,n+expected);
  const p=activityView(e,spot,s.now,options);
  assert.equal(p.registered,n);assert.equal(p.staged,expected);assert.equal(p.serviceCount,e.count);
  assert.ok(p.joined&&p.nearby);
  assert.equal(activityView(e,spot,s.now,{...options,permitted:()=>false}),null);
  assert.doesNotMatch(JSON.stringify(p),/owner|participants|volunteers|p0/);
  const far=activityView(e,{...spot,x:spot.x+50000},s.now,options);
  assert.equal(far.slogan,undefined);
  const rows=s.assemblies[0].participants.map((alias,i)=>member(alias,{...spot,
   x:spot.x+i%50,y:spot.y+i%40,joined:true,confirmed:true,following:i%2===0,event}));
  const watcher=member('viewer',{...spot,joined:false,event,confirmed:true});
  const counts=localCounts(e,s.now,[...rows,...rows,watcher,{...watcher,alias:'missing',confirmed:false}]);
  assert.deepEqual(counts,{present:n,following:n/2,watching:1,available:n+1});
  const interest=new Interest({metre:24,visible:()=>true,priority:(_,q)=>q.alias==='p99'});
  const items=interest.project(watcher,new Map(rows.map(q=>[q.alias,q])),0);
  assert.equal(countVisible(items),n);assert.ok(items.has('p99'));
  if(n>200)assert.ok(items.size<n);
  const a=marchPoint(e,s.now+1e6),b=marchPoint(e,s.now+3e6);
  if(n===300)assert.equal(a.x,b.x);else assert.notEqual(a.x,b.x);
  assert.equal(e.registered,n);
  go(s,'p1','withdraw',{event});assert.equal(read(s,'p1').registered,n-1);
  assert.equal(read(s,'p1').joined,false);go(s,'p1','attend',{event},spot);
  assert.equal(read(s,'p1').registered,n);assert.throws(()=>go(s,'p1','attend',{event},spot));
  go(s,'p0','end',{event});
  assert.equal(activityView(read(s,'p1'),spot,s.now,options).phase,'ended');
  assert.equal(localCounts(read(s,'p1'),s.now,rows).available,0);
  assert.equal(nearbyMarchers(read(s,'p1'),s.now,{left:0,top:0,right:1e8,bottom:1e8},true).length,0);
  t.diagnostic(JSON.stringify({registrations:n,staged:expected,visible:countVisible(items),detailOrAggregates:items.size}));
 }
});
test('manual input cancels only follow in the actual R849 map branch, proximity cannot auto-enrol a bystander',()=>{
 const {s,event,spot}=setup(2),e=read(s,'p1');
 const src=readFileSync(new URL('../../../site/city2d.js',import.meta.url),'utf8');
 const start=src.indexOf('let walkingMarch=0;'),end=src.indexOf('let stride,exerting=',start);
 const a=src.indexOf('let nextMarchPoint;'),b=src.indexOf('canvas.dataset.marching',a);
 const frame=createContext({nearbyAssembly:()=>e,society:{sceneTime:()=>s.now},watching:false,
  stop:()=>{},clearInput:()=>{},tell:()=>{},marchPoint,a:0,b:0,path:[],e});
 runInContext(src.slice(start,end)+';joinWalk(e);function move(){'+src.slice(a,b)+';return nextMarchPoint}',frame);
 const own={...spot,follow:event};
 assert.deepEqual(runInContext('move()',frame),followTarget(e,own,s.now));
 frame.a=1;assert.equal(runInContext('move()',frame),undefined);assert.equal(runInContext('walkingMarch',frame),0);
 assert.ok(read(s,'p1').joined);assert.equal(followTarget(e,{...own,manual:true},s.now),null);
 assert.equal(followTarget(read(s,'onlooker'),own,s.now),null);
 assert.throws(()=>go(s,'other','start',{city:0,kind:1,slogan:'一'},spot));
});
test('original volunteer IDs and active traffic controls are projected, never triggered by raw headcount',t=>{
 let active=0;
 for(let city=0;city<63;city++){
  const {s}=setup(1,0,city),e=read(s,'p0'),at=s.now+1800000;
  const {x,y}=marchPoint(e,at),cam={left:x-260,right:x+260,top:y-150,bottom:y+150};
  const people=nearbyMarchers(e,at,cam,true);
  assert.ok(people.length>0);assert.equal(new Set(people.map(q=>q.id)).size,people.length);
  assert.ok(people.every(p=>p.event===e.id));assert.deepEqual(nearbyMarchers(e,at,cam,false),[]);
  const box=assemblyBounds(e,at);
  for(let u=box.l;u<=box.r;u+=110){
   const node=junctionAt(u,y);if(!node)continue;
   const original=instruction(node,at,[],[e]);
   if(original.mode==='人群过街'){
    active++;
    assert.deepEqual(original.lights,[0,0]);assert.equal(instruction(node,e.end,[],[e]).mode,'自动');break;
   }
  }
 }
 assert.ok(active>0);t.diagnostic('cities with active sampled crossing '+active);
});
test('scope-limited effects play once, gaps require current state, late arrivals and expiry cannot replay speeches',()=>{
 const effects=[],repair=[];
 const player=new ActivityCursor({scope:'team1',allowed:e=>!e.private,render:e=>effects.push(e.id),repair:(...a)=>repair.push(a)});
 const first={id:17,phase:'active',at:5,scope:'team1',version:8};
 const event={id:'speech',assembly:17,at:6,until:40,scope:'team1'};
 const delta={...first,at:7,base:8,version:10,effects:[event,event]};
 assert.ok(player.full(first));
 for(const e of [{...event,private:true},{...event,scope:'team2'},{...event,assembly:2}]){
  assert.equal(player.apply({...delta,effects:[e]},8),false);
 }
 assert.ok(player.apply(delta,8));assert.equal(player.apply(delta,10),false);
 assert.ok(player.apply({...delta,base:10,version:11},12));assert.deepEqual(effects,['speech']);
 assert.equal(player.apply({...delta,base:13,version:14},13),false);
 assert.equal(player.apply({...delta,base:15,version:16},14),false);
 assert.deepEqual(repair,[[17,11]]);
 assert.ok(player.full({...first,version:16,at:30}));
 assert.ok(player.apply({...delta,base:16,version:17,at:41,effects:[{...event,id:'late'}]},41));
 assert.ok(player.apply({...delta,base:17,version:18,at:44,phase:'ended',effects:[]},44));
 assert.equal(player.played.size,0);
 assert.equal(player.full({...first,version:19,at:50}),false);
 assert.deepEqual(effects,['speech']);
});
