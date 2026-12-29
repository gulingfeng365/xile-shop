import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {performance} from 'node:perf_hooks';
const [modulePath,miniflare]=process.argv.slice(2),source=fs.readFileSync(modulePath,'utf8'),sha=createHash('sha256').update(source).digest('hex');
assert.equal(sha,'82b46042f445bd91e19b715b8090a9acb5fc88016063e537d47ff19d3dde57a4');
const {Miniflare}=await import(pathToFileURL(miniflare)),root=path.dirname(modulePath),tick=Number(execFileSync('getconf',['CLK_TCK'],{encoding:'utf8'}).trim());
const common=`const A2=async r=>r.headers.get("X-Test-Uid"),j0=(x,status)=>Response.json({error:x},{status});
let bootImports=0;`;
const old=`import{createTrialCity2OccupationPilotGateway as _xileCreatePopPilotGateway}from"./pop-pilot-runtime.mjs";
`+common+`const _xileProtectedPopPilot=_xileCreatePopPilotGateway({authorize:A2});bootImports++;`;
const lazy=common+`let __xl5PopPilotGatewayPending;async function _xileProtectedPopPilot(r,o){const pending=__xl5PopPilotGatewayPending??=import("./pop-pilot-runtime.mjs").then(M=>{bootImports++;return M.createTrialCity2OccupationPilotGateway({authorize:A2})});let gateway;try{gateway=await pending}catch{if(__xl5PopPilotGatewayPending===pending)__xl5PopPilotGatewayPending=undefined;return j0("独立职业试点暂不可用。",503)}return gateway(r,o)}`;
const router=`export default {fetch(r,e){const i=new URL(r.url);if(i.pathname==="/health")return Response.json({bootImports});if(i.pathname==="/api/world/world63/pop-pilot")return _xileProtectedPopPilot(r,e);return new Response(null,{status:404})}};`;
function procTicks(){
 try{const ids=execFileSync('ps',['--ppid',String(process.pid),'-o','pid=,comm='],{encoding:'utf8'}).trim().split(/\n/).map(l=>l.trim().split(/\s+/)).filter(a=>/workerd/.test(a[1]??''));return ids.length?ids.reduce((s,[pid])=>{let x=fs.readFileSync('/proc/'+pid+'/stat','utf8');x=x.slice(x.lastIndexOf(')')+2).split(' ');return s+Number(x[11])+Number(x[12])},0)*1000/tick:null}catch{return null}
}
const bindings={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_POP_PILOT_ACTIVE:'isolated-nonplayer-v1',WORLD63_POP_PILOT_ID:'trial-city2',WORLD63_POP_PILOT_EPOCH:'synthetic.pop.city2.v1',WORLD63_POP_PILOT_UID:'qa-isolated'};
const route='https://fixture.invalid/api/world/world63/pop-pilot';
const headers={'X-Xile-Map-Mode':'national-63','X-Test-Uid':'qa-isolated'};
const requests=[
 [route,{method:'GET',headers:{...headers,'X-Test-Uid':'wrong'}}],
 [route,{method:'GET',headers:{...headers,'X-Xile-Map-Mode':'wrong'}}],
 [route,{method:'PUT',headers}],
 [route+'?x=1',{method:'GET',headers}],
 [route,{method:'POST',headers:{...headers,'content-type':'application/json',origin:'https://other.invalid'},body:'{}'}],
 [route,{method:'GET',headers}],
];
async function trial(mode,exercise=false){
 const start=performance.now(),mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modulesRoot:root,modules:[
  {path:path.join(root,'fixture-'+mode+'.mjs'),type:'ESModule',contents:(mode==='old'?old:lazy)+router},
  {path:path.join(root,'pop-pilot-runtime.mjs'),type:'ESModule',contents:source}],bindings,d1Databases:{POP_PILOT_DB:'isolated-pilot',XILE_DB:'isolated-formal'}});
 try{
  const health=await mf.dispatchFetch('https://fixture.invalid/health');assert.equal(health.status,200);const h=await health.json(),bootMs=performance.now()-start,cpuMs=procTicks();
  assert.equal(h.bootImports,mode==='old'?1:0);
  if(!exercise)return {bootMs:Math.round(bootMs),cpuMs,bootImports:h.bootImports};
  const begin=performance.now(),results=[];
  for(const [u,o] of requests){const r=await mf.dispatchFetch(u,o);results.push({status:r.status,body:await r.text(),cache:r.headers.get('Cache-Control'),vary:r.headers.get('Vary'),allow:r.headers.get('Allow')})}
  const after=await(await mf.dispatchFetch('https://fixture.invalid/health')).json();assert.equal(after.bootImports,1);
  return {bootMs:Math.round(bootMs),cpuMs,bootImports:h.bootImports,firstRequestAndGatesMs:Math.round(performance.now()-begin),afterImports:after.bootImports,results};
 }finally{await mf.dispose()}
}
const samples={old:[],lazy:[]};
for(let i=0;i<5;i++){for(const mode of (i%2===0?['old','lazy']:['lazy','old']))samples[mode].push(await trial(mode))}
const a=await trial('old',true),b=await trial('lazy',true);
assert.deepEqual(a.results,b.results);assert.deepEqual(a.results.map(x=>x.status),[404,403,405,400,403,404]);
const median=x=>x.slice().sort((a,b)=>a-b)[Math.floor(x.length/2)],summarize=x=>({wallMedianMs:median(x.map(v=>v.bootMs)),childCpuMedianMs:x.every(v=>v.cpuMs!==null)?median(x.map(v=>v.cpuMs)):null});
console.log(JSON.stringify({isolatedExactModuleSha:sha,actualModuleBytes:Buffer.byteLength(source),fullWorker:false,samples,old:summarize(samples.old),lazy:summarize(samples.lazy),gates:a.results.map(x=>x.status),originalGateResponsesIdentical:true,oldHealthImports:1,lazyHealthImports:0,lazyFirstPilotImports:1,oldFirstRequestAndGatesMs:a.firstRequestAndGatesMs,lazyFirstRequestAndGatesMs:b.firstRequestAndGatesMs,formalWrites:0},null,2));
