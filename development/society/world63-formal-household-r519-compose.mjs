// Rebase on the verified live main only. Does not deploy. Separate read-only
// runtime; preserves existing modules and bindings. Outputs exact guarded splices.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {spawnSync} from 'node:child_process';
import {join} from 'node:path';
const [main,expected,output,label='R519']=process.argv.slice(2);
if(!output||!/^R[0-9]+$/.test(label))throw Error('usage MAIN SHA OUTDIR [RNNN]');
const sha=s=>createHash('sha256').update(s).digest('hex'),before=readFileSync(main,'utf8');
if(sha(before)!==expected||before.includes('formal-household-economy.mjs'))throw Error('wrong base');
const assets=new Map([...before.matchAll(/"(\/[\w.-]+)":"([A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],m[2]]));
const texts=new Map([...assets.entries()].filter(([k])=>/\.(?:js|html|mjs)$/.test(k)).map(([k,b])=>[k,gunzipSync(Buffer.from(b,'base64')).toString('utf8')]));
const orig=new Map(texts);
const delta=[],once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('anchor changed '+a.slice(0,70));return s.replace(a,()=>b)};
const splice=(a,b)=>{if(before.split(a).length!==2)throw Error('source anchor changed');delta.push({offset:before.indexOf(a),length:a.length,oldSha256:sha(a),next:b})};
const entry='if(i.pathname==="/api/world/world63/pop-pilot")return _xileProtectedPopPilot(r,o);';
const route='if(["/api/world/world63/household-economy","/api/world/world63/household-economy/page","/api/world/world63/household-economy/panel.js"].includes(i.pathname)){try{const M=await import("./formal-household-economy.mjs");return await M.fetchFormalHouseholdEconomy(r,o,A2)}catch{return j0("家庭经济暂不可用。",503)}}';
splice(entry,entry+route);
const society='/city2d-society.js',anchor="    for(const q of life.family)el(family,'p',q.kin+' '+q.name+' · '+profileLine(q.avatar));";
const add="\n    if(world63OwnerPlay&&!data.preview){const ownEconomy=el(box,'a','本人家庭经济（正式）');ownEconomy.href='/api/world/world63/household-economy/page';ownEconomy.target='_blank';ownEconomy.rel='noopener';ownEconomy.style.display='block';el(box,'small','只查本人住房和实际收支；资料家人不代表已核实同住成员。')}";
texts.set(society,once(texts.get(society),anchor,anchor+add));
const touched=new Set([society]),pat=k=>new RegExp('(?<![\\w-])'+k.slice(1).replace(/[.]/g,'\\.')+'(?:\\?v=[\\w.-]+)?(?=["\\\'])','g');
for(;;){let grew=false;for(const [k,s] of texts)if(!touched.has(k)&&[...touched].some(dep=>pat(dep).test(s))){touched.add(k);grew=true}if(!grew)break}
const norm=s=>s.replace(/(city2d(?:-[a-z0-9]+)*\.(?:js|css|mjs))\?v=[\w.-]+/g,'$1');
const suffix='-formal-household-'+sha(texts.get(society)).slice(0,12),changes=[];
for(const k of touched){let after=texts.get(k);for(const dep of touched)after=after.replace(pat(dep),x=>x.includes('?v=')?x+suffix:x+'?v='+suffix.slice(1));
 const old=orig.get(k);if(after===old)continue;if(k!==society&&norm(after)!==norm(old))throw Error('noncache drift '+k);
 const packed=JSON.stringify(k)+':'+JSON.stringify(assets.get(k));const next=JSON.stringify(k)+':'+JSON.stringify(gzipSync(after,{level:9}).toString('base64'));
 splice(packed,next);changes.push({name:k,old:sha(old),new:sha(after)});
}
delta.sort((a,b)=>b.offset-a.offset);let out=before,end=before.length;
for(const e of delta){if(e.offset+e.length>end||sha(out.slice(e.offset,e.offset+e.length))!==e.oldSha256)throw Error('bad splice');out=out.slice(0,e.offset)+e.next+out.slice(e.offset+e.length);end=e.offset}
let inverse=out;
for(const e of delta.slice().reverse()){
 if(inverse.slice(e.offset,e.offset+e.next.length)!==e.next)throw Error('inverse anchor changed');
 inverse=inverse.slice(0,e.offset)+before.slice(e.offset,e.offset+e.length)+inverse.slice(e.offset+e.next.length);
}
if(inverse!==before)throw Error('candidate inverse mismatch');
const afterAssets=new Map([...out.matchAll(/"(\/[\w.-]+)":"([A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],m[2]]));
const changedAssets=new Set(changes.map(x=>x.name));
if(afterAssets.size!==assets.size||[...assets].some(([k,v])=>!afterAssets.has(k)||(afterAssets.get(k)!==v)!==changedAssets.has(k)))throw Error('unexpected static packed mutation');
if(spawnSync(process.execPath,['--input-type=module','--check'],{input:out}).status!==0)throw Error('invalid main');
const runtime=readFileSync(new URL('./world63-formal-household-economy.mjs',import.meta.url),'utf8');
const runtimeSha=sha(runtime);
if(runtimeSha!=='c8d9e57c0488ec5138598fe3a19ddc66bce724e699911614d0295385b4073a36')throw Error('verified runtime changed');
const manifest={source:expected,target:sha(out),label,runtime:{name:'formal-household-economy.mjs',sha256:runtimeSha},staticChanged:changes,staticUnchanged:assets.size-changes.length,serverEdits:1,bindingsAdded:0,dbChanges:0,inverseExact:true};
mkdirSync(output,{recursive:true});writeFileSync(join(output,'worker.mjs'),out);writeFileSync(join(output,'formal-household-economy.mjs'),runtime);
writeFileSync(join(output,label+'-formal-household-delta.json'),JSON.stringify({source:expected,target:manifest.target,offsetEncoding:'UTF-16',delta}));
writeFileSync(join(output,label+'-formal-household-manifest.json'),JSON.stringify(manifest,null,2));console.log(JSON.stringify(manifest));
