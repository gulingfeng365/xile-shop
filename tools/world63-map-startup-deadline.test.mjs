import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';

const root=process.env.XILE_STARTUP_SIGNED_MAP;
const site=process.env.XILE_STARTUP_SITE??resolve('site');
const mod=root?await import(pathToFileURL(resolve(site,'city2d-rebuild-session.js'))):null;
const after=mod?.openRebuildSession,rebuildStartupReadLimitMs=mod?.rebuildStartupReadLimitMs??45000;
const before=root&&process.env.XILE_STARTUP_BEFORE?(await import(pathToFileURL(resolve(process.env.XILE_STARTUP_BEFORE)))).openRebuildSession:null;
const signedTest=(name,fn)=>test(name,{skip:!root?'provide exact XILE_STARTUP_SIGNED_MAP public geometry fixture':false},fn);
const sha=b=>createHash('sha256').update(b).digest('hex');
const pin=root?JSON.parse(readFileSync(resolve(root,'pin.json'))):null;
const manifest=root?JSON.parse(readFileSync(resolve(root,'manifest.json'))):null;
if(root){assert.equal(sha(readFileSync(resolve(root,'manifest.json'))),pin.manifestDigest);
assert.equal(pin.manifestDigest,'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27');
assert.equal(sha(readFileSync(resolve(root,'directory.json'))),manifest.directory.digest);}
const point=[8114343,8514472],scope='c'.repeat(64);
const binding={mode:'approved',pin,reviewedManifestDigest:pin?.manifestDigest};
const clock={worldMs:1805046630409,motionMs:300000,paused:false,rate:50,protocol:'world63-dual-phase-v1',revision:7};
const initial={ok:true,scope,pose:{seq:0,scene:'street',point,pin},journey:{ok:true,pin,seq:0,pose:null,saved:null,settled:false,clock}};
function bytes(part){
 const data=readFileSync(resolve(root,part));
 if(part.startsWith('districts/'))assert.equal(sha(data),manifest.districts.find(x=>x.id===part.slice(10,-5))?.digest);
 return data;
}
const defer=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve}};
const wait=()=>new Promise(r=>setImmediate(r));
async function until(fn){for(let i=0;i<2000;i++){if(fn())return;await new Promise(r=>setTimeout(r,2))}throw Error('expected startup stage not reached')}
function fixture(t,{hang=null,error=null}={}){
 const calls=[],held=defer();let timer=null,cleared=0,virtualMs=0;
 const set=globalThis.setTimeout,clear=globalThis.clearTimeout;
 const token={startupBudget:true};
 t.mock.method(globalThis,'setTimeout',(fn,ms,...args)=>{if(ms===rebuildStartupReadLimitMs){assert(!timer);timer=()=>fn(...args);return token}return set(fn,ms,...args)});
 t.mock.method(globalThis,'clearTimeout',id=>{if(id===token){cleared++;timer=null;return}return clear(id)});
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  const part=String(url).slice('/world63-map/'.length+encodeURIComponent(pin.revision).length+1);
  const isPose=part==='scene/pose';calls.push({part,method:options.method??'GET',signal:options.signal});
  assert.equal(options.mode,'same-origin');assert.equal(options.credentials,'same-origin');assert.equal(options.redirect,'error');
  if(isPose){assert.equal(options.headers['If-Match'],'"'+pin.manifestDigest+'"');assert.equal(options.cache,'no-store')}
  const response=()=>isPose?Response.json(initial):part==='scene/crowd'?Response.json({ok:true}):new Response(bytes(part));
  if(error===part)return new Response(null,{status:403});
  if(hang?.part===part){
   if(hang.body){
    const r=response();return {ok:true,status:200,arrayBuffer:()=>held.promise,json:()=>held.promise};
   }
   return held.promise;
  }
  return response();
 });
 const advance=ms=>{virtualMs+=ms;if(virtualMs>=rebuildStartupReadLimitMs&&timer)timer()};
 return {calls,held,advance,fire:()=>{assert(timer,'startup must own an actual wall deadline');advance(rebuildStartupReadLimitMs)},hasTimer:()=>!!timer,cleared:()=>cleared,resolve:()=>{if(hang?.part==='scene/pose')held.resolve(hang.body?initial:Response.json(initial));else if(hang){const b=bytes(hang.part);held.resolve(hang.body?b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength):new Response(b))}}};
}
test('actual old startup stays pending on unresolved signed manifest; no timeout, owner is read once',{skip:!before?'provide exact prior XILE_STARTUP_BEFORE module to reproduce red':false},async t=>{
 const f=fixture(t,{hang:{part:'manifest.json'}});let done=false;
 const loading=before(binding).then(s=>{done=true;return s});
 await until(()=>f.calls.some(c=>c.part==='manifest.json')&&f.calls.some(c=>c.part==='scene/pose'));
 await wait();assert.equal(done,false);assert.equal(f.hasTimer(),false);assert.equal(f.calls.filter(c=>c.part==='scene/pose').length,1);
 f.resolve();const session=await loading;assert.deepEqual(session.street(),point);
});
for(const hang of [{part:'manifest.json'},{part:'manifest.json',body:true},{part:'scene/pose'},{part:'scene/pose',body:true},{part:'directory.json'}, {part:'districts/YD-XL-XLC-YX.json',body:true}]){
 signedTest('one startup deadline covers '+hang.part+(hang.body?' body':' headers')+'; no automatic reissue or stale scene',async t=>{
  const f=fixture(t,{hang});let resolved=false;const p=after(binding).then(s=>{resolved=true;return s});p.catch(()=>{});
  await until(()=>f.calls.some(c=>c.part===hang.part));const had=f.calls.find(c=>c.part===hang.part);
  assert(had.signal instanceof AbortSignal);assert.equal(had.signal.aborted,false);f.fire();
  await assert.rejects(p,e=>e.code==='map-startup-timeout');
  assert.equal(had.signal.aborted,true);assert.equal(resolved,false);assert.equal(f.cleared(),1);
  assert.equal(f.calls.filter(c=>c.part==='scene/pose').length,1);assert(f.calls.every(x=>x.method==='GET'));
  const count=f.calls.length;f.resolve();await wait();await wait();assert.equal(f.calls.length,count);assert.equal(resolved,false);
 });
}
signedTest('healthy real signed startup remains exact and releases deadline; runtime owner read has original no startup signal',async t=>{
 const f=fixture(t);const session=await after(binding);
 assert.deepEqual(session.street(),point);assert.deepEqual(session.saved().point,point);assert.equal(session.scope,scope);assert.equal(f.cleared(),1);
 assert(f.calls.filter(x=>x.part!=='scene/pose').every(x=>x.signal?.aborted));
 const first=f.calls.filter(c=>c.part==='scene/pose');assert.equal(first.length,1);assert(first[0].signal?.aborted);
 assert.equal(await session.confirmRegisteredPark(),false);const last=f.calls.filter(c=>c.part==='scene/pose');assert.equal(last.length,2);assert.equal(last[1].signal,undefined);assert(f.calls.every(x=>x.method==='GET'));
 const explicit=new AbortController();await session.population('live-v1',explicit.signal);const crowd=f.calls.at(-1);assert.equal(crowd.part,'scene/crowd');assert.equal(crowd.method,'POST');assert.equal(crowd.signal,explicit.signal);assert.equal(explicit.signal.aborted,false);
});
signedTest('late healthy read at virtual 44s still restores the exact original foot before the 45s deadline',async t=>{
 const f=fixture(t,{hang:{part:'manifest.json',body:true}});const p=after(binding);p.catch(()=>{});
 await until(()=>f.calls.some(c=>c.part==='manifest.json'));f.advance(44000);assert(f.hasTimer());assert.equal(f.calls.find(c=>c.part==='manifest.json').signal.aborted,false);
 f.resolve();const session=await p;assert.deepEqual(session.street(),point);assert.equal(f.cleared(),1);assert.equal(f.hasTimer(),false);f.advance(1000);assert.equal(f.cleared(),1);assert.equal(f.calls.filter(c=>c.part==='scene/pose').length,1);
});
signedTest('original 403 read failure remains denial and aborts other startup reads without retry',async t=>{
 const f=fixture(t,{hang:{part:'manifest.json'},error:'scene/pose'});const p=after(binding);
 await assert.rejects(p,e=>e.status===403);assert.equal(f.cleared(),1);
 assert(f.calls.find(c=>c.part==='manifest.json').signal.aborted);assert.equal(f.calls.filter(c=>c.part==='scene/pose').length,1);
 let count=f.calls.length;f.resolve();await wait();assert.equal(f.calls.length,count);
});
