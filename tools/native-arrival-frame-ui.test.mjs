import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../site/city2d-rebuild-game.js',import.meta.url),'utf8');
const helper=src.slice(src.indexOf('  function closeNativeArrivalUI(){'),src.indexOf('  function holdOwnerFrame('));
const away=src.slice(src.indexOf('      if(away||session.nativeArrivalNotice'),src.indexOf('      if(!session.ready(...p))'));
assert.ok(helper.includes('async function retry()')&&away.includes('nativeArrivalFrame'));
const harness=(guard=2,marker=false)=>{
 const v={get:0,place:[],halt:[],mark:[],scene:true,owner:{point:[5,7],ownerMarker:marker},readout:{hidden:true,textContent:''},bar:{hidden:true,items:[],replaceChildren(...a){this.items=a},append(...a){this.items.push(...a)}}};
 let resolve=null;
 const session={nativeHandoffGuard:guard,locked:()=>false,metro:()=>({pending:()=>false}),street:()=>[1,2],nativeArrivalNotice:()=>v.owner,
  recoverNativeArrival:async(p,f,current)=>{assert.deepEqual(p,[5,7]);assert.equal(f,null);assert.equal(current(),true);v.get++;const ok=await new Promise(r=>{resolve=r});return ok}};
 const click=(id)=>v.bar.items.find(x=>x.id===id)?.fn();
 const h=new Function('v','session',
 'const button=(id,label,fn)=>({id,label,fn}),bar=v.bar,readout=v.readout,set=(el,t)=>el.textContent=t,frameCurrent=()=>v.scene;'+
 'const context={place:p=>v.place.push(p)},distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);'+
 'function holdOwnerFrame(m){v.halt.push(m);return true} let away=true,nativeArrivalUI=null;'+
 helper+'\nreturn {frame:(p)=>{'+away+';v.mark.push(p);return false},state:()=>({away,nativeArrivalUI})};'
 )(v,session);
 return {v,h,click,end:ok=>resolve(ok)};
};
const settle=()=>new Promise(r=>setTimeout(r,0));
test('actual new frame blocks erroneous ordinary long path without permanent loading, one GET and real retry affordance',async()=>{
 const {v,h,click,end}=harness();
 for(let n=0;n<8;n++)assert.equal(h.frame([5,7]),true);
 assert.equal(v.get,1);assert.deepEqual(v.halt,[]);assert.deepEqual(v.mark,[]);assert.equal(v.readout.hidden,false);
 end(false);await settle();
 assert.match(v.readout.textContent,/已保留/);assert.equal(v.bar.items.length,2);
 for(let n=0;n<4;n++)assert.equal(h.frame([5,7]),true);
 assert.equal(v.get,1,'no automatic read or repeat command per frame');
 click('native-arrival-retry');assert.equal(v.get,2);end(true);await settle();
 assert.equal(h.state().away,false);assert.equal(v.readout.hidden,true);assert.deepEqual(v.halt,[]);
 assert.equal(h.frame([1,2]),false);assert.deepEqual(v.mark,[[1,2]]);
});
test('unknown original parking marker cannot be skipped; ordinary no-marker view can explicitly use confirmed position',async()=>{
 const a=harness(2,true);assert.equal(a.h.frame([5,7]),true);a.end(false);await settle();
 assert.equal(a.v.bar.items.some(x=>x.id==='native-arrival-confirmed'),false);assert.deepEqual(a.v.place,[]);
 const b=harness();assert.equal(b.h.frame([5,7]),true);b.end(false);await settle();b.click('native-arrival-confirmed');
 assert.deepEqual(b.v.place,[[1,2]]);assert.equal(b.h.state().away,false);assert.equal(b.v.get,1);assert.deepEqual(b.v.mark,[]);
});
test('mixed obsolete session cannot submit an arbitrary local step',()=>{
 const {v,h}=harness(1);assert.equal(h.frame([5,7]),true);assert.equal(v.get,0);assert.deepEqual(v.mark,[]);assert.equal(v.halt.length,1);
});
