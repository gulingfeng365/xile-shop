import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from '../../society/preview.mjs';
import worker from '../../society/worker.mjs';
import {readState} from '../../society/storage.mjs';
import {farmTrialConfig as plot} from '../../society/farm-trial.mjs';
import {farmCropStage,drawFarmCrop,farmVisualRoom} from '../../../site/city2d-farm-visual.js';

test('renderer has three distinct painted stages and no crop when there is no authoritative plot',()=>{
 const labels=[],colors=[];
 const ctx=new Proxy({},{
  get:(t,k)=>k in t?t[k]:(...args)=>{if(k==='fillText')labels.push(args[0])},
  set:(t,k,v)=>{if(k==='fillStyle')colors.push(v);t[k]=v;return true}
 });
 const model={startedAt:3600000,readyAt:4320000};
 assert.equal(farmCropStage(null),null);
 assert.equal(farmCropStage({plot:model,worldMs:3599999}),null);
 for(const [worldMs,expected,pigment] of [[3600000,'sprout','#a7c761'],[3900000,'green','#92b44a'],[4320000,'ripe','#f0cb57']]){
  const stage=farmCropStage({plot:model,worldMs});
  assert.equal(stage,expected);
  drawFarmCrop(ctx,stage);
  assert(colors.includes(pigment));
 }
 assert.deepEqual(labels,['刚出苗','生长中','小麦已熟']);
 assert.equal(farmCropStage({plot:null,worldMs:4320000}),null);
});

test('farm presence reads only current actor and authoritative plot/clock, holds paused visuals, and clears harvest',async t=>{
 const env=sandbox();t.after(()=>env.db.close());
 let worldMs=3600000,paused=false;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs,rate:paused?0:50,paused});
 const grower=await guest(env.db),neighbor=await guest(env.db),base='http://127.0.0.1';
 const call=(who,body,path='')=>worker.fetch(new Request(base+'/api/world/society'+path,{
  ...(body?{method:'POST',body:JSON.stringify(body)}:{}),
  headers:{origin:base,'content-type':'application/json',cookie:'trial_id='+who.token}
 }),env);
 const ok=async(...args)=>{const r=await call(...args);assert.equal(r.status,200,await r.clone().text());return r.json()};
 const position=(who,room=plot.room)=>ok(who,{x:plot.x,y:plot.y,room},'/presence');
 assert.equal(farmVisualRoom,plot.room);
 assert.equal(Object.hasOwn(await position(grower),'farmCrop'),false);
 env.SOCIETY_FARM='isolated';
 assert.deepEqual((await position(grower)).farmCrop,{plot:null,worldMs,paused:false});
 const initial=await ok(grower),price=initial.firms[10].price;
 await ok(grower,{type:'shop',firm:10,price,request:'visual-buy-seed'});
 const sow=await ok(grower,{type:'farmTrial',op:'sow',request:'visual-sow'});
 const priv=sow.farmTrial.plot;
 const growing=(await position(grower)).farmCrop;
 assert.deepEqual(growing,{plot:priv,worldMs,paused:false});
 assert.equal(farmCropStage(growing),'sprout');
 assert.equal((await position(neighbor)).farmCrop.plot,null);
 assert.equal(Object.hasOwn(await position(grower,'street'),'farmCrop'),false);
 worldMs+=plot.cropMs/2;
 const green=(await position(grower)).farmCrop;
 assert.equal(farmCropStage(green),'green');
 const durable=(await readState(env.XILE_DB)).version;
 paused=true;
 for(let i=0;i<3;i++){
  const response=await position(grower);
  assert.equal(response.paused,true);
  assert.deepEqual(response.farmCrop,{...green,paused:true});
 }
 assert.equal((await readState(env.XILE_DB)).version,durable);
 paused=false;worldMs=priv.readyAt;
 assert.equal(farmCropStage((await position(grower)).farmCrop),'ripe');
 await ok(grower,{type:'farmTrial',op:'harvest',request:'visual-harvest'});
 assert.deepEqual((await position(grower)).farmCrop,{plot:null,worldMs,paused:false});
});
