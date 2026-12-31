import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ordinaryOutbox} from '../site/city2d-rebuild-session.js';
const oldOutbox=process.env.XILE_OLD_SESSION?(await import(process.env.XILE_OLD_SESSION)).ordinaryOutbox:null;
const root=process.env.XILE_SIGNED_MAP_ROOT??new URL('../development/map-versioning/rebuild/rail-map',import.meta.url).pathname;
const pin=JSON.parse(readFileSync(root+'/pin.json'));
const life='a'.repeat(64),scope='b'.repeat(64),origin=[7895417,8349693];
const mapStorage=new Map();
globalThis.window={};
globalThis.sessionStorage={setItem:(k,v)=>mapStorage.set(k,v),getItem:k=>mapStorage.get(k)??null,removeItem:k=>mapStorage.delete(k)};
globalThis.localStorage=globalThis.sessionStorage;
const before={pin,scene:'street',seq:1,motionMs:2000,point:origin};
const path=Array.from({length:1800},(_,i)=>[origin[0]+2*(i+1),origin[1]]);
test('actual ordinary outbox retains a long unsent draft and exact original attempted head separately',()=>{
 const old=oldOutbox?.(scope,pin,life),next=ordinaryOutbox(scope,pin,life);
 const head={pin,action:'move',seq:1,points:path.slice(0,512),acceptPrefix:true};
 const tail=path.slice(512);
 if(old)assert.equal(old.write(before,head,tail,true),false);
 assert.equal(next.write(before,head,tail,true),true);
 let v=ordinaryOutbox(scope,pin,life).read();
 assert.equal(v.draft,true);assert.deepEqual([...v.request.points,...v.tail],path);
 assert.equal(ordinaryOutbox(scope,pin,'c'.repeat(64)).read(),null);
 const exact={...head,points:path.slice(0,100)};const rest=path.slice(100);
 assert.equal(next.write(before,exact,rest),true);
 v=ordinaryOutbox(scope,pin,life).read();
 assert.equal(v.draft,undefined);assert.deepEqual(v.request,exact);assert.deepEqual(v.tail,rest);
 assert.equal(next.write(before,{...exact,points:path},[]),false,'never enlarges a submitted request');
 assert.deepEqual(ordinaryOutbox(scope,pin,life).read().request,exact);
 next.clear();assert.equal(ordinaryOutbox(scope,pin,life).read(),null);
});
test('actual private native journal segments survive long local motion and cold load without a tail cap',()=>{
 const src=readFileSync(new URL('../site/city2d-rebuild-session.js',import.meta.url),'utf8');
 const a=src.indexOf('  let nativePending=null,nativeStored=false,'),z=src.indexOf('  function adoptNativeTail',a);
 const append=src.slice(src.indexOf('function append('),src.indexOf('// This is display metadata'));
 const make=new Function('saved','nativeArrivalKey','localTailPoints','localStorage','crypto','same','point','riding','floor','metro','fault',
  'let sending=null,steps=[];\n'+append+src.slice(a,z)+'\nreturn {beginNativeArrival,recordNativeStep,nativeArrivalVisual,nativeArrivalCanWalk,restoreNativePending,read:()=>nativePending,storeNativePending};');
 const same=(a,b)=>a?.[0]===b?.[0]&&a?.[1]===b?.[1],point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
 const key='native-test';const db=new Map();let bytes=0,maxWrite=0;
 const storage={setItem(k,v){bytes+=v.length;maxWrite=Math.max(maxWrite,v.length);db.set(k,v)},getItem:k=>db.get(k)??null,removeItem:k=>db.delete(k)};
 const build=()=>make(before,key,131072,storage,crypto,same,point,()=>null,null,{pose:()=>null,pending:()=>false},null);
 let local=build();const actual=[origin[0]+20,origin[1]+36];assert.equal(local.beginNativeArrival(actual),true);
 // Deliberately retain real individual turning vertices (no collinear compression).
 const points=[];let p=actual;
 for(let i=0;i<1800;i++){p=[p[0]+2,p[1]+(i%2?2:-2)];points.push(p);local.recordNativeStep(p);assert.equal(local.nativeArrivalCanWalk(),true);}
 assert.deepEqual(local.nativeArrivalVisual(),points.at(-1));assert.equal(local.read().tail.length,1800);
 const meta=JSON.parse(db.get(key));assert.equal(meta.sealed,1792);assert.equal(meta.tail.length,8);
 assert.ok(maxWrite<16000,'segment write remains bounded, not full tail');
 local=build();local.restoreNativePending();assert.equal(local.read().tail.length,points.length);
 assert.deepEqual(local.read().tail,points);assert.deepEqual(local.nativeArrivalVisual(),points.at(-1));assert.equal(local.nativeArrivalCanWalk(),true);
 local.storeNativePending(null);assert.equal(db.size,0);
});
