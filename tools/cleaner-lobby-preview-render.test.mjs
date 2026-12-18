import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {cleanerLobbyStain,paintCleanerTrialLobby} from '../site/city2d-cleaner-trial-art.js';
import {openCleanerLobbyPreview} from './cleaner-lobby-preview-controller.mjs';
const env={SOCIETY_CLEANER_LOBBY:'isolated',TRIAL_DB:':memory:',TRIAL_MANAGED:'1',CITY_NATIONAL:'1'};
const room=cleanerLobbyStain.room;
const artCode=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const imageStart=artCode.indexOf("   ctx.drawImage(inStore()?back.store():roomArt,0,0,840,560);"),imageEnd=artCode.indexOf("   if(cropStage&&!crop?.site)",imageStart);
assert.ok(imageStart>=0&&imageEnd>imageStart);
const frameLayer=new Function('bindings','const {ctx,inStore,roomArt,libraryReaderPage,sunnyShowcaseLit,cleanerLobbyPreview,'+
 'world63OwnerPlay,world63ReadOnly,roomKey,paintCleanerTrialLobby,society}=bindings;'+artCode.slice(imageStart,imageEnd));
function frame(state,{formal=false,readOnly=false,fixturePage=true,here=room}={}){
 const operations=[];
 const ctx={drawImage:()=>operations.push('existing-lobby'),save(){},beginPath(){},restore(){},fill(){},
  ellipse:(...args)=>operations.push(args.slice(0,4))};
 frameLayer({ctx,inStore:()=>false,roomArt:{},libraryReaderPage:null,sunnyShowcaseLit:false,cleanerLobbyPreview:fixturePage,
  world63OwnerPlay:formal,world63ReadOnly:readOnly,roomKey:()=>here,paintCleanerTrialLobby,
  society:{tradeSnapshot:()=>({cleanerLobbyTrial:state})}});
 return operations
}
test('the real indoor frame places the dirty decal over the lobby only when isolated, and clears it after controlled completion',()=>{
 const f=openCleanerLobbyPreview(env,true);
 const initial=f.state(),dirty=['existing-lobby',[420,490,16,8]],clean=['existing-lobby'];
 assert.deepEqual(frame(initial),dirty);
 for(const filter of [{formal:true},{readOnly:true},{fixturePage:false},{here:'district-0-9:2'}]){
  assert.deepEqual(frame(initial,filter),clean);
 }
 assert.deepEqual(frame({...initial,capability:'forged'}),clean);
 assert.deepEqual(frame(),clean);
 assert.equal(f.drive({type:'public-request',op:'claim'}),null);
 const command=(op,position)=>f.drive({type:'cleaner-lobby-preview',op,position});
 const sample=worldMs=>command('sample',{worldMs,room,x:420,y:490,vehicle:0,paused:false});
 sample(100);assert.equal(command('claim').phase,'claimed');
 assert.deepEqual(frame(f.state()),dirty);
 for(const now of [5100,10100,15100,20100])sample(now);
 const settled=command('complete');
 assert.equal(settled.phase,'completed');
 assert.deepEqual(frame(f.state()),clean);
 assert.deepEqual(Object.keys(f.state()).sort(),['capability','objectId','phase']);
});
test('only a nationwide IPC-controlled memory preview can attach the rendering capability',()=>{
 assert.equal(openCleanerLobbyPreview({},false),null);
 for(const bad of [{TRIAL_DB:'/some/persistent/database.sqlite'},{TRIAL_MANAGED:'0'},{CITY_NATIONAL:'0'}])
  assert.throws(()=>openCleanerLobbyPreview({...env,...bad},true),/memory-only/);
 assert.throws(()=>openCleanerLobbyPreview(env,false),/memory-only/);
});
