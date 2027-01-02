import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';import {join} from 'node:path';
const {Miniflare}=await import(process.env.MINIFLARE_ENTRY??'miniflare');
const sealSrc=await readFile(join(import.meta.dirname,'current-phase-seal.mjs'),'utf8'),ownerSrc=await readFile(join(import.meta.dirname,'current-phase-owner.mjs'),'utf8');
// Synthetic fixture verifies seal semantics, not real actors. Exact count/coverage
// checks require 296 regions and 25M planned identities.
const script=`
import {createCurrentPhaseSealer} from './seal.mjs';
const districts=Array.from({length:296},(_,i)=>({district:'fixture-'+i,population:i===0?25000000-295*80000:80000})),openingWorldMs=1,manifestHash='a'.repeat(64);
export default {async fetch(req,env){
 const {op,target,expectedSequence,receipts,district,scenario}=await req.json();
 const inspect=async({district,first})=>{const d=districts.find(x=>x.district===district),count=Math.min(65536,d.population-first);return {count,sequence:1,through:scenario==='missing'&&first===0?target-1:target,digest:'b'.repeat(64),counts:[count,0,0,0,0,0,0,0,0,0,0,0]}};
 const s=createCurrentPhaseSealer({archive:env.ARCHIVE,manifestHash,openingWorldMs,districts,inspect,enabled:()=>true});
 try{if(op==='seed'){const out=[];for(const d of districts.slice(district,district+30))out.push(await s.district({district:d.district,target}));return Response.json(out)}
 if(op==='district')return Response.json(await s.district({district,target}));
 return Response.json(await s.national({target,expectedSequence,receipts}));}catch(e){return Response.json({error:e.message},{status:422})}
}};
`;
const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modulesRoot:import.meta.dirname,modules:[['worker.mjs',script],['seal.mjs',sealSrc],['current-phase-owner.mjs',ownerSrc]].map(([name,contents])=>({type:'ESModule',path:join(import.meta.dirname,name),contents})),r2Buckets:['ARCHIVE']});
try{
 const run=async args=>{const r=await mf.dispatchFetch('https://fixture.invalid/',{method:'POST',body:JSON.stringify(args)});return [r.status,await r.json()]};
 const missing=await run({op:'district',district:'fixture-0',target:100,scenario:'missing'});assert.equal(missing[0],422);
 const gather=async target=>{const receipts=[];for(let district=0;district<296;district+=30){const r=await run({op:'seed',district,target});assert.equal(r[0],200,JSON.stringify(r));receipts.push(...r[1])}return receipts};
 const receipts=await gather(100);assert.equal(receipts.length,296);
 const invalid=await run({op:'national',target:100,expectedSequence:0,receipts:receipts.slice(1)});assert.equal(invalid[0],422);
 const duplicate=await run({op:'national',target:100,expectedSequence:0,receipts:[receipts[0],...receipts.slice(0,295)]});assert.equal(duplicate[0],422);
 const first=await run({op:'national',target:100,expectedSequence:0,receipts});assert.equal(first[1].ok,true,JSON.stringify(first));assert.equal(first[1].counts[0],25000000);
 const replay=await run({op:'national',target:100,expectedSequence:0,receipts});assert.equal(replay[1].replayed,true);
 const second=await gather(200),r=await run({op:'national',target:200,expectedSequence:1,receipts:second});assert.equal(r[1].sequence,2);
 const old=await run({op:'national',target:100,expectedSequence:2,receipts});assert.equal(old[1].ok,false);
 console.log('Workerd real R2 synthetic sealer: all 296 region seals, two successive national CAS, missing/duplicate district and stale target rejected, idempotent replay.');
}finally{await mf.dispose()}

