import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {join} from 'node:path';
const {Miniflare}=await import(process.env.MINIFLARE_ENTRY??'miniflare'),src=import.meta.dirname;
const code=`
import {createCurrentPhaseCoordinator} from './current-phase-coordinator.mjs';
const districts=Array.from({length:296},(_,i)=>'fixture-'+i),manifestHash='a'.repeat(64),target=3600001;
const readModelClock=async()=>({ok:true,source:'authoritative-anonymous-model-elapsed-v1',epochAt:0,elapsedWorldMs:14400001,rate:1.5,paused:false});
const rt={async continueBatch({district,first,target}){return district==='fixture-0'&&first===0?{nextFirst:65536,results:[]}:{nextFirst:null,results:[{ok:true,through:target}]}},async sealDistrict({district,target}){return {district,target,digest:'b'.repeat(64),modelOnly:true,population:1}},async sealNational({target,expectedSequence,receipts}){if(receipts.length!==296)throw Error('incomplete');return {ok:true,sequence:expectedSequence+1,counts:[25000000]}}};
export default {fetch(){return new Response('not found',{status:404})},async queue(batch,env){
 const c=createCurrentPhaseCoordinator({archive:env.ARCHIVE,manifestHash,openingWorldMs:1,throughLimit:target,districts,enabled:()=>true,readModelClock,createRuntime:async()=>rt,queue:env.Q});
 for(const msg of batch.messages){try{const result=await c.handle(msg.body);await env.TIMING.put(crypto.randomUUID(),JSON.stringify({op:msg.body.op,ok:result.ok,stop:result.stop??null}));if(result.ok)msg.ack();else msg.retry({delaySeconds:1})}catch{msg.retry({delaySeconds:1})}}
}};
`;
const mods=[['worker.mjs',code],...await Promise.all(['current-phase-owner.mjs','current-phase-coordinator.mjs'].map(async x=>[x,await readFile(join(src,x),'utf8')]))];
const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modulesRoot:src,modules:mods.map(([name,contents])=>({type:'ESModule',path:join(src,name),contents})),r2Buckets:['ARCHIVE','TIMING'],queueProducers:{Q:'isolated-cap-queue'},queueConsumers:{'isolated-cap-queue':{maxBatchSize:1,maxBatchTimeout:0,maxRetries:3,retryDelay:1}}});
try{
 const q=await mf.getQueueProducer('Q'),archive=await mf.getR2Bucket('ARCHIVE'),timing=await mf.getR2Bucket('TIMING'),key='current-phase-v3/'+'a'.repeat(64)+'/wide-v1/control/run.json';
 const preseed=process.env.PRESEEDED==='1';
 if(preseed){const target=3600001,districts=Array.from({length:295},(_,i)=>'fixture-'+i);await archive.put(key,JSON.stringify({kind:'anonymous-current-run-v1',manifestHash:'a'.repeat(64),status:'active',sequence:0,lastThrough:1,target,runId:'c'.repeat(64),done:Object.fromEntries(districts.map(d=>[d,{district:d,target,digest:'b'.repeat(64),modelOnly:true,population:1}]))}))}
 const start=Date.now(),sleep=ms=>new Promise(r=>setTimeout(r,ms));await q.send({op:'start'});
 let control=null;while(Date.now()-start<180000){const h=await archive.get(key);if(h){control=JSON.parse(await h.text());if(control.status==='sealed'&&control.sequence===1)break}await sleep(500)}
 assert.ok(control&&control.status==='sealed'&&control.sequence===1);assert.equal(control.lastThrough,3600001);
 await sleep(2500);const a=(await timing.list({limit:1000})).objects;await sleep(2000);const b=(await timing.list({limit:1000})).objects;assert.equal(a.length,b.length);
 const events=await Promise.all(b.map(async x=>JSON.parse(await (await timing.get(x.key)).text())));assert.equal(events.filter(x=>x.op==='start').length,1);assert.equal(events.filter(x=>x.op==='finalize'&&x.ok).length,1);
 console.log(JSON.stringify({synthetic296:true,preseeded295:preseed,actualWorkerdQueue:true,actualR2:true,oneInitialStart:true,nationalSequence:control.sequence,target:control.lastThrough,events:b.length,wallMs:Date.now()-start,terminalNoRepeat:true}));
}finally{await mf.dispose()}

