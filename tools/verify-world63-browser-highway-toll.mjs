// Local candidate acceptance: one synthetic registered vehicle and actual
// authoritative entry checkpoint, then real Chromium input, pay and reload.
// No production identity, database, credentials or network access.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {sandbox,guest} from '../development/society/preview.mjs';
import {initializePausedNationalWorld} from '../development/society/fresh-national-world.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import {fleet,quoteCar} from '../site/city2d-fleet.js';
import {activeDepotTitle} from '../site/city2d-depot-title.js';
import {seats} from '../site/city2d-nation-data.js';
import {expressLinks,motorway,verifiedRoadMouth} from '../site/city2d-highway.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {models} from '../site/city2d-vehicles.js';
import {driveSurface,clearDriveHull} from '../site/city2d-drive-ground.js';
const [,,bundle,chrome]=process.argv;
const etc=process.env.ETC==='1';
assert.ok(process.env.CITY_NATIONAL==='1'&&bundle&&chrome);
const {default:edge}=await import(pathToFileURL(resolve(bundle)).href);
const env=sandbox(),raw=1802479753842;
let paused=true;
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_HIGHWAY_TOLL:'authorized-v1',
 WORLD_CLOCK:{fetch:()=>Response.json({worldMs:raw,paused,rate:paused?0:50,revision:1})}});
