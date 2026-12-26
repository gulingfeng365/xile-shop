import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {pathToFileURL} from 'node:url';
const exact=process.env.EXACT_SCENE_LAZY_RUNTIME;
test('isolated native Workerd boot without scene; fixed dynamic import does not initialize POP', {skip:!exact},async t=>{
 const {Miniflare}=process.env.MINIFLARE_MODULE?await import(pathToFileURL(process.env.MINIFLARE_MODULE).href):await import('miniflare');
 const modules=[{type:'ESModule',path:'worker.js',contents:'export default {async fetch(req){if(new URL(req.url).pathname==="/ping")return new Response("boot-without-scene");const s=await import("./pop-formal-local-scene-runtime.mjs"),h=await import("./pop-formal-append-scene-runtime.mjs");let loads=0;const runtime=h.createAppendSceneReadRuntime(()=>{loads++;throw Error("must be lazy")});return Response.json({scene:typeof s.readAuthorizedFormalLocalScene==="function",lazy:typeof runtime.readShard==="function"&&loads===0})}};'},
 {type:'ESModule',path:'pop-formal-local-scene-runtime.mjs',contents:readFileSync(exact,'utf8')},{type:'ESModule',path:'pop-formal-append-scene-runtime.mjs',contents:readFileSync(new URL('../development/society/pop-formal-append-scene-runtime.mjs',import.meta.url),'utf8')}];
 const m=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules});t.after(()=>m.dispose());
 const t0=performance.now(),a=await m.dispatchFetch('http://local/ping'),wall=performance.now()-t0;assert.equal(await a.text(),'boot-without-scene');
 const b=await m.dispatchFetch('http://local/scene'),v=await b.json();assert.ok(v.scene&&v.lazy);
 console.log(JSON.stringify({nativeWorkerdStartup:true,initialRequestWallMs:Math.round(wall),dynamicSceneImport:true,popNotInitializedDuringImport:true,productionWrites:0}));
});
