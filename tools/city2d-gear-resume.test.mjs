import test from 'node:test';
import assert from 'node:assert/strict';
import {createGearResumeCache} from '../site/city2d-online.js';
import {superWalkPaces} from '../site/city2d-super-walk.js';

const scope='b'.repeat(64);

test('equipped 超级跑 stays active immediately after document.hidden true -> false',()=>{
 const mem=new Map();
 const storage=()=>({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)});
 const cache=createGearResumeCache({storage,now:()=>1000});
 cache.save(scope,true);

 let hidden=false,serverAllowed=true,serverEquipped=true;
 const apply=()=>superWalkPaces(36,36,{
  authorized:serverAllowed||cache.equipped(scope),
  equipped:serverEquipped||cache.equipped(scope),
  focused:!hidden,land:true,freeFoot:true,sprint:false
 });
 assert.equal(apply().manual,3636);

 hidden=true;
 serverAllowed=false;serverEquipped=false;
 assert.equal(apply().active,false,'hidden tab does not keep boosted walking');
 assert.equal(cache.equipped(scope),true,'backgrounding must keep the equipped cache');

 const started=performance.now();
 hidden=false;
 const resumed=apply();
 const waited=performance.now()-started;
 assert.equal(resumed.active,true);
 assert.equal(resumed.manual,3636);
 assert.ok(waited<50,'gear must resume from cache without waiting for the 3s poll');

 const reload=createGearResumeCache({storage,now:()=>2000});
 assert.equal(reload.equipped(scope),true);
 const afterReload=superWalkPaces(36,26,{
  authorized:reload.equipped(scope),equipped:reload.equipped(scope),
  focused:true,land:true,freeFoot:true,sprint:false
 });
 assert.equal(afterReload.navigation,2626);

 cache.save(scope,false);
 assert.equal(cache.equipped(scope),false);
 cache.save(scope,true);
 cache.clear();
 assert.equal(cache.equipped(scope),false);
});
