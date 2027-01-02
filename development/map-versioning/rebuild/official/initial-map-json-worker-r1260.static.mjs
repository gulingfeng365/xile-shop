// Read-only static parser/source protocol checks. No actual Worker, browser, game, network or DB.
import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import{createHash}from'node:crypto';import{join}from'node:path';import{pathToFileURL}from'node:url';
const [geometry,signedRoot]=process.argv.slice(2);assert(geometry&&signedRoot);assert.equal(process.env.CITY_NATIONAL,'1');
const proof=JSON.parse(readFileSync(new URL('./initial-map-json-worker-r1260.proof.json',import.meta.url)));
const sha=x=>createHash('sha256').update(x).digest('hex'),site=new URL('../../../../site/',import.meta.url);
const client=readFileSync(new URL('city2d-map-initial-json.js',site),'utf8'),worker=readFileSync(new URL('city2d-map-json-parse-worker.js',site),'utf8');
assert.equal(sha(client),proof.clientSourceSHA);assert.equal(sha(worker),proof.workerSourceSHA);assert(client.includes("const workerVersion='"+proof.workerSourceSHA+"'"));
assert(client.includes('const ENABLE_OFF_THREAD_INITIAL_JSON=false;'));
assert(!/\bfetch\s*\(|\bimportScripts\s*\(|XMLHttpRequest|localStorage|indexedDB/.test(worker));
const {requirePin,sameRevision}=await import(pathToFileURL(join(geometry,'city2d-map-contract.js')).href);
assert.equal(sha(readFileSync(join(geometry,'city2d-map-contract.js'))),proof.actualMapContractSHA);
const rawManifest=readFileSync(join(signedRoot,'manifest.json')),rawDirectory=readFileSync(join(signedRoot,'directory.json')),pin=JSON.parse(readFileSync(join(signedRoot,'pin.json')));
assert.equal(sha(rawManifest),pin.manifestDigest);assert.equal(pin.manifestDigest,'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27');
const manifest=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(rawManifest)),directory=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(rawDirectory));assert.equal(sha(rawDirectory),manifest.directory.digest);assert.equal(rawDirectory.length,manifest.directory.bytes);
const workerCore=worker.slice(0,worker.indexOf("if(typeof DedicatedWorkerGlobalScope"));
const parseMessage=Function('crypto','TextDecoder',workerCore+';return parseInitialMapMessage;')(crypto,TextDecoder);
const protocol='xile-signed-initial-json-v1',id='12345678-1234-4123-8123-123456789abc';
const ab=bytes=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
const req=(path,bytes,rawDigest=sha(bytes),pinDigest=pin.manifestDigest)=>({protocol,id,path,pinDigest,rawDigest,byteLength:bytes.byteLength,bytes:ab(bytes)});
function canonical(x){return sha(JSON.stringify(x))}
const actual=[];
for(const [path,raw,expected]of [['manifest.json',rawManifest,manifest],['directory.json',rawDirectory,directory]]){
 const r=await parseMessage(req(path,raw));assert(r?.ok);assert.equal(r.rawDigest,sha(raw));assert.equal(r.byteLength,raw.length);
 assert.deepEqual(r.value,expected);const transferred=structuredClone(r);assert.equal(canonical(transferred.value),canonical(expected));
 actual.push({path,bytes:raw.length,rawSHA:sha(raw),parsedCanonicalSHA:canonical(expected)});
}
assert.equal(manifest.districts.length,296);
assert.equal(directory.length,296);
assert.equal(await parseMessage({...req('manifest.json',rawManifest),path:'other.json'}),null);
assert.equal(await parseMessage({...req('manifest.json',rawManifest),byteLength:rawManifest.length+1}),null);
assert.equal(await parseMessage({...req('manifest.json',rawManifest),pinDigest:'a'.repeat(64)}),null);
assert.equal(await parseMessage({...req('manifest.json',rawManifest),id:'fake'}),null);
assert.equal((await parseMessage(req('directory.json',rawDirectory,'a'.repeat(64)))).ok,false);
const badJSON=Buffer.from('{invalid'),badUTF8=Buffer.from([0xff,0xfe]);
assert.equal((await parseMessage(req('directory.json',badJSON))).ok,false);assert.equal((await parseMessage(req('directory.json',badUTF8))).ok,false);
const prefix='https://xn--fjqs1p.shop/world63-assets/national/'+pin.revision+'/',moduleURL=prefix+'city2d-map-initial-json.js?v=source-candidate';
function factory({enabled=false,mode='normal',binding={mode:'approved',pin,reviewedManifestDigest:pin.manifestDigest},url=moduleURL,location='https://xn--fjqs1p.shop/open-world',secure=true,noWorker=false}={}){
 let made=0,terminated=0,fallbacks=0,timer=null,posted=null,workerInstance,held;
 const globals={isSecureContext:secure,location:{href:location}};
 class FakeWorker{
  constructor(url,opts){made++;this.url=url;this.opts=opts;workerInstance=this;if(mode==='constructor')throw Error('missing source')}
  terminate(){terminated++}

 }
 // Hold mode needs the same original parser reply after a controlled turn.
 FakeWorker.prototype.postMessage=function(data,transfer){posted=structuredClone(data,{transfer});
  const self=this,send=async()=>{let reply=await parseMessage(posted);if(mode==='id')reply={...reply,id:'wrong'};if(mode==='digest')reply={...reply,rawDigest:'a'.repeat(64)};if(mode==='length')reply={...reply,byteLength:reply.byteLength+1};if(mode==='value')reply={...reply,value:undefined};if(mode==='root')reply={...reply,value:{bad:true}};self.onmessage?.({data:structuredClone(reply)});};
  if(mode==='post')throw Error('post failed');
  if(mode==='hold'||mode==='timeout'||mode==='binding'){held=send;return}
  if(mode==='error'){queueMicrotask(()=>self.onerror?.({preventDefault(){}}));return}
  if(mode==='messageerror'){queueMicrotask(()=>self.onmessageerror?.());return}
  void send();
 };
 if(!noWorker)globals.Worker=FakeWorker;
 const document={getElementById:()=>({textContent:JSON.stringify(binding)})},window={};
 const compiled=client.replace(/^import[^\n]+\n/gm,'').replaceAll('export const','const').replaceAll('export async function','async function').replaceAll('import.meta.url','moduleURL').replace('const ENABLE_OFF_THREAD_INITIAL_JSON=false;','const ENABLE_OFF_THREAD_INITIAL_JSON='+String(enabled)+';').replace("const originalJSON=bytes=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));","const originalJSON=bytes=>{recordFallback();return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))};");
 const timerSet=(fn,ms)=>{assert.equal(ms,4000);timer=fn;return 1},timerClear=()=>{timer=null};
 const api=Function('requirePin','sameRevision','globalThis','window','document','moduleURL','crypto','TextDecoder','URL','DOMException','setTimeout','clearTimeout','recordFallback',compiled+';return {parseCheckedInitialMapJSON,initialMapWorkerCandidateEnabled};')
  (requirePin,sameRevision,globals,window,document,url,crypto,TextDecoder,URL,DOMException,timerSet,timerClear,()=>fallbacks++);
 return {...api,read:()=>({made,terminated,fallbacks,timer,posted,workerInstance}),release:()=>held?.(),changeBinding:x=>binding=x};
}
const raw=Buffer.from('[{"value":1,"negativeZero":-0,"nested":["中文",null]}]'),ref={digest:sha(raw),bytes:raw.length};
const parse=(f,bytes=raw,opts={})=>f.parseCheckedInitialMapJSON(bytes,{pin,path:'directory.json',ref,...opts});
const normal=JSON.parse(raw.toString('utf8'));
async function waitFor(fn){for(let i=0;i<200&&!fn();i++)await new Promise(setImmediate);assert(fn(),'source test did not reach expected seam')}
{
 const f=factory();assert(!f.initialMapWorkerCandidateEnabled());assert.deepEqual(await parse(f),normal);assert.equal(f.read().made,0);
 // Actual full signed source still follows native parse in disabled build.
 const a=await f.parseCheckedInitialMapJSON(rawManifest,{pin,path:'manifest.json',ref:{digest:pin.manifestDigest}}),b=await f.parseCheckedInitialMapJSON(rawDirectory,{pin,path:'directory.json',ref:manifest.directory});
 assert.equal(canonical(a),actual[0].parsedCanonicalSHA);assert.equal(canonical(b),actual[1].parsedCanonicalSHA);assert.equal(f.read().made,0);assert.equal(f.read().fallbacks,3);
}
{
 const f=factory({enabled:true}),copy=Buffer.from(raw);const v=await parse(f,copy);assert.deepEqual(v,normal);assert(Object.is(v[0].negativeZero,-0));assert.deepEqual(copy,raw);
 assert.equal(f.read().made,1);assert.equal(f.read().terminated,1);assert.equal(f.read().fallbacks,0);assert.equal(f.read().workerInstance.url,prefix+'city2d-map-json-parse-worker.js?v=map-json-'+proof.workerSourceSHA);
 assert.equal(f.read().workerInstance.opts.type,'module');assert.equal(f.read().posted.rawDigest,ref.digest);
 const m=await f.parseCheckedInitialMapJSON(rawManifest,{pin,path:'manifest.json',ref:{digest:pin.manifestDigest}}),d=await f.parseCheckedInitialMapJSON(rawDirectory,{pin,path:'directory.json',ref:manifest.directory});
 assert.equal(canonical(m),actual[0].parsedCanonicalSHA);assert.equal(canonical(d),actual[1].parsedCanonicalSHA);assert.equal(sha(rawManifest),actual[0].rawSHA);assert.equal(sha(rawDirectory),actual[1].rawSHA);
 assert.equal(f.read().made,3);assert.equal(f.read().terminated,3);assert.equal(f.read().fallbacks,0);
}
for(const mode of ['constructor','post','id','digest','length','value','root','error','messageerror']){
 const f=factory({enabled:true,mode});assert.deepEqual(await parse(f),normal);assert.equal(f.read().made,1);assert.equal(f.read().fallbacks,1);if(mode!=='constructor')assert.equal(f.read().terminated,1);
}
for(const opt of [{binding:{mode:'managed-memory',pin,reviewedManifestDigest:pin.manifestDigest}},{binding:{mode:'approved',pin:{...pin,revision:'another-revision'},reviewedManifestDigest:pin.manifestDigest}},{binding:{mode:'approved',pin,reviewedManifestDigest:'a'.repeat(64)}},{url:'https://example.com/site/city2d-map-initial-json.js'},{url:'https://xn--fjqs1p.shop/world63-assets/national/other/city2d-map-initial-json.js'},{secure:false},{noWorker:true},{binding:{mode:'approved',pin,reviewedManifestDigest:pin.manifestDigest,extra:'x'.repeat(5000)}}]){
 const f=factory({enabled:true,...opt});assert.deepEqual(await parse(f),normal);assert.equal(f.read().made,0);assert.equal(f.read().fallbacks,1);
}
{
 const f=factory({enabled:true,mode:'timeout'}),p=parse(f);await waitFor(()=>f.read().timer);f.read().timer();assert.deepEqual(await p,normal);assert.equal(f.read().terminated,1);assert.equal(f.read().fallbacks,1);
}
{
 const f=factory({enabled:true,mode:'hold'}),controller=new AbortController(),p=parse(f,raw,{signal:controller.signal});await waitFor(()=>f.read().posted);controller.abort(new DOMException('cancelled','AbortError'));await assert.rejects(p,{name:'AbortError',message:'cancelled'});assert.equal(f.read().terminated,1);assert.equal(f.read().fallbacks,0);await f.release();
}
{
 const f=factory({enabled:true}),controller=new AbortController();controller.abort();await assert.rejects(parse(f,raw,{signal:controller.signal}),{name:'AbortError'});assert.equal(f.read().made,0);
}
{
 const f=factory({enabled:true,mode:'binding'}),p=parse(f);await waitFor(()=>f.read().posted);f.changeBinding({mode:'approved',pin:{...pin,revision:'wrong'},reviewedManifestDigest:pin.manifestDigest});await f.release();assert.deepEqual(await p,normal);assert.equal(f.read().terminated,1);assert.equal(f.read().fallbacks,1);
}
{
 const f=factory({enabled:true});await assert.rejects(parse(f,raw,{ref:{...ref,digest:'a'.repeat(64)}}),{message:'map data digest mismatch'});assert.equal(f.read().made,0);
 await assert.rejects(parse(f,raw,{ref:{...ref,bytes:ref.bytes+1}}),{message:'invalid map data length'});assert.equal(f.read().made,0);
 for(const bytes of [badJSON,badUTF8]){let error;try{JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))}catch(e){error=e}
  await assert.rejects(parse(f,bytes,{ref:{digest:sha(bytes),bytes:bytes.length}}),{name:error.name,message:error.message});}
}
{
 const f=factory({enabled:true,mode:'hold'}),localPin={...pin},localRef={...ref},p=parse(f,raw,{pin:localPin,ref:localRef});
 localPin.manifestDigest='a'.repeat(64);localRef.digest='a'.repeat(64);await waitFor(()=>f.read().posted);assert.equal(f.read().posted.rawDigest,ref.digest);assert.equal(f.read().posted.pinDigest,pin.manifestDigest);await f.release();assert.deepEqual(await p,normal);
}
console.log(JSON.stringify({staticOnly:true,actualSignedManifest:pin.manifestDigest,actual,exactWorkerProtocolNegative:7,clientStaticCases:30,officialWorkerStarted:false}));
