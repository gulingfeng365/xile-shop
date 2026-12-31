import * as old from '../current-activity-scene-e0ea61a0/pop-formal-current-activity-scene-readout-runtime.mjs';
import * as next from './readout-runtime.mjs';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const scope={epochId:'national-initial-world.formal.v2',epochAt:1802479753842,worldMs:1805065807469,worldVersion:6644,district:'YD-BC-01-D01'};
const base=q=>({ok:true,available:true,source:'formal-npc-visual-viewport-v1',formalPresence:false,writes:0,viewerScope:'synthetic-scope',viewerCid:'synthetic-cid',viewerGeneration:1,viewport:{district:q.district},scope:q,modelPlans:[]});
export default {async fetch(req,env){
 if(req.headers.get('x-fixture-auth')!=='isolated-local')return new Response('unauthorized',{status:403});
 const mode=new URL(req.url).pathname.slice(1),start=Date.now(),times=[];
 const archive={async get(key){const t=Date.now();await delay(325);const r=await env.ARCHIVE.get(key);times.push(Date.now()-t);return r}};
 const lib=mode==='legacy'?old:next,reader=lib.createCurrentAnonymousSceneSummary({archive,enabled:()=>true,layout:'wide-v1'}),a=lib.currentActivitySceneReadAuthority;
 let result;
 if(mode==='legacy'){result=await lib.attachCurrentActivitySceneReadout({},'fixture',base(scope),{modelReader:reader,readPositions:async()=>{await delay(1000);return null},timeoutMs:700},a)}
 else if(mode==='normal'){
  const prepared=lib.prepareCurrentActivitySceneModel(reader,scope,a);
  await delay(700);
  result=await lib.attachCurrentActivitySceneReadout({},'fixture',base(scope),{modelReader:prepared,readPositions:async()=>{await delay(1000);return null},timeoutMs:400,modelTimeoutMs:1800},a);
 }else if(mode==='cross-district'){
  const prepared=lib.prepareCurrentActivitySceneModel(reader,scope,a);
  const other={...scope,district:'YD-BC-01-D02'};
  await delay(1400);
  result=lib.attachPreparedAnonymousSceneReadout(base(other),prepared,true,a);
 }else if(mode==='early-final'){
  const prepared=lib.prepareCurrentActivitySceneModel(reader,scope,a);
  result=lib.attachPreparedAnonymousSceneReadout(base(scope),prepared,false,a);
 }else if(mode==='same-epoch-advance'){
  const prepared=lib.prepareCurrentActivitySceneModel(reader,scope,a);
  await delay(1500);
  result=lib.attachPreparedAnonymousSceneReadout(base({...scope,worldVersion:6645,worldMs:scope.worldMs+10000}),prepared,true,a);
 }else if(mode==='wrong-authority'){
  const prepared=lib.prepareCurrentActivitySceneModel(reader,scope,Symbol('wrong'));
  result={prepared:!!prepared};
 }else return new Response('not found',{status:404});
 return Response.json({result,times,elapsed:Date.now()-start});
}};