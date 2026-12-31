import {readFileSync} from 'node:fs';import {join} from 'node:path';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';
const {Miniflare}=await import(process.env.XILE_MINIFLARE_MODULE||'miniflare'),root=new URL('../../',import.meta.url).pathname;
const mf=new Miniflare({modules:true,modulesRoot:root,scriptPath:process.env.XILE_ANON_STREET_WORKER_BUNDLE||new URL('world63-current-anonymous-street-workerd-fixture.mjs',import.meta.url).pathname,modulesRules:[{type:'ESModule',include:['**/*.mjs','**/*.js'],fallthrough:true}],compatibilityDate:'2025-12-01',r2Buckets:['ARCHIVE','INPUT']});
const sha=b=>createHash('sha256').update(b).digest('hex');
try{
 const archive=await mf.getR2Bucket('ARCHIVE'),input=await mf.getR2Bucket('INPUT');
 async function seed(dir){const meta=JSON.parse(readFileSync(join(dir,'index.json'),'utf8'));for(const [name,v] of Object.entries(meta)){const b=readFileSync(join(dir,name+'.bin'));assert.equal(sha(b),v.sha);await (v.bucket.includes('input')?input:archive).put(v.key,b)}return meta}
 const call=async path=>(await mf.dispatchFetch('http://localhost/'+path,{headers:{'x-isolated-qa':'fixture'}})).json();
 const one=await seed(process.env.XILE_ANON_STREET_FIXTURE),unauth=await mf.dispatchFetch('http://localhost/history');assert.equal(unauth.status,403);await unauth.text();
 const h=await call('history'),l=await call('live');assert.equal(h.available,true,JSON.stringify(h));assert.equal(h.sequence,1);assert.equal(h.plans,1);assert.equal(h.destination,'杏花书屋');assert.equal(h.routePoints,60);assert.equal(h.frozen,true);assert.equal(l.moves,true);assert.equal(l.formalWrites,0);
 const two=await seed(process.env.XILE_ANON_STREET_SEQ2_FIXTURE),g=await call('history');assert.equal(g.available,true,JSON.stringify(g));assert.equal(g.sequence,2);assert.equal(g.lanes,1);assert.equal(g.population,25000000);assert.equal(g.formalWrites,0);assert.equal(g.plans,0);const ph=await call('parity'),pl=await call('parity-live');assert.equal(ph.available,true,JSON.stringify(ph));assert.equal(ph.sequence,2);assert.equal(ph.policy,'surveyed-parity-v2');assert.equal(ph.plans,1);assert.equal(ph.routePoints,34);assert.equal(ph.frozen,true);assert.equal(pl.moves,true);assert.equal(pl.formalWrites,0);
 for(const [n,v] of Object.entries(two)){const o=await (v.bucket.includes('input')?input:archive).get(v.key);assert.equal(sha(Buffer.from(await o.arrayBuffer())),v.sha)}
 console.log(JSON.stringify({rawSequence1:h,liveSequence1:l,actualGzipSequence2:g,actualGzipParitySequence2:ph,actualGzipParityLiveSequence2:pl,sourceObjectHashesUnchanged:true,formalWrites:0},null,2));
}finally{await mf.dispose()}
