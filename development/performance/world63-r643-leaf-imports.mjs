// Offline, source-only trace. Does not fetch, deploy, write files, sign in,
// mutate game state, change a transport, or exercise any player-only control.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {createContext, SourceTextModule} from 'node:vm';
import {gunzipSync, gzipSync} from 'node:zlib';

export const WORKER_SHA = '96424faf2d4d07d325a649164d72b0e859d72bd628be1326174d32428dde256f';
export const EDITS = Object.freeze([
  {
    "path": "/city2d-rural-existing.js",
    "before": "import {residentialUnits} from './city2d-residential-units.js?v=w63owner2-r149-pr71';",
    "after": "import {residentialUnits} from './city2d-residential-units.js';",
    "oldSha": "eb1f7bae931ad38e25faee6dd34ecbf616aecd489374ad6468013d5d39dfe3c5",
    "leaf": "/city2d-residential-units.js",
    "afterSha": "dcfb3aa367828850fffdf80a9cd3f821b8d0d7bb5af3470447c0ed0072bdd896"
  },
  {
    "path": "/city2d-rural-housing.js",
    "before": "import {ruralInteriorPlan} from './city2d-rural-interior.js?v=rural-feeder-typed-ruralFeederTyped595v1';",
    "after": "import {ruralInteriorPlan} from './city2d-rural-interior.js?v=rural-layout-ruralIndependent572v1-ruralFeederTyped595v1';",
    "oldSha": "81adf4f8fc03fe50317a5fe425d6b38fc49a0dc89b7dae2e37ae3fdb1aecdc4d",
    "leaf": "/city2d-rural-interior.js",
    "afterSha": "a3b65b4002c15368e3b70313ff468cbfcda7ed5a4e0b5dd967cf0996b6997f80"
  }
].map(Object.freeze));
const host = 'https://fixture.invalid';
const prefix = '/world63-assets';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const count = (src, anchor) => src.split(anchor).length - 1;
const once = (src,before,after) => {
 assert.equal(count(src,before),1,'expected a unique frozen source anchor');
 assert.equal(count(src,after),0,'replacement already present');
 return src.replace(before,after);
};
function patchedAssets(original) {
 const next=new Map(original);
 for (const edit of EDITS) {
  const before=next.get(edit.path);
  assert.equal(sha(before),edit.oldSha);
  const after=once(before,edit.before,edit.after);
  assert.equal(sha(after),edit.afterSha);
  assert.equal(once(after,edit.after,edit.before),before);
  next.set(edit.path,after);
 }
 return next;
}

export function prepareWorker(raw) {
 assert.equal(sha(raw),WORKER_SHA,'use the exact R643 worker.js, not a regenerated or newer build');
 const literals=new Map([...raw.matchAll(/"(\/[^"\r\n]+)"\s*:\s*"([A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],m[2]]));
 assert.equal(literals.size,262,'unexpected embedded asset count');
 const gzip=new Map(literals), sources=new Map([...literals].map(([p,b64])=>[p,gunzipSync(Buffer.from(b64,'base64')).toString('utf8')]));
 const next=patchedAssets(sources);
 let candidate=raw;
 const diffs=[];
 for (const e of EDITS) {
  const start=JSON.stringify(e.path)+':'+JSON.stringify(literals.get(e.path));
  const packed=gzipSync(next.get(e.path)).toString('base64');
  const finish=JSON.stringify(e.path)+':'+JSON.stringify(packed);
  candidate=once(candidate,start,finish);
  gzip.set(e.path,packed);
  diffs.push({path:e.path,before:sha(sources.get(e.path)),after:sha(next.get(e.path))});
 }
 let restore=candidate;
 for (const e of EDITS) {
  const left=JSON.stringify(e.path)+':'+JSON.stringify(gzip.get(e.path));
  const right=JSON.stringify(e.path)+':'+JSON.stringify(literals.get(e.path));
  restore=once(restore,left,right);
 }
 assert.equal(restore,raw,'the original gzip literals must restore the exact Worker');
 const A=graph(sources,literals),B=graph(next,gzip);
 const removed=A.urls.filter(u=>!B.urls.includes(u)),added=B.urls.filter(u=>!A.urls.includes(u));
 assert.equal(removed.length,2);
 assert(removed.every(u=>EDITS.some(e=>new URL(u).pathname===prefix+e.leaf)));
 assert.equal(added.length,0);
 assert.equal(A.paths,180);assert.equal(B.paths,180);
 assert.equal(A.urls.length,209);assert.equal(B.urls.length,207);
 assert.equal(A.weightedSourceBytes-B.weightedSourceBytes,6532);
 const slim=g=>({...g,urls:g.urls.length});
 return {assets:sources,candidate,report:{workerBefore:WORKER_SHA,workerCandidate:sha(candidate),inverse:sha(restore),unchangedAssets:260,diffs,graph:{before:slim(A),after:slim(B),removed,added}}};
}

