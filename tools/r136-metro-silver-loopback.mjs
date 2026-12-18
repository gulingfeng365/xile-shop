import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {initializePausedNationalWorld} from '../development/society/fresh-national-world.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import {guest,sandbox} from '../development/society/preview.mjs';
import {verifyMetroSilverBrowser} from './r134-metro2-silver-chromium-scenarios.mjs';

const protocol='world63-dual-phase-v1', society='/api/world/society', presence=society+'/presence';
const phaseUnit=1_000, fixtureWorld=1_802_480_205_842, scopeKey='xile.world63.visual-return.v1:';
const sha='54c21074aa3a2de26297b827200d48522b43a1e2';
const ownerFixture='owner-approved-v1';
const relayPostPaths=new Set([society,presence]);

// Real Worker, fresh in-memory DB, real same-origin session, real Metro 2 action.
// No intercepted data, click handlers, route/receipt construction, or player mutation after navigation.
export async function startIsolatedMetroSite(edge){
 let origin,active;
 const failures=[],databases=[];
 const server=createServer(async(req,res)=>{
  try{
   const u=new URL(req.url,origin);
   assert.equal(u.origin,origin);
   if(!active||!['GET','HEAD','POST'].includes(req.method)){res.writeHead(405).end();return}
   let input, action;
   if(req.method==='POST'){
    if(!relayPostPaths.has(u.pathname)){res.writeHead(405).end();return}
    const chunks=[];let size=0;
    for await(const chunk of req){size+=chunk.length;assert.ok(size<16_384,'unexpected request size');chunks.push(chunk)}
    input=Buffer.concat(chunks);
    action=JSON.parse(input.toString('utf8'));
    if(u.pathname===society&&(!['pulse','stride','metro2'].includes(action.type)||
       action.type==='metro2'&&!['board','arrive'].includes(action.op))){res.writeHead(405).end();return}
   }
   const state=active;
   const response=await edge.fetch(new Request(u,{method:req.method,headers:req.headers,body:input}),state.env);
   const body=Buffer.from(await response.arrayBuffer());
   if(u.pathname===society&&req.method==='POST'&&action?.type==='metro2'){
    let p;try{p=JSON.parse(body).me}catch{}
    if(response.ok){
     if(action.op==='board'&&p?.metro2Journey?.id===action.service)state.boarded=p.metro2Journey;
     if(action.op==='arrive'&&p?.metro2History?.id===action.service)state.arrived=p.metro2History;
    }else state.lastMetroFailure={op:action.op,status:response.status};
   }
   const headers=Object.fromEntries(response.headers);
   headers['cache-control']='no-store';
   res.writeHead(response.status,headers).end(body);
  }catch(error){failures.push(error);res.writeHead(500).end('Loopback fixture failed')}
 });
 await new Promise((r,j)=>{server.once('error',j);server.listen(0,'127.0.0.1',r)});
 origin='http://127.0.0.1:'+server.address().port;
 return {origin,failures,
  async newRole(){
   const env=sandbox(':memory:');databases.push(env.db);
   let start=null;
   const clock=()=>{
    const delta=start===null?0:Math.max(0,Date.now()-start);
    return {worldMs:fixtureWorld+Math.floor(delta*1.5),motionMs:phaseUnit+delta,
     paused:start===null,rate:start===null?0:1.5,revision:start===null?1:2,protocol};
   };
   Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:ownerFixture,
    WORLD_CLOCK:{fetch:async()=>Response.json(clock())}});
   const a=await guest(env.db,0);
   env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(a.id,JSON.stringify(newBlankPlayer()));
   assert.equal((await initializePausedNationalWorld(env,{worldMs:fixtureWorld,revision:1})).ok,true,'isolated world initialization');
   start=Date.now();
   active={env};
   const response=await edge.fetch(new Request(origin+society,{headers:{Cookie:'__Host-xile_session='+a.token}}),env);
   assert.equal(response.status,200,'real Worker anonymous-to-ordinary QA admission');
   const data=await response.json();
   assert.match(data.visualReturnScope??'',/^[a-f0-9]{64}$/,'missing official visual-return scope');
   assert.equal(data.trafficClock?.protocol,protocol,'must use same dual-domain protocol as R136');
   assert.equal(data.trafficClock?.paused,false,'running fixture clock required');
   assert.ok(data.me,'ordinary synthetic role missing');
   return {token:a.token,scope:data.visualReturnScope};
  },
  receipt(kind){return kind==='onboard'?active?.boarded:active?.arrived},
  get lastMetroFailure(){return active?.lastMetroFailure},
  async close(){server.closeAllConnections();await new Promise(r=>server.close(r));for(const db of databases)db.close()}
 };
}

