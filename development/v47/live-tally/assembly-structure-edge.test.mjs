import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {injectAssembly,createAssemblyStructureWorker} from './assembly-structure-edge.mjs';
const live=readFileSync(0,'utf8');
assert.match(live,/id="parliament"/);
assert.match(live,/id="proposal-board"/);
const augmented=injectAssembly(live);
assert.notEqual(augmented,live);
assert.ok(augmented.includes('id="xile-chamber-structure-v1"'));
assert.equal(injectAssembly(augmented),augmented);
assert.equal(injectAssembly('<h1>Unrelated</h1>'),'<h1>Unrelated</h1>');
for(const x of ['民主联盟党','社会民主党','保守党','/territories','/territories/stations','data-election-tier="federal"','data-election-tier="city"','data-election-tier="state"','data-election-tier="district"'])assert.ok(augmented.includes(x),x);
assert.equal(augmented.replace(/<link rel="stylesheet" href="\/assembly-election-directory.css\?v=1">/,'')
 .replace(/<script defer src="\/assembly-election-directory.js\?v=1"><\/script>/,'')
 .replace(/<section class="as-panel xcd" id="xile-chamber-structure-v1"[\s\S]*?<\/section>(?=<(?:header|section)\b[^>]*\bid="proposal-board")/,''),
 live);
let seen=[];
const worker=createAssemblyStructureWorker({fetchOrigin:async(u,opts)=>{
 seen.push([String(u),opts]);return u.pathname==='/assembly'?new Response(opts.method==='HEAD'?null:live,{headers:{'content-type':'text/html; charset=utf-8','etag':'abc','content-security-policy':"frame-ancestors 'none'"}})
 :new Response('const oldAssembly=1;',{headers:{'content-type':'application/javascript','etag':'assetTag'}});
}});
const root='https://xn--fjqs1p.shop';
const r=await worker.fetch(new Request(root+'/assembly?tier=state',{headers:{Cookie:'private=data',Authorization:'private-auth'}}));
assert.equal(r.status,200);assert.equal(r.headers.get('etag'),null);assert.equal(r.headers.get('content-security-policy'),"frame-ancestors 'none'");
assert.equal(seen[0][0],'https://xile-shop.pages.dev/assembly?tier=state');
assert.equal(seen[0][1].headers.get('cookie'),null);
assert.equal(seen[0][1].headers.get('authorization'),null);
assert.equal(await r.text(),augmented);
const a=await worker.fetch(new Request(root+'/assembly.js?v=existing'));
assert.equal(await a.text(),'const oldAssembly=1;');assert.equal(a.headers.get('etag'),'assetTag');
assert.equal(seen[1][0],'https://xile-shop.pages.dev/assembly.js?v=existing');
const style=await worker.fetch(new Request(root+'/assembly-election-directory.css?v=1'));
assert.equal(style.headers.get('content-type'),'text/css; charset=utf-8');
const css=await style.text();assert.ok(css.includes('[aria-pressed="true"]'));
const ui=await worker.fetch(new Request(root+'/assembly-election-directory.js?v=1'));
const source=await ui.text();
assert.equal(ui.headers.get('content-type'),'application/javascript; charset=utf-8');
let selected='federal';
const buttons=['federal','state','city','district'].map(tag=>({dataset:{tier:tag},
 getAttribute:()=>selected===tag?'true':'false',click:()=>{selected=tag;}}));
const document={getElementById:(id)=>id==='parliament'?{querySelectorAll:()=>buttons}:null};
new Function('document','location','addEventListener',source)(document,{href:root+'/assembly?tier=state'},()=>{});
assert.equal(selected,'state');
const no=await worker.fetch(new Request(root+'/assembly',{method:'POST'}));
assert.equal(no.status,405);
assert.equal(seen.length,2);
assert.equal((await worker.fetch(new Request(root+'/elections'))).status,404);
assert.equal((await worker.fetch(new Request(root+'/assembly/',{method:'HEAD'}))).status,200);
assert.equal(seen[2][0],'https://xile-shop.pages.dev/assembly');
console.log('Assembly read-only overlay: verified live source injection, exact original body reconstruction, 4 tiers, protected legacy routing, no credential forwarding');
