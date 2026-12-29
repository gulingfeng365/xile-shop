import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {join} from 'node:path';
const {Miniflare}=await import(process.env.MINIFLARE_ENTRY??'miniflare'),src=import.meta.dirname;
const code=`
import {createCurrentPhaseCoordinator} from './current-phase-coordinator.mjs';
const districts=Array.from({length:296},(_,i)=>'fixture-'+i),root='a'.repeat(64);
export default {async fetch(req,env){
 const args=await req.json(),queue=[];
 const readModelClock=async()=>({ok:true,source:'authoritative-anonymous-model-elapsed-v1',epochAt:0,elapsedWorldMs:14400001,rate:1.5,paused:args.paused===true});
 const rt={async continueBatch({district,first,target}){return district==='fixture-0'&&first===0?{nextFirst:65536,results:[]}:{nextFirst:null,results:[{ok:true,through:target}]}},async sealDistrict({district,target}){return {district,target,digest:'b'.repeat(64),modelOnly:true,population:1}},async sealNational({target,expectedSequence,receipts}){if(receipts.length!==296)throw Error('incomplete');return {ok:true,sequence:expectedSequence+1,counts:[25000000]}}};
 const q={async send(body,options){if(args.dropStart&&body.op==='start')throw Error('simulated queue send failure');queue.push({body,options})},async sendBatch(items){queue.push(...items)}};
 const c=createCurrentPhaseCoordinator({archive:env.R2,manifestHash:root,openingWorldMs:1,throughLimit:28800001,districts,enabled:()=>!args.disabled,readModelClock,createRuntime:async()=>rt,queue:args.manual?null:q});
 try{const value=args.op==='start'?await c.start():args.op==='status'?await c.status():args.op==='pending'?await c.pending(args):await c.handle(args.message);return Response.json({value,queue})}catch(e){return Response.json({error:e.message,queue},{status:422})}
}};
`;
const files=['current-phase-coordinator.mjs','current-phase-owner.mjs'],mods=[['worker.mjs',code],...await Promise.all(files.map(async x=>[x,await readFile(join(src,x),'utf8')]))];
const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modulesRoot:src,modules:mods.map(([name,contents])=>({type:'ESModule',path:join(src,name),contents})),r2Buckets:['R2']});
try{
 const run=async args=>{const r=await mf.dispatchFetch('https://fixture.invalid/',{method:'POST',body:JSON.stringify(args)});return [r.status,await r.json()]};
 const disabled=await run({op:'start',disabled:true});assert.equal(disabled[1].value.stop,'disabled');assert.equal(disabled[1].queue.length,0);
 const paused=await run({op:'start',paused:true});assert.equal(paused[1].value.stop,'clock-inactive');assert.equal(paused[1].queue.length,0);
 const r=await run({op:'start'});assert.equal(r[1].value.target,14400001);assert.equal(r[1].queue[0].body.op,'dispatch');
 const runId=r[1].value.runId,pausedMsg=await run({op:'handle',message:r[1].queue[0].body,paused:true});assert.equal(pausedMsg[1].value.stop,'clock-inactive');assert.equal(pausedMsg[1].queue.length,0);
 const resume=await run({op:'start'});assert.equal(resume[1].value.runId,runId);let messages=resume[1].queue.map(x=>x.body),handled=0,final=null;
 while(messages.length){const msg=messages.shift();if(msg.op==='finalize'){final=msg;break}const x=await run({op:'handle',message:msg});assert.equal(x[0],200,JSON.stringify(x));if(!x[1].value.ok){messages.push(msg);continue}handled++;messages.push(...x[1].queue.map(x=>x.body));assert.ok(handled<400)}
 assert.ok(final);const complete=await run({op:'status'});assert.equal(complete[1].value.completed,296);
 // Deliberately lose next start after national control CAS; retry of same
 // finalize emits start from the durable previous run identity.
 const lost=await run({op:'handle',message:final,dropStart:true});assert.equal(lost[0],422);
 const sealed=await run({op:'status'});assert.equal(sealed[1].value.status,'sealed');assert.equal(sealed[1].value.sequence,1);
 const retry=await run({op:'handle',message:final});assert.equal(retry[1].value.stale,true);assert.equal(retry[1].queue[0].body.op,'start');
 const idle=await run({op:'handle',message:retry[1].queue[0].body});assert.equal(idle[1].value.stop,'within-window');assert.ok(idle[1].queue[0].options.delaySeconds>0);
 const staleDistrict=await run({op:'handle',message:{op:'district',runId,district:'fixture-0',first:0}});assert.equal(staleDistrict[1].value.stale,true);
 console.log(JSON.stringify({realR2Control:true,queueEventsSynthetic:true,allDistrictCompletionReceipts:296,handled,pausedNoNewEvents:true,queueSendAfterCASFailureRecovered:true,staleTaskIgnored:true,nextStartDelayed:true}));
}finally{await mf.dispose()}

