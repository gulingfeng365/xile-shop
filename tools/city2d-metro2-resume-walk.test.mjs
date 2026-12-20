import assert from 'node:assert/strict';
import test from 'node:test';
import {rememberMetroWalk,resumeMetroWalk,clearMetroWalk,metro2Sample} from '../site/city2d-corridors.js';
const scope='b'.repeat(64);
const {id,from,to}=metro2Sample(1802480400000);
const me={generation:2,metro2Journey:{id,from,to,generation:2}};
const destination={name:to,x:7894120,y:8350068};
const trip={scope,state:'metro-riding',service:id,from,to,index:1,legs:[{}],destination};
function tab(){
 let raw=null;
 return ()=>({getItem:()=>raw,setItem:(_,v)=>raw=v,removeItem:()=>raw=null})
}
test('same accepted service can resume its walk across repeated refreshes only until arrival',()=>{
 const s=tab();
 rememberMetroWalk(s,me,trip);
 for(let n=0;n<2;n++)assert.deepEqual(resumeMetroWalk(s,scope,me),
  {metro:true,state:'metro-riding',service:id,scope,from,to,destination});
 clearMetroWalk(s);
 assert.equal(resumeMetroWalk(s,scope,me),null);
});
test('no seat, different generation, character, service and direction cannot inherit a walk',()=>{
 const s=tab();rememberMetroWalk(s,me,trip);
 assert.equal(resumeMetroWalk(s,'c'.repeat(64),me),null);
 for(const who of [{},{...me,generation:3},...[{id:id+'1'},{from:to,to:from},{generation:3}].map(q=>({...me,metro2Journey:{...me.metro2Journey,...q}}))])
  assert.equal(resumeMetroWalk(s,scope,who),null);
});
test('manual, pending and intermediate rides cannot skip a transfer; storage failure is harmless',()=>{
 for(const alter of [{state:'metro-boarding'},{legs:[{},{}]},{service:null}]){
  const s=tab();rememberMetroWalk(s,me,{...trip,...alter});
  assert.equal(resumeMetroWalk(s,scope,me),null);
 }
 const denied=()=>{throw Error('blocked')};
 rememberMetroWalk(denied,me,trip);
 assert.equal(resumeMetroWalk(denied,scope,me),null);
});