function graph(assets,gzip) {
 const src=assets.get('/open-world.html').match(/<script[^>]*type="module"[^>]*src="([^"]+)"/i)?.[1];
 assert(src?.startsWith(prefix+'/'));
 const ctx=createContext(), seen=new Set(), files=new Map(), syntax=new Map(), pending=[new URL(src,host)];
 while(pending.length) {
  const url=pending.pop();
  if(seen.has(url.href))continue;seen.add(url.href);
  assert.equal(url.origin,host);
  assert(url.pathname.startsWith(prefix+'/'));
  const p=url.pathname.slice(prefix.length);
  const content=assets.get(p);assert.equal(typeof content,'string','missing module '+p);
  files.set(p,(files.get(p)??0)+1);
  if(!syntax.has(p)) {
   const mod=new SourceTextModule(content,{context:ctx,identifier:url.href});
   syntax.set(p,mod.moduleRequests.map(r=>r.specifier));
  }
  for(const spec of syntax.get(p))pending.push(new URL(spec,url));
 }
 const weightedSourceBytes=[...files].reduce((n,[p,c])=>n+Buffer.byteLength(assets.get(p))*c,0);
 const weightedStoredGzipBytes=[...files].reduce((n,[p,c])=>n+Buffer.from(gzip.get(p),'base64').length*c,0);
 return {paths:files.size,urls:[...seen],weightedSourceBytes,weightedStoredGzipBytes};
}

const direct=
 "export {residentialUnits as units} from './city2d-residential-units.js';\n"+
 "export {ruralInteriorPlan as plan, makeRuralInteriorView as view} from './city2d-rural-interior.js?v=rural-layout-ruralIndependent572v1-ruralFeederTyped595v1';\n";
const entry=
 "export * as defined from './native-fixture-direct.js';\n"+
 "export {residentialUnits as viaUnits} from './native-fixture-existing.js';\n"+
 "export {ruralInteriorPlan as viaPlan,makeRuralInteriorView as viaView} from './native-fixture-housing.js';\n";
async function coldFixture(assets) {
 // Two tiny carrier modules use the actual imported helpers. Don't evaluate
 // unrelated application modules, nor claim this is a full browser start.
 const open=createContext({document:{createElement(tag){
  assert.equal(tag,'canvas');const operations=[];
  const context=new Proxy({}, {get(obj,key){return (...args)=>operations.push(['call',key,...args]);},
   set(obj,key,value){operations.push(['set',key,value]);return true;}});
  return {operations,getContext(kind){assert.equal(kind,'2d');return context;}};
 }}});
 const modules=new Map();
 const floor=assets.get('/city2d-towers.js').match(/^export function floorLabel\(lot,n\)\{\n[\s\S]*?^\}/m)?.[0];
 assert(floor,'verified pure floorLabel export is missing');
 const fixture=new Map([
  ['/native-fixture-entry.js',entry], ['/native-fixture-direct.js',direct],
  ...EDITS.map((edit,i)=>{
   const hits=assets.get(edit.path).split('\n').filter(line=>line===edit.before||line===edit.after);
   assert.equal(hits.length,1);
   const drawing=i?'\nexport {makeRuralInteriorView} from '+hits[0].split(' from ')[1]:'';
   return ['/native-fixture-'+(i?'housing':'existing')+'.js',hits[0]+'\nexport {'+(i?'ruralInteriorPlan':'residentialUnits')+'};'+drawing];
  }),
  ['/city2d-towers.js',floor]
 ]);
 const moduleOf=url=>{
  if(modules.has(url.href))return modules.get(url.href);
  assert.equal(url.origin,host);
  const p=url.pathname.slice(prefix.length),source=fixture.get(p)??assets.get(p);
  assert.equal(typeof source,'string','unresolved offline fixture '+p);
  const mod=new SourceTextModule(source,{context:open,identifier:url.href});
  modules.set(url.href,mod);return mod;
 };
 const start=performance.now(),main=moduleOf(new URL(prefix+'/native-fixture-entry.js',host));
 await main.link((spec,mod)=>moduleOf(new URL(spec,mod.identifier)));
 await main.evaluate();
 const ms=performance.now()-start;
 return {ns:main.namespace,urls:[...modules.keys()],ms};
}
const lot0={use:'residential',plotId:'road-121',name:'虚构住宅',levels:1,units:1,w:144,footprint:132,ruralSettlement:'fixture',residentialRegistrationPending:true};
function observable(namespace) {
 const list=x=>[...namespace.viaUnits(x)];
 const standard=[list(lot0),list({...lot0,name:'虚构酒店'}),list({...lot0,closed:true}),list({...lot0,units:0}),list({...lot0,levels:NaN}),list({...lot0,tower:{floors:9,units:8}})];
 assert.equal(standard[0][0].home,'road-121#101');
 assert(standard.slice(1,5).every(a=>a.length===0));
 assert.equal(standard[5].length,8);assert.deepEqual([...new Set(standard[5].map(v=>v.floor))],[4,5]);
 const samples=[
  [lot0,1],[{...lot0,plotId:'road-122'},1],
  [{...lot0,ruralHousingProfile:'family',w:192,footprint:160},1],
  [{...lot0,ruralHousingProfile:'spacious',levels:2,w:192,footprint:160},1],
  [{...lot0,ruralHousingProfile:'spacious',levels:2,w:192,footprint:160},2],
  [lot0,2],[{...lot0,residentialRegistrationPending:false},1]
 ];
 const interiors=samples.map(([lot,n],i)=>{
  const plan=namespace.viaPlan(lot,n), directPlan=namespace.defined.plan(lot,n);
  if(i>=5){assert.equal(plan,null);assert.equal(directPlan,null);return null;}
  assert(plan&&directPlan);
  assert.equal(plan.unassigned,true);
  assert.notEqual(plan,directPlan,'plans must not share mutable output instances');
  assert.notEqual(plan.items,directPlan.items);
  assert.notEqual(plan.stops,directPlan.stops);
  const walk=Object.values(plan.stops).map(p=>plan.canWalk(p[0],p[1]));
  assert(walk.every(Boolean));assert.equal(plan.canWalk(-999,-999),false);
  assert.equal(JSON.stringify(plan),JSON.stringify(directPlan));
  const draw=namespace.viaView(lot,n), directDraw=namespace.defined.view(lot,n);
  assert(draw&&directDraw);assert.notEqual(draw.art,directDraw.art);
  assert.equal(draw.art.width,1680);assert.equal(draw.art.height,1120);
  assert(draw.art.operations.some(op=>op[1]==='fillText'));
  assert.deepEqual(draw.art.operations,directDraw.art.operations);
  return {plan,walk,canvasOperations:draw.art.operations};
 });
 return JSON.stringify({standard,interiors});
}

