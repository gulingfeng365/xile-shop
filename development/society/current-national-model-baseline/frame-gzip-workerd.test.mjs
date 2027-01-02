import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {join,resolve} from 'node:path';import {createHash} from 'node:crypto';
const {Miniflare}=await import(process.env.MINIFLARE_ENTRY??'miniflare'),f=process.env.OPENING_FIXTURE,model=process.env.MODEL_FIXTURE,src=import.meta.dirname,old=resolve(process.env.BASELINE_BUNDLE);
const m=JSON.parse(await readFile(f+'/manifest.json')),cat=JSON.parse(await readFile(model+'/inputs/catalogue.json')),entry=m.entries[0],row=cat.rows[0],sha=x=>createHash('sha256').update(x).digest('hex');
const bundle=await readFile(model+'/model-build/national-life.mjs','utf8');assert.equal(sha(bundle),'33373dd3a8cbb6965150fccdc14713cc9b27b801c892afae42d2900ea19616a1');
const original=bundle+'\nexport{Lg as openingRoster,x8 as planWorksites,n5 as routeFor,E2 as entryStatus,j0 as resting,i1 as child,c1 as senior};';
const wrapper=`
import * as roster from './original.mjs';import {verifyCurrentOpening} from './adapter.mjs';
import * as old from './old-owner.mjs';import * as newer from './gzip-owner.mjs';
const manifest=${JSON.stringify({...m,entries:[entry]})},entry=${JSON.stringify(entry)},row=${JSON.stringify(row)},a=manifest.anchor;
export default {async fetch(req,env){const args=await req.json(),mode=args.mode,owner=mode==='old'?old:newer;
 const engine=owner.createCurrentPhaseOwner({archive:env.OUT,manifestHash:manifest.manifestHash,epoch:a[1],epochId:a[0],openingWorldMs:a[3],districts:[{district:row.district,population:row.population,sha:entry.sha}],enabled:()=>true,readModelClock:async()=>({ok:true,source:'authoritative-anonymous-model-elapsed-v1',epochId:a[0],epochAt:a[1],elapsedWorldMs:a[3]-a[1]+10800000,clockRevision:3,motionMs:10000,rate:1.5,paused:false,authorizesPay:false,clockWrites:0,formalWrites:0}),loadVerifiedOpening:async(_row,{first,count})=>{const sourceBytes=new Uint8Array(await (await env.INPUT.get('district')).arrayBuffer()),compressed=new Uint8Array(await (await env.OPENING.get('opening')).arrayBuffer());return (await verifyCurrentOpening({manifest,entry,row,sourceBytes,compressed,roster,epoch:a[1],openingWorldMs:a[3]})).range(first,count)}},owner.currentPhaseAuthority);
 try{return Response.json(mode==='inspect'?await engine.inspect(args):await engine.advance(args))}catch(e){return Response.json({error:e.message},{status:422})}
}};
`;
const files=[['worker.mjs',wrapper],['original.mjs',original],['old-owner.mjs',await readFile(join(old,'current-phase-owner.mjs'),'utf8')],['gzip-owner.mjs',await readFile(join(src,'current-phase-owner.mjs'),'utf8')],['current-phase-frame-gzip.mjs',await readFile(join(src,'current-phase-frame-gzip.mjs'),'utf8')],['adapter.mjs',(await readFile(join(old,'current-phase-opening-adapter.mjs'),'utf8')).replace('./current-phase-owner.mjs','./old-owner.mjs')],['current-phase-plan-cache.mjs',(await readFile(join(old,'current-phase-plan-cache.mjs'),'utf8')).replace('./current-phase-owner.mjs','./old-owner.mjs')]];
const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modulesRoot:src,modules:files.map(([name,contents])=>({type:'ESModule',path:join(src,name),contents})),r2Buckets:['INPUT','OPENING','OUT']});
try{
 const input=await mf.getR2Bucket('INPUT'),opening=await mf.getR2Bucket('OPENING'),out=await mf.getR2Bucket('OUT');
 await input.put('district',await readFile(model+'/inputs/districts/'+row.district+'.json'));await opening.put('opening',await readFile(f+'/'+entry.sha+'.gz'));
 const run=async(mode,expectedSequence,through)=>{const r=await mf.dispatchFetch('https://fixture.invalid/',{method:'POST',body:JSON.stringify({mode,district:row.district,first:0,expectedSequence,through})});return [r.status,await r.json()]};
 const a=m.anchor[3],old=await run('old',0,a+3600000);assert.equal(old[0],200,JSON.stringify(old));
 const next=await run('gzip',1,a+7200000);assert.equal(next[0],200,JSON.stringify(next));assert.equal(next[1].sequence,2);
 const replay=await run('gzip',1,a+7200000);assert.equal(replay[1].replayed,true);assert.equal(next[1].digest,replay[1].digest);
 const state=await run('inspect',1,a+7200000);assert.equal(state[0],200);assert.deepEqual(state[1].counts,next[1].counts);
 const third=await run('gzip',2,a+10800000);assert.equal(third[1].sequence,3);
 const objects=(await out.list()).objects,frames=objects.filter(x=>x.key.endsWith('.phase')),oldFrame=frames.find(x=>x.key.includes(old[1].digest)),newFrame=frames.find(x=>x.key.includes(next[1].digest));assert.ok(newFrame.size<oldFrame.size/2);
 const h=JSON.parse(await (await out.get(objects.find(x=>x.key.endsWith('/head.json')).key)).text());assert.equal(h.codec,'gzip-v1');assert.equal(h.sequence,3);
 const latest=frames.find(x=>x.key.includes(third[1].digest)),b=new Uint8Array(await (await out.get(latest.key)).arrayBuffer());b[0]^=1;await out.put(latest.key,b);
 const corrupt=await run('inspect',3,a+10800000);assert.equal(corrupt[0],422);
 console.log(JSON.stringify({actualWorkerdR2:true,oldRawFrameBytes:oldFrame.size,newGzipFrameBytes:newFrame.size,rawToGzipResume:true,gzipToGzip:true,replay:true,corruptRejected:true,formalWrites:0}));
}finally{await mf.dispose()}

