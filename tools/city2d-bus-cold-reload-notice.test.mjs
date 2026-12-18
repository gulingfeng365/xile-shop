import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {busReloadNotice} from '../site/city2d-visual-return.js';

const scope='a'.repeat(64),other='b'.repeat(64);
function tab(){
 const rows=new Map();
 return {rows,storage:()=>({setItem:(k,v)=>rows.set(k,v),removeItem:k=>rows.delete(k),getItem:k=>rows.get(k)})};
}
test('cold reload notice is one bit, tab-local, scope-bound and consumed once',()=>{
 const store=tab(),original=busReloadNotice(store);
 original.set(scope,true);
 assert.deepEqual([...store.rows.values()],['1']);
 assert.equal(busReloadNotice(tab()).take(scope),false);
 assert.equal(busReloadNotice(store).take(other),false);
 assert.equal(busReloadNotice(store).take(scope),true);
 assert.equal(busReloadNotice(store).take(scope),false);
 original.set(scope,true);original.set(scope,false);
 assert.equal(busReloadNotice(store).take(scope),false);
 original.set('not an authenticated scope',true);
 assert.equal(store.rows.size,0);
});
test('the one-shot map message never changes position or claims a seat',()=>{
 const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const a=source.indexOf('function revealStreetView(){'),b=source.indexOf('function frame(t){',a);
 const show=Function('scope','interruptedBus','stable','silverRide','trainRide','tell',
  'let mapEntryPainted=false;const visualScope=scope,canvas={parentElement:{removeAttribute(){}}},document={body:{removeAttribute(){}}},society=null,$=()=>null,stableStreetView=()=>stable;'+
  source.slice(a,b)+';revealStreetView();revealStreetView()');
 const store=tab(),original=busReloadNotice(store),normal=[];
 original.set(scope,true);show(scope,original,true,null,null,v=>normal.push(v));
 assert.deepEqual(normal,['上次公交行程未恢复。当前地图位置不代表车辆已到站。']);
 const live=[];
 original.set(scope,true);show(scope,original,true,{},null,v=>live.push(v));
 assert.deepEqual(live,[]);
 assert.equal(original.take(scope),false);
 const disabled=busReloadNotice({storage(){throw Error('not available')}});
 disabled.set(scope,true);
 assert.equal(disabled.take(scope),false);
});
