import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {sandbox,guest} from '../../society/preview.mjs';
import worker from '../../society/worker.mjs';
import {readState} from '../../society/storage.mjs';
import {national} from '../../../site/city2d-grid.js';
import {outdoorFarmTrial as field,inOutdoorFarmTrial,indoorFarmTrialId} from '../../../site/city2d-farm-sites.js';

test('the mapped edge is inclusive, while adjacent verge and vehicles are not a planting site',()=>{
 assert.equal(inOutdoorFarmTrial({room:'street',x:field.minX,y:field.maxY}),national);
 assert.equal(inOutdoorFarmTrial({room:'street',x:field.minX-1,y:field.maxY}),false);
 assert.equal(inOutdoorFarmTrial({room:'street',x:field.x,y:field.y,vehicle:1}),false);
 assert.equal(inOutdoorFarmTrial({room:'district-0-10:1',x:field.x,y:field.y}),false);
});

(national?test:test.skip)('national outdoor planting shares one durable batch with the legacy demo',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'freedom-farm-outdoor-')),path=join(dir,'trial.sqlite');
 let env,now=3600000,paused=false;
 function open(enabled=true){
  const e=sandbox(path);if(enabled)e.SOCIETY_FARM='isolated';
  e.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:paused?0:50,paused});
  return e;
 }
 env=open();
 t.after(()=>{if(env.db.isOpen)env.db.close();rmSync(dir,{recursive:true,force:true})});
 const a=await guest(env.db),other=await guest(env.db),origin='http://127.0.0.1';
 const http=(who,cmd,path='')=>worker.fetch(new Request(origin+'/api/world/society'+path,{
  ...(cmd?{method:'POST',body:JSON.stringify(cmd)}:{}),
  headers:{origin,'content-type':'application/json',cookie:'trial_id='+who.token}
 }),env);
 const ok=async(...args)=>{const r=await http(...args);assert.equal(r.status,200,await r.clone().text());return r.json()};
 const place=(who,spot=field)=>ok(who,{room:spot.room,x:spot.x,y:spot.y,...(spot.vehicle?{vehicle:true}:{})},'/presence');
 const denied=async(who,cmd)=>assert.equal((await http(who,cmd)).status,409);
 const indoor={room:'district-0-10:1',x:420,y:250};
 const sow={type:'farmTrial',site:field.id,op:'sow',request:'outdoor-sow-wheat'};
 const take={type:'farmTrial',site:field.id,op:'harvest',request:'outdoor-take-wheat'};
 const base=await ok(a),price=base.firms[10].price;
 const bought=await ok(a,{type:'shop',firm:10,price,request:'outdoor-buy-seed'});
 assert.equal(bought.me.bag[10],1);
 await place(a,indoor);await denied(a,sow);
 await place(a,{room:'street',x:field.minX-1,y:field.y});await denied(a,sow);
 await place(a,{room:'street',x:field.x,y:field.y,vehicle:true});await denied(a,sow);
 await place(a);await denied(a,{...sow,site:'other-field',request:'outdoor-wrong-site'});
 paused=true;await denied(a,sow);paused=false;
 await place(a);
 const planted=await ok(a,sow),plot=planted.farmTrial.plot;
 assert.equal(planted.farmTrial.plotSite,field.id);
 assert.equal(planted.me.bag[10],0);
 assert.equal(planted.account.deposit,bought.account.deposit);
 assert.equal((await ok(a,sow)).replay,true);
 assert.deepEqual((await place(a)).farmCrop,{worldMs:now,paused:false,plot,site:field.id});
 assert.equal((await place(other)).farmCrop.plot,null);
 await place(a,indoor);
 assert.equal((await place(a,indoor)).farmCrop.plot,null);
 const second=await ok(a,{type:'shop',firm:10,price:(await ok(a)).firms[10].price,request:'outdoor-buy-second-seed'});
 assert.equal(second.me.bag[10],1);
 await denied(a,{type:'farmTrial',op:'sow',request:'indoor-no-second-batch'});
 assert.equal((await ok(a)).me.bag[10],1);

 env.db.close();env=open();
 assert.equal((await ok(a)).farmTrial.plotSite,field.id);
 assert.deepEqual((await readState(env.XILE_DB)).state.people[a.id].farmTrial,{...plot,site:field.id});
 now=plot.readyAt-1;
 await place(a);await denied(a,take);
 now=plot.readyAt;
 await place(other);await denied(other,{...take,request:'outdoor-other-take'});
 await place(a,indoor);await denied(a,{type:'farmTrial',op:'harvest',request:'wrong-indoor-harvest'});
 await place(a,{room:'street',x:field.maxX+1,y:field.y});await denied(a,take);
 await place(a);paused=true;await denied(a,take);
 assert.equal((await ok(a)).farmTrial.plotSite,field.id);
 paused=false;await place(a);
 const crop=await ok(a,take);
 assert.equal(crop.me.bag[10],3);
 assert.equal(crop.account.deposit,second.account.deposit);
 assert.equal(crop.farmTrial.plotSite,null);
 assert.equal((await ok(a,take)).replay,true);
 await denied(a,{...take,request:'outdoor-second-harvest'});
 assert.equal((await ok(a)).me.bag[10],3);
 assert.equal((await place(a)).farmCrop.plot,null);

 // Original caller omitting site still plants/harvests at the indoor point.
 await place(a,indoor);
 const legacy=await ok(a,{type:'farmTrial',op:'sow',request:'outdoor-legacy-sow'});
 assert.equal(legacy.farmTrial.plotSite,indoorFarmTrialId);
 assert.equal(legacy.me.bag[10],2);
 now=legacy.farmTrial.plot.readyAt;
 await place(a);await denied(a,{...take,request:'outdoor-cannot-take-indoor'});
 await place(a,indoor);
 const legacyCrop=await ok(a,{type:'farmTrial',op:'harvest',request:'outdoor-legacy-harvest'});
 assert.equal(legacyCrop.me.bag[10],4);
 assert.equal(legacyCrop.account.deposit,second.account.deposit);
});
