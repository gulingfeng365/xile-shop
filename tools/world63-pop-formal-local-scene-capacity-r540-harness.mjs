import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';import {createHash} from 'node:crypto';import vm from 'node:vm';import assert from 'node:assert/strict';
const digest=s=>createHash('sha256').update(s).digest('hex');
let input='';process.stdin.setEncoding('ascii');for await(const chunk of process.stdin){input+=chunk;if(input.includes('\nEND_INPUT\n'))break}
const [rawB64,deltaB64]=input.slice(0,input.indexOf('\nEND_INPUT\n')).split('\n');
const raw=gunzipSync(Buffer.from(rawB64,'base64')).toString('utf8'),d=JSON.parse(gunzipSync(Buffer.from(deltaB64,'base64')).toString('utf8')),boundary=raw.slice(0,raw.indexOf('\r\n')),parts=new Map();
for(const item of raw.split(boundary)){const n=item.match(/name="([^"]+)"/)?.[1];if(!n)continue;if(parts.has(n))throw Error('duplicate exact part '+n);parts.set(n,item.slice(item.indexOf('\r\n\r\n')+4,-2))}
const manifest=JSON.parse(readFileSync(process.env.FORMAL_SCENE_PROOF??new URL('./world63-pop-formal-local-scene-proof-r536-wait.json',import.meta.url),'utf8'));assert.deepEqual(Object.fromEntries([...parts].map(([k,v])=>[k,digest(v)])),manifest.modules);
let main=parts.get('worker.js');assert.equal(digest(main),d.source);let end=main.length;for(const p of d.delta){assert.ok(p.offset+p.length<=end);main=main.slice(0,p.offset)+p.next+main.slice(p.offset+p.length);end=p.offset}assert.equal(digest(main),d.target);assert.equal(d.target,manifest.targetMain);
parts.set('worker.js',main);const runtime=readFileSync(process.env.FORMAL_SCENE_RUNTIME??new URL('../formal-pop-local-scene-runtime.mjs',import.meta.url),'utf8');assert.equal(digest(runtime),manifest.runtimeSha);parts.set(manifest.replacedModule,runtime);
const context=vm.createContext({console,URL,URLSearchParams,Request,Response,Headers,TextEncoder,TextDecoder,Blob,ReadableStream,TransformStream,WritableStream,CompressionStream,DecompressionStream,crypto,structuredClone,atob,btoa,performance,setTimeout,clearTimeout,setInterval,clearInterval,fetch,AbortController,AbortSignal,DOMException,Uint8Array,ArrayBuffer,DataView});
const compiled=new Map(),identifier='/exact/';
async function link(spec,mod){const path=new URL(spec,'file://'+mod.identifier).pathname.slice(identifier.length);assert.ok(parts.has(path),'exact missing module '+path);return get(path)}
function get(path){if(compiled.has(path))return compiled.get(path);const module=new vm.SourceTextModule(parts.get(path),{context,identifier:identifier+path,importModuleDynamically:async(spec,mod)=>{const m=await link(spec,mod);if(m.status==='unlinked')await m.link(link);if(m.status==='linked')await m.evaluate();return m}});compiled.set(path,module);return module}
const worker=get('worker.js');await worker.link(link);await worker.evaluate();globalThis.exactSceneWorker=worker.namespace.default;
console.log(JSON.stringify({exactPacked:true,base:d.source,target:d.target,modules:parts.size,runtime:manifest.runtimeSha,assetsBefore:manifest.assetsBefore,changed:manifest.changed,added:manifest.added,reversible:manifest.reversible}));
await import('./world63-pop-formal-local-scene-capacity-r540-http.test.mjs');
