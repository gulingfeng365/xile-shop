import test from 'node:test';
import assert from 'node:assert/strict';
import {selectPanelStop} from '../../../site/city2d-rebuild-game.js';
const opened={stage:'platform',lineId:'spine',stationId:'north',toId:'middle'};
const choice='choose:south';
function fixture(){
 const {promise,resolve}=Promise.withResolvers();
 let pending=true,pose={...opened},locked=false,reads=0,posts=[];
 const metro={pose:()=>pose,pending:()=>pending,actions:()=>[{id:choice,disabled:pending}],
   sync(){reads++;return promise}};
 const owner={metro:()=>metro,locked:()=>locked,transition:(...args)=>{posts.push(args);return true}};
 return {owner,posts,readCount:()=>reads,lock:()=>{locked=true},
   finish(changes={},success=true){pending=false;pose={...pose,...changes};resolve(success)}};
}
test('opening the yard through a clock read keeps a valid station choice on the same platform',async()=>{
 const f=fixture(),op=selectPanelStop(f.owner,opened,choice);
 assert.equal(f.readCount(),1);assert.deepEqual(f.posts,[]);
 f.finish();
 assert.equal(await op,true);
 assert.deepEqual(f.posts,[['ride',{id:choice}]]);
});
test('an old platform dialog cannot issue a movement, overwrite a different choice or follow a changed trip',async()=>{
 for(const changed of [{stationId:'west'},{lineId:'other'},{stage:'ride'},{toId:'elsewhere'}]){
  const f=fixture(),op=selectPanelStop(f.owner,opened,choice);
  f.finish(changed);
  assert.equal(await op,false);assert.deepEqual(f.posts,[]);
 }
 for(const id of ['exit','board','alight','transfer:south:platform','wait']){
  const f=fixture();
  assert.equal(await selectPanelStop(f.owner,opened,id),false);
  assert.equal(f.readCount(),0);assert.deepEqual(f.posts,[]);
 }
 for(const reason of ['failed','locked','replaced','already-chosen']){
  const f=fixture(),op=selectPanelStop(f.owner,opened,choice);
  if(reason==='locked')f.lock();
  if(reason==='replaced')f.owner.metro=()=>({});
  f.finish(reason==='already-chosen'?{toId:'south'}:{},reason!=='failed');
  assert.equal(await op,reason==='already-chosen');assert.deepEqual(f.posts,[]);
 }
 const f=fixture();f.finish();
 assert.equal(await selectPanelStop(f.owner,opened,'choose:elsewhere'),false);
 assert.deepEqual(f.posts,[]);
});