async function run(){
 assert.equal(process.env.CITY_NATIONAL,'1','use CITY_NATIONAL=1');
 const [bundle,chrome]=process.argv.slice(2);
 assert.ok(bundle&&chrome,'usage: node tools/r136-metro-silver-loopback.mjs LOCAL_WORKER_MJS CHROMIUM_BIN');
 const build=process.env.XILE_QA_R136_BASE;
 assert.equal(build,sha,'build must be the R136 Git baseline with 41b3ab3 and local flag enabled');
 const {default:edge}=await import(pathToFileURL(resolve(bundle)).href);
 const site=await startIsolatedMetroSite(edge);let dir,child,sock,seen;
 try{
  dir=await mkdtemp(join(tmpdir(),'xile-r136-metro-silver-'));
  child=spawn(chrome,['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking',
   '--no-proxy-server','--remote-debugging-port=0','--user-data-dir='+dir,'about:blank'],
   {stdio:['ignore','ignore','ignore']});
  let spawnError,childExit;
  child.once('error',e=>spawnError=e);
  child.once('exit',code=>childExit=code);
  const until=async(fn,label,ms=35_000)=>{
   const end=Date.now()+ms;
   while(Date.now()<end){
    if(spawnError)throw spawnError;
    if(childExit!==undefined)throw Error('Chromium exited: '+childExit);
    const out=await fn();if(out)return out;await delay(50)
   }
   throw Error(label)
  };
  const port=Number(await until(()=>readFile(join(dir,'DevToolsActivePort'),'utf8').then(s=>s.split('\n')[0]).catch(()=>null),'CDP startup',8000));
  const pages=await fetch('http://127.0.0.1:'+port+'/json/list').then(r=>r.json());
  const debug=new URL(pages.find(x=>x.type==='page').webSocketDebuggerUrl);
  assert.equal(debug.hostname,'127.0.0.1','local CDP only');
  sock=new WebSocket(debug);
  await new Promise((r,j)=>{sock.addEventListener('open',r,{once:true});sock.addEventListener('error',j,{once:true})});
  const replies=new Map();let number=0;
  sock.onmessage=e=>{
   const m=JSON.parse(e.data);if(!m.id)return;
   const p=replies.get(m.id);if(!p)return;
   replies.delete(m.id);clearTimeout(p.timer);
   if(m.error)p.reject(Error(m.error.message));else p.resolve(m.result);
  };
  const call=(method,params={})=>new Promise((resolve,reject)=>{
   const id=++number,timer=setTimeout(()=>{replies.delete(id);reject(Error('CDP '+method+' timed out'))},7000);
   replies.set(id,{resolve,reject,timer});
   sock.send(JSON.stringify({id,method,params}));
  });
  for(const d of ['Page','Runtime','Network'])await call(d+'.enable');
  await call('Emulation.setDeviceMetricsOverride',{width:412,height:915,deviceScaleFactor:1,mobile:true});
  await call('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
  const evalIn=async expression=>{
   try{
    const r=await call('Runtime.evaluate',{expression,returnByValue:true});
    if(r.exceptionDetails)throw Error(r.exceptionDetails.text);
    return r.result.value
   }catch(e){if(/Cannot find context|Inspected target navigated/.test(e.message))return null;throw e}
  };
  const tap=async selector=>{
   const point=await evalIn(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)return;
    e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
   assert.ok(point,selector);
   await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...point,id:1}]});
   await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  };
  const openFixture=async f=>{
   await call('Page.navigate',{url:'about:blank'});
   await until(()=>evalIn("location.href==='about:blank'"),'reset to clean non-game document');
   await call('Storage.clearDataForOrigin',{origin:site.origin,storageTypes:'all'});
   const a=await site.newRole();
   assert.equal((await call('Network.setCookie',{name:'__Host-xile_session',value:a.token,url:site.origin+'/',secure:true,path:'/'})).success,true);
   // Use the game's normal cold-open street-camera cache, once before Finder.
   // The player still enters through the actual door and uploads actual presence.
   const pair=[scopeKey+a.scope,JSON.stringify({version:1,mode:'national-63',scene:'street',x:f.entry[0],y:f.entry[1]})];
   const s=await call('Page.addScriptToEvaluateOnNewDocument',{source:`if(location.origin===${JSON.stringify(site.origin)}&&location.pathname==='/open-world')localStorage.setItem(...${JSON.stringify(pair)})`});
   try{
    await call('Page.navigate',{url:site.origin+'/open-world'});
    await until(()=>evalIn("document.querySelector('#game')?.dataset.x&&location.pathname==='/open-world'"),f.tag+': real map not drawn');
    const enabled=await call('Runtime.evaluate',{expression:"fetch('/city2d.js',{cache:'no-store'}).then(r=>r.text()).then(s=>/const r134MetroSilverTransferPilot\\s*=\\s*true;/.test(s))",awaitPromise:true,returnByValue:true});
    assert.equal(enabled.result.value,true,'isolated build must carry original candidate with its one local flag enabled');
   }finally{await call('Page.removeScriptToEvaluateOnNewDocument',{identifier:s.identifier})}
  };
  const advance=async(f,step)=>{
   // Two Metro intervals fit a 35s wait; no fake journey clock or board request.
   // Browser may reach the real door after an arbitrary canvas warm-up.
   seen={scenario:f.tag,checkpoint:step.point};
   const kind=step.point==='existing-metro-door'?'onboard':'arrival';
   await until(()=>site.receipt(kind),f.tag+': real Worker '+kind+' receipt missing');
  };
  const results=await verifyMetroSilverBrowser({origin:site.origin,openFixture,call,tap,evalIn,until,advance,
   readReceipt:(_,kind)=>site.receipt(kind)});
  if(site.failures.length)throw new AggregateError(site.failures,'loopback Worker issues');
  console.log(JSON.stringify({base:sha,viewport:'412x915',scope:'loopback-chromium-not-production',results}));
 }catch(e){
  console.error(JSON.stringify({problem:e.message,seen,metroHttp:site.lastMetroFailure,
   relayFailures:site.failures.length,scope:'loopback-chromium-not-production'}));
  process.exitCode=1
 }finally{
  sock?.close();
  if(child&&child.exitCode===null&&child.signalCode===null){
   const exited=new Promise(r=>child.once('exit',r));child.kill();
   await Promise.race([exited,delay(1000)])
  }
  await site.close();if(dir)await rm(dir,{recursive:true,force:true})
 }
}
if(import.meta.main)await run();
