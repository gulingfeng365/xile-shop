/** Isolated regression against the exact map plan() and rural loader.
 * node tools/verify-invalid-map-tap-navigation.mjs
 * Synthetic map coordinates and route manager; no user account or network. */
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const find=(start,end)=>{const a=source.indexOf(start),b=source.indexOf(end,a);assert(a>=0&&b>a,'source binding '+start);return source.slice(a,b)};
const planSource=find('function plan(k,tx,ty){','\nconst buttons=');
const deferSource=find('function deferRuralRoute(','\nfunction ruralHullReady');
assert.match(source,/else plan\(k,a,b\)/,'ordinary canvas click must use tested source plan');
function makeFixture(planSource,deferSource,opt={}){
 const fixture=new Function('opt',deferSource+'\n'+planSource+`
 let x=0,y=0,locationId='street',ruralPendingRoute=0,ready=opt.ready!==false,passable=opt.passable!==false;
 let blockedModal=false,nav='棠湖街',oldMarker={},marker=oldMarker,path=[[10,0],[20,0]],original=path;
 let cancels=0,stops=0,started=[],message='',pending=null,refreshes=0,autoWalk=true;
 const watching=opt.watching!==false?{id:'ordinary-follower'}:null;
 const world63OwnerPlay=opt.owner!==false,car=!!opt.car,cab=null,passage=null,bridgeRide=null,cycleRide=!!opt.cycle;
 const indoor=()=>false,paused=()=>blockedModal,registeredParkAwaitingCurrent=()=>!!opt.parking;
 const street={door:[100,200,'图书馆']},pois=()=>street;
 const walkable=(u,v)=>passable&&Number.isFinite(u)&&Number.isFinite(v);
 const route=()=>[[5,5]],refresh=()=>refreshes++,tell=t=>message=t;
 const setCar=()=>{throw Error('unexpected vehicle change')};
 const openDestinationFinder=()=>{message='opened finder'};
 const rebuilt=opt.rebuilt?{measuredKey:()=>true,world:{door:id=>id==='door',gate:()=>false,walk:()=>opt.rebuiltRoute?{points:[[11,12],[13,14]],distanceM:12}:null},crossing:{follow:p=>p}}:null;
 const ruralTerrain=opt.rural?{route(_points,callback){pending=callback;return Promise.resolve({state:'ready'})}}:null;
 const ruralPointReady=()=>ready;
 const stop=()=>{stops++;nav='';path=[];ruralPendingRoute++};
 const transitGuide=opt.named?null:{cancel(){cancels++;stop();marker=null}};
 const guideWalkingDestination=(name,u,v)=>{stop();started.push([name,u,v]);nav='new';path=[[u,v]];marker={name,u,v}};
 const snapshot=()=>({samePath:original===path,oldMarker:oldMarker===marker,autoWalk,cancels,stops,started:started.slice(),message,nav,refreshes,pending:pending!==null});
 return {plan,read:snapshot,ready:(value=true)=>{ready=value},passable:value=>{passable=value},move:()=>{x+=2},pause:()=>{blockedModal=true},complete:()=>{const cb=pending;pending=null;if(cb)cb()}};
 `)(opt);
 return fixture;
}
function preserved(s){return s.samePath&&s.oldMarker&&s.nav==='棠湖街'&&s.autoWalk&&s.cancels===0&&s.stops===0&&s.started.length===0}
function chosen(s,name='选定地点'){return !s.samePath&&!s.oldMarker&&!s.autoWalk&&s.cancels===1&&s.started.length===1&&s.started[0][0]===name}
function run(planSource,deferSource){
 const results=[];
 function test(name,fn){try{fn();results.push({name,ok:true})}catch(e){results.push({name,ok:false,error:e.message})}}
 const fixture=opts=>makeFixture(planSource,deferSource,opts);
 test('invalid loaded click preserves active transit and follow path',()=>{const f=fixture({passable:false});f.plan(null,100,200);const s=f.read();assert(preserved(s)&&s.message.includes('走不通'),JSON.stringify(s))});
 test('invalid loaded click preserves named path without transit',()=>{const f=fixture({passable:false,named:true});f.plan(null,100,200);assert(preserved(f.read()),JSON.stringify(f.read()))});
 test('valid loaded click replaces old path exactly once',()=>{const f=fixture();f.plan(null,100,200);const s=f.read();assert(chosen(s)&&s.started[0][1]===100&&s.started[0][2]===200,JSON.stringify(s))});
 test('valid named door picks real label and point',()=>{const f=fixture();f.plan('door');assert(chosen(f.read(),'图书馆'),JSON.stringify(f.read()))});
 test('unloaded invalid destination retains old path before and after load',()=>{const f=fixture({rural:true,ready:false,passable:false});f.plan(null,100,200);assert(f.read().pending&&preserved(f.read()),JSON.stringify(f.read()));f.ready();f.complete();assert(preserved(f.read())&&f.read().message.includes('走不通'),JSON.stringify(f.read()))});
 test('unloaded valid destination replaces only after load',()=>{const f=fixture({rural:true,ready:false});f.plan(null,100,200);assert(preserved(f.read()),JSON.stringify(f.read()));f.ready();f.complete();assert(chosen(f.read()),JSON.stringify(f.read()))});
 test('unloaded point discarded when actual feet have moved',()=>{const f=fixture({rural:true,ready:false});f.plan(null,100,200);f.move();f.ready();f.complete();assert(preserved(f.read()),JSON.stringify(f.read()))});
 test('unloaded point discarded when modal opens before completion',()=>{const f=fixture({rural:true,ready:false});f.plan(null,100,200);f.pause();f.ready();f.complete();assert(preserved(f.read()),JSON.stringify(f.read()))});
 test('newer valid route supersedes outstanding deferred selection',()=>{const f=fixture({rural:true,ready:false});f.plan(null,100,200);f.ready();f.plan(null,300,400);f.complete();const s=f.read();assert(chosen(s)&&s.started[0][1]===300,JSON.stringify(s))});
 test('measured route still accepted without alternate guide',()=>{const f=fixture({rebuilt:true,rebuiltRoute:true});f.plan('door');const s=f.read();assert(!s.samePath&&s.cancels===1&&s.nav==='door'&&!s.autoWalk&&s.started.length===0&&s.refreshes===1,JSON.stringify(s))});
 test('parking guard preserves route, rejects any new selection',()=>{const f=fixture({parking:true});f.plan(null,100,200);assert(preserved(f.read())&&f.read().message.includes('停车'),JSON.stringify(f.read()))});
 test('cycle guard preserves route, rejects walking plan',()=>{const f=fixture({cycle:true});f.plan(null,100,200);assert(preserved(f.read())&&f.read().message.includes('下车'),JSON.stringify(f.read()))});
 test('legacy blocked target retains former path but stops resident following as before',()=>{const f=fixture({owner:false,passable:false});f.plan(null,100,200);const s=f.read();assert(s.samePath&&s.oldMarker&&!s.autoWalk&&s.cancels===0&&s.stops===0&&s.started.length===0,JSON.stringify(s))});
 return results;
}
const results=run(planSource,deferSource);
for(const r of results)console.log((r.ok?'PASS ':'FAIL ')+r.name+(r.error?': '+r.error:''));
const failures=results.filter(r=>!r.ok);
console.log((results.length-failures.length)+'/'+results.length+' passed');
assert.equal(failures.length,0,JSON.stringify(failures));
