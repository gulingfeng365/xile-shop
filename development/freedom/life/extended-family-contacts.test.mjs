import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {coreX,coreY} from '../../../site/city2d-grid.js';
import {localDay} from '../../../site/city2d-leisure.js';
import {extendedFamilyKeys,extraFamilyPlans} from '../../../site/city2d-family.js';
import {sandbox,guest} from '../../society/preview.mjs';
import worker from '../../society/worker.mjs';

test('family contact topology is stable per actor and generation but not limited to one length',()=>{
 const counts=new Set();
 for(let i=0;i<40;i++){
  const id='fixture-'+i,keys=extendedFamilyKeys(id,1);
  counts.add(keys.length);
  assert.deepEqual(keys,extendedFamilyKeys(id,1));
  assert.equal(new Set(keys).size,keys.length);
  assert(keys.every(k=>Object.hasOwn(extraFamilyPlans,k)));
 }
 assert.deepEqual([...counts].sort(),[1,2,3,4]);
 assert.deepEqual(extendedFamilyKeys(undefined,1),[]);
});

test('an ordinary player visits a stable added family contact without altering the existing three heirs',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'freedom-family-contacts-')),opened=[];
 const now=3600000;
 const open=()=>{const e=sandbox(join(dir,'family.sqlite'));opened.push(e);e.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50});return e};
 let env=open();
 t.after(()=>{for(const e of opened)if(e.db.isOpen)e.db.close();rmSync(dir,{recursive:true,force:true})});
 const witness=await guest(env.db),other=await guest(env.db);
 const http=(who,body,path='')=>worker.fetch(new Request('http://127.0.0.1/api/world/society'+path,{
  ...(body?{method:'POST',body:JSON.stringify(body)}:{}),
  headers:{origin:'http://127.0.0.1','content-type':'application/json',cookie:'trial_id='+who.token}
 }),env);
 const ok=async(...args)=>{const r=await http(...args);assert.equal(r.status,200,await r.clone().text());return r.json()};
 const s=await ok(witness),contact=s.life.additionalFamily[0],key=contact.key;
 assert.equal(s.life.family.length,3);
 await ok(witness,{room:'street',x:coreX+160,y:coreY+200},'/presence');
 const request=(op,id,extra={})=>({type:'daylife',op,day:localDay(now),request:id,...extra});
 const legacy=await ok(witness,request('call','family-old-call',{index:0}));
 assert.equal(legacy.me.daily.family[0].pending,'asked');
 const dial=request('call','family-extra-call',{kinKey:key});
 const called=await ok(witness,dial);
 assert.equal(called.me.daily.kinContacts[key].pending,'asked');
 assert.match(called.me.history[0],new RegExp(extraFamilyPlans[key].plan[0].slice(0,4)));
 assert.equal((await http(witness,request('call','family-not-key',{kinKey:'invented'}))).status,409);
 assert.equal((await http(witness,request('call','family-repeat-key',{kinKey:key}))).status,409);
 const visit=request('visit','family-extra-visit',{kinKey:key});
 const visited=await ok(witness,visit);
 assert.equal(visited.me.daily.kinContacts[key].closeness,1);
 assert.equal(visited.me.daily.family[0].pending,'asked');
 assert.equal((await ok(witness,visit)).replay,true);
 assert.equal((await ok(other)).me.daily?.kinContacts,undefined);
 const before=visited.life.additionalFamily;
 env.db.close();env=open();
 const final=await ok(witness);
 assert.deepEqual(final.life.additionalFamily,before);
 assert.equal(final.me.daily.kinContacts[key].closeness,1);
 assert.deepEqual(final.life.family,s.life.family);
});
