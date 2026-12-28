// Isolated actual queue mechanism only; no model settlement/production claim.
import test from 'node:test';import assert from 'node:assert/strict';import {join} from 'node:path';import {pathToFileURL} from 'node:url';
const pkg=process.env.MINIFLARE_PACKAGE,es=process.env.ESBUILD_MODULE;
test('actual Workerd queue broker delivers fixed continuation and stops on current, using lightweight step fixture',{skip:!pkg||!es,timeout:60000},async t=>{
 const {Miniflare}=await import(pathToFileURL(pkg)),{build}=await import(pathToFileURL(es)),cwd=new URL('.',import.meta.url).pathname;
 const entry="import {consumeNationalLifeContinuation} from './world63-national-life-official-continuation.mjs';let n=0;export default {fetch(){return Response.json({n})},async queue(batch,e){await consumeNationalLifeContinuation(batch,e,async()=>{n++;return {ok:true,code:n<=2?'district-settled':n===3?'national-day-closed':'current'}})}};";
 const out=await build({stdin:{contents:entry,resolveDir:cwd},bundle:true,format:'esm',platform:'browser',write:false});
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[{name:'q',compatibilityDate:'2025-04-01',modulesRoot:cwd,modules:[{type:'ESModule',path:join(cwd,'queue-fixture.mjs'),contents:out.outputFiles[0].text}],
 bindings:{WORLD63_NATIONAL_LIFE_QUEUE:'owner-approved-model-continuation-v1',WORLD63_NATIONAL_LIFE_PROGRESS:'owner-approved-model-day-v1',WORLD63_NATIONAL_LIFE_SCHEDULED:'owner-approved-model-batches-v1'},
 queueProducers:{NATIONAL_LIFE_CONTINUATION_QUEUE:'smallq'},queueConsumers:{smallq:{maxBatchSize:1,maxBatchTimeout:0,maxRetries:3}}}]});t.after(()=>mf.dispose());
 const producer=await mf.getQueueProducer('NATIONAL_LIFE_CONTINUATION_QUEUE','q');await producer.send({kind:'national-life-continue-v1'});
 const end=Date.now()+15000,read=async()=>{const r=await mf.dispatchFetch('https://q.invalid/');return(await r.json()).n};
 let n=0;while(Date.now()<end){n=await read();if(n===4)break;await new Promise(r=>setTimeout(r,200))}
 assert.equal(n,4);await new Promise(r=>setTimeout(r,1500));assert.equal(await read(),4);
});

