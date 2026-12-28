import {sandbox,guest} from '../development/society/preview.mjs';
import {create,advance} from '../development/society/model.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import {readState,writeState} from '../development/society/storage.mjs';
import {shiftMs} from '../site/city2d-jobs.js';
import {world63LifeSnapshot,world63LifeUnchanged} from '../development/society/world63-life-policy.mjs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

export function localApp(file,sha){
  assert.equal(process.env.CITY_NATIONAL,'1');
  assert.equal(createHash('sha256').update(readFileSync(file)).digest('hex'),sha);
  return import(pathToFileURL(resolve(file))).then(m=>m.default);
}
export async function fixture(app,mode='day',deposit=600){
  const env=sandbox(),{db,XILE_DB}=env;
  assert.equal(db.prepare('PRAGMA database_list').get().file,'');
  const actor=await guest(db,deposit),start=1700000000000;
  const s=create(start);
  const clock={worldMs:start,rate:1.5,paused:false,revision:3,offsetMinutes:480,protocol:'world63-dual-phase-v1',motionMs:0};
  Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
    WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
  s.people[actor.id]={...newBlankPlayer(),cid:'isolated-visitor',generation:1};
  const now=start+21273000;
  if(mode==='post')advance(s,now);
  XILE_DB.batch([XILE_DB.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").bind(start),
    ...writeState(XILE_DB,s,7)]);
  const time=t=>{clock.worldMs=t;clock.motionMs=Math.floor((t-start)/clock.rate)};
  if(mode!=='base')time(now);
  const origin='https://growth-proof.invalid',url=origin+'/api/world/world63/society';
  const request=async command=>{
    const r=await app.fetch(new Request(url,{headers:{origin,'Content-Type':'application/json',
      'X-Xile-Map-Mode':'national-63',cookie:'__Host-xile_session='+actor.token},
      ...(command?{method:'POST',body:JSON.stringify(command)}:{})}),env);
    const data=await r.json();
    return {status:r.status,data};
  };
  return {s,actor,db,env,clock,time,request,read:()=>readState(XILE_DB)};
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const [file,hash]=process.argv.slice(2);
  const app=await localApp(file,hash);
  for(const mode of ['base','day','post']){
    const trial=await fixture(app,mode),initial=world63LifeSnapshot(trial.s);
    const model=structuredClone(trial.s);
    advance(model,trial.clock.worldMs);
    const result=await trial.request(),after=await trial.read();
    const found=await trial.request(mode==='day'?{type:'stride',run:false,request:crypto.randomUUID()}:
      {type:'found',city:2,sector:6,name:'本机验收铺',request:crypto.randomUUID()});
    const end=await trial.read();
    console.log({mode,shiftMs,firstTick:trial.s.tick,finalTick:model.tick,model:world63LifeUnchanged(initial,model),
      people:trial.s.npcs.length,expected:model.npcs.length,actual:after.state.npcs.length,
      original:trial.s.firms.length,business:after.state.firms.length,status:result.status,
      issue:result.data.error,write:found?.status,reason:found?.data?.error,finalNpcs:end.state.npcs.length,
      deposits:found?.data?.account?.deposit,versions:[7,after.version,end.version]});
    trial.db.close();
  }
}