const acc=await guest(env.db,1000);
env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(acc.id,JSON.stringify(newBlankPlayer()));
assert.equal((await initializePausedNationalWorld(env,{worldMs:raw,revision:1})).ok,true);
const api='/api/world/world63/society';
const headers={'X-Xile-Map-Mode':'national-63','Content-Type':'application/json',Cookie:'__Host-xile_session='+acc.token,Origin:'http://127.0.0.1'};
async function post(action,path=api){
 const res=await edge.fetch(new Request('http://127.0.0.1'+path,{headers,method:'POST',body:JSON.stringify(action)}),env);
 assert.equal(res.status,200,await res.clone().text());
 return res.json()
}
paused=false;
const model=fleet.findIndex(v=>v[4]==='compact');
const link=expressLinks()[0];
const leased=await post({type:'rentCar',city:link.from,model,price:quoteCar(model).daily,request:'browser-road-rent'});
const title=activeDepotTitle(leased,()=>true);
const route=motorway(...seats[link.from].center.map(n=>n*24000),link.to,{surveyOnly:true,expressId:link.id});
const map=expand(region(simulate(0)),0,()=>{});
const canEnter=p=>driveSurface(map.at(p.x,p.y),p.x,p.y)==='paved'&&clearDriveHull(map,models.compact,p.x,p.y,p.heading);
const mouth=verifiedRoadMouth(route,{x:0,y:0,heading:0},()=>true,{canEnter});
assert.ok(mouth.target);
await post({room:'street',x:Math.round(mouth.target.x),y:Math.round(mouth.target.y),vehicle:true,style:'compact',angle:mouth.target.heading},api+'/presence');
const initial=await post({type:'highwayJourney',op:'begin',vehicle:title.key,to:link.to,expressId:link.id,at:mouth.at,etc,request:'browser-road-journey'});
const projected=await(await edge.fetch(new Request('http://127.0.0.1'+api,{headers}),env)).json();
console.log('candidate-read',JSON.stringify({scopeMatches:projected.visualReturnScope===initial.me.highwayJourney.scope,enabled:projected.highwayToll,journey:!!projected.me?.highwayJourney}));
let origin;
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,origin),chunks=[];for await(const c of req)chunks.push(c);
  assert.equal(url.origin,origin);
  const out=await edge.fetch(new Request(url,{method:req.method,headers:req.headers,...(req.method==='POST'?{body:Buffer.concat(chunks)}:{})}),env);
  res.writeHead(out.status,Object.fromEntries(out.headers));res.end(Buffer.from(await out.arrayBuffer()))
 }catch(e){console.error(e);res.writeHead(500);res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
const profile=await mkdtemp(join(tmpdir(),'highway-browser.'));
const child=spawn(chrome,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--disable-gpu','--single-process','--no-proxy-server','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:['ignore','ignore','pipe']});
let stderr='',sock;
child.stderr.on('data',x=>stderr=(stderr+x).slice(-3000));
const until=async(fn,msg,ms=40000)=>{const end=Date.now()+ms;while(Date.now()<end){const v=await fn();if(v)return v;await sleep(100)}throw Error(msg+'; '+stderr)};
try{
 const port=Number(await until(()=>readFile(join(profile,'DevToolsActivePort'),'utf8').then(x=>x.split('\n')[0]).catch(()=>null),'Browser not started'));
 const pages=await fetch('http://127.0.0.1:'+port+'/json/list').then(r=>r.json());sock=new WebSocket(pages.find(x=>x.type==='page').webSocketDebuggerUrl);
 await new Promise((r,j)=>{sock.addEventListener('open',r,{once:true});sock.addEventListener('error',j,{once:true})});
 let n=0;const pending=new Map(),exceptions=[],network=[];
 sock.addEventListener('message',e=>{const o=JSON.parse(e.data);if(o.id){const p=pending.get(o.id);pending.delete(o.id);o.error?p.reject(Error(JSON.stringify(o.error))):p.resolve(o.result)}if(o.method==='Runtime.exceptionThrown')exceptions.push(o.params.exceptionDetails.exception?.description);if(o.method==='Network.responseReceived'&&o.params.response.status>=400)network.push([o.params.response.status,o.params.response.url]);if(o.method==='Network.loadingFailed')network.push([o.params.errorText,o.params.blockedReason]);if(o.method==='Log.entryAdded'&&o.params.entry.level==='error')network.push(o.params.entry.text)});
 const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++n;pending.set(id,{resolve,reject});sock.send(JSON.stringify({id,method,params}))});
 await call('Page.enable');await call('Runtime.enable');await call('Network.enable');await call('Log.enable');
 const evaluate=async expression=>{try{const v=await call('Runtime.evaluate',{expression,returnByValue:true});if(v.exceptionDetails)throw Error(v.exceptionDetails.text);return v.result.value}catch(e){if(/context/i.test(e.message))return null;throw e}};
 await call('Network.setCookie',{name:'__Host-xile_session',value:acc.token,url:origin,secure:true,httpOnly:true,path:'/'});
 await call('Page.navigate',{url:origin+'/open-world'});
 try{await until(()=>evaluate("document.querySelector('#game')?.dataset.highway&&!document.body.hasAttribute('data-world63-map-loading')"),'Saved road not restored',15000)}catch(e){console.log('browser diagnostic',JSON.stringify({exceptions,network,page:await evaluate("({body:document.body?.outerHTML.slice(0,240),scripts:[...document.scripts].map(s=>s.src),loading:document.querySelector('#world63LoadingText')?.textContent,game:document.querySelector('#game')?.dataset,status:document.querySelector('#status')?.textContent})")}));throw e}
 console.log('restored actual highway',await evaluate("({map:document.querySelector('#game').dataset,status:document.querySelector('#status').textContent})"));
 const click=async selector=>{
  const p=await evaluate("(()=>{const e=document.querySelector("+JSON.stringify(selector)+");if(!e)return null;const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()");
  assert.ok(p,selector);
  await call('Input.dispatchMouseEvent',{type:'mousePressed',x:p.x,y:p.y,button:'left',clickCount:1});
  await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:p.x,y:p.y,button:'left',clickCount:1})
 };
 await click('#parkAssist');
 await until(()=>evaluate("!!document.querySelector('#tollPanel')"),'Physical toll gate did not appear');
 assert.equal(await evaluate("document.querySelector('#game').dataset.speed"),'0');
 if(!etc)await click('#tollPanel button:first-of-type');
 await until(()=>evaluate("!document.querySelector('#tollPanel')"),'Formal payment not confirmed');
 assert.equal(env.db.prepare("SELECT COUNT(*) n FROM society_receipts WHERE actor=? AND delta=-2").get(acc.id).n,1);
 if(etc)await until(()=>evaluate('Number(document.querySelector("#game").dataset.routeMetres)>'+Math.ceil(route.gates[0].at/24)),'ETC did not resume actual movement');
 const bank=env.db.prepare("SELECT deposit FROM bank_accounts WHERE user_id=?").get(acc.id);
 await call('Page.reload');
 await until(()=>evaluate("document.querySelector('#game')?.dataset.highway&&!document.body.hasAttribute('data-world63-map-loading')"),'Paid road did not restore');
 assert.equal(env.db.prepare("SELECT COUNT(*) n FROM society_receipts WHERE actor=? AND delta=-2").get(acc.id).n,1);
 assert.equal(env.db.prepare("SELECT deposit FROM bank_accounts WHERE user_id=?").get(acc.id).deposit,bank.deposit);
 assert.deepEqual(exceptions,[]);
 console.log('formal gate '+(etc?'ETC automatic passage':'manual stop/payment')+'/reload in Chromium, exactly one 2 联邦币 debit');
}finally{sock?.close();child.kill();server.close();env.db.close();await rm(profile,{recursive:true,force:true})}