export async function replayLeafImports(assets,{runs=48}={}) {
 const next=patchedAssets(assets),a=await coldFixture(assets),b=await coldFixture(next);
 assert.notEqual(a.ns.viaUnits,a.ns.defined.units);assert.notEqual(a.ns.viaPlan,a.ns.defined.plan);
 assert.equal(b.ns.viaUnits,b.ns.defined.units);assert.equal(b.ns.viaPlan,b.ns.defined.plan);
 assert.equal(observable(a.ns),observable(b.ns));
 const removed=a.urls.filter(x=>!b.urls.includes(x));
 assert.equal(removed.length,2);
 const samples={before:[],after:[]};
 for(let i=0;i<runs;i++) {
  for(const label of i%2?['after','before']:['before','after'])
   samples[label].push((await coldFixture(label==='before'?assets:next)).ms);
 }
 const describe=v=>{
  const s=v.toSorted((x,y)=>x-y),at=q=>+(s[Math.floor(q*(s.length-1))]?.toFixed(3)??0);
  return {medianMs:at(.5),p90Ms:at(.9)};
 };
 return {test:'two alias identities collapsed; thirteen real helper outcome fixtures identical, including invalid cases',normalEntries:6,interiorEntries:7,
  beforeUrls:a.urls.length,afterUrls:b.urls.length,removed,runCountEach:runs,node:process.version,hostWallTime:{before:describe(samples.before),after:describe(samples.after)},timingScope:'Node fresh VM contexts for 2 leaf helpers; no network, full game boot, real browser/Canvas timing, or official timing.'};
}

if (process.argv[1]?.endsWith('world63-r643-leaf-imports.mjs')) {
 const mode=process.argv[2],path=process.argv[3];
 if (!path||!['--worker','--fixture-json'].includes(mode)) {
  console.error('Usage: node --experimental-vm-modules world63-r643-leaf-imports.mjs --worker <read-only exact R643 worker.js>');
  process.exitCode=2;
 } else {
  const raw=readFileSync(path,'utf8');
  const prepared=mode==='--worker'?prepareWorker(raw):null;
  const assets=prepared?.assets??new Map(JSON.parse(raw));
  const result=await replayLeafImports(assets);
  console.log(JSON.stringify({graph:prepared?.report??null,fixture:result},null,2));
 }
}
