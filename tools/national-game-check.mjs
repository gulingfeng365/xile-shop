// Real game entry and Pages lab gate, synthetic identities in an in-memory
// database only. One loopback service for the life of the browser child.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {gzipSync} from 'node:zlib';
import {once} from 'node:events';
import pages from '../site/_worker.js';
import {nationalMapAssets} from './national-map-assets.mjs';
process.env.CITY_NATIONAL='1';
const {sandbox,guest}=await import('../development/society/preview.mjs');
const {world63OwnerEntry}=await import('../development/society/world63-owner-entry.mjs');
const {initializePausedNationalWorld}=await import('../development/society/fresh-national-world.mjs');
const {newBlankPlayer}=await import('../development/society/player-shape.mjs');
const read=file=>readFileSync('site/'+file,'utf8');
const files={};
for(const name of readdirSync('site')){
 if(!/^(?:open-world\.html|city-lab-engine\.mjs|city2d(?:-[a-z0-9-]+)?\.(?:m?js|css)|rural-parcel-shard-[A-Z0-9-]+\.js)$/.test(name))continue;
 let source=read(name);
 // Same endpoint and mode changes as the namespaced city2d build. This
 // checkout already contains the current open-world.html header and loader.
 if(name==='city2d-society.js'){
   const before="fetch(url,command?{method:'POST',headers:{'Content-Type':'application/json'},body:heartbeat?requestBody():pending.body,...(command.type==='stride'&&command.run===false?{keepalive:true}:{})}:{})";
   assert.ok(source.includes(before));
   source=source.replace("const endpoint='/api/world/society';","const endpoint='/api/world/world63/society';")
     .replace(before,before.replace("'application/json'","'application/json','X-Xile-Map-Mode':'national-63'").replace(/:\{\}\)$/,":{headers:{'X-Xile-Map-Mode':'national-63'}})"));
 }
 if(name==='city2d-online.js')
   source=source.replace("'/api/world/society/presence'","'/api/world/world63/society/presence'")
      .replace("headers:{'Content-Type':'application/json'}","headers:{'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'}");
 files['/'+name]=gzipSync(source).toString('base64');
}
const assets=nationalMapAssets(files);
assert.deepEqual(assets.changed,['/city2d-urban-apartment-catalogue.js']);
assert.deepEqual(nationalMapAssets(assets.files).changed,[]);
const game=world63OwnerEntry(assets.files);
const env=sandbox(':memory:'),clockBase=1802480205842;
let started=0;
const owner=await guest(env.db),player=await guest(env.db);
env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(player.id,JSON.stringify(newBlankPlayer()));
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_OWNER_UID:owner.id,
 WORLD_CLOCK:{fetch:()=>Response.json({worldMs:clockBase+(started?(Date.now()-started)*50:0),
   paused:!started,rate:started?50:0,revision:started?2:1})},
 ASSETS:{fetch(req){
   const p=new URL(req.url).pathname;
   const allowed={'/lab':'lab.html','/lab.js':'lab.js','/lab.css':'lab.css','/_labs/national-life':'_labs/national-life.html'};
   if(!Object.hasOwn(allowed,p))return new Response('Missing',{status:404});
   const file=allowed[p],mime=file.endsWith('.css')?'text/css':file.endsWith('.js')?'text/javascript':'text/html';
   return new Response(read(file),{headers:{'content-type':mime+'; charset=utf-8'}});
 }}});
const result=await initializePausedNationalWorld(env,{worldMs:clockBase,revision:1});
assert.equal(result.ok,true,result.code);
started=Date.now();
let origin,errors=0;
const server=createServer(async(req,res)=>{
 try{
   const url=new URL(req.url,origin);
   assert.equal(url.origin,origin);
   const chunks=[];for await(const chunk of req)chunks.push(chunk);
   const request=new Request(url,{headers:req.headers,method:req.method,body:chunks.length?Buffer.concat(chunks):undefined});
   const path=url.pathname;
   const handler=path==='/open-world'||path.startsWith('/world63-assets/')||path.startsWith('/api/world/world63/')?game:pages;
   const r=await handler.fetch(request,env,{});
   if(r.status>=400&&!path.startsWith('/lab')&&!path.startsWith('/_labs'))console.error(req.method,path,r.status);
   res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()));
 }catch(error){errors++;console.error(error.message);res.writeHead(500);res.end()}
});
server.listen(0,'127.0.0.1');await once(server,'listening');
origin='http://127.0.0.1:'+server.address().port;
console.log('Isolated city game',process.pid,origin);
const child=spawn(process.env.PYTHON??'python',['tools/national-game-check.py',...process.argv.slice(2)],{
 stdio:'inherit',env:{...process.env,CITY_URL:origin,TEST_USER:player.token,TEST_LAB:owner.token}
});
const stop=()=>{if(child.exitCode===null)child.kill()};
process.once('SIGINT',stop);process.once('SIGTERM',stop);
try{
 const [code]=await once(child,'exit');
 assert.equal(code,0,'Browser validation failed');
 assert.equal(errors,0);
}finally{
 stop();server.closeAllConnections();await new Promise(r=>server.close(r));env.db.close();
 console.log('Isolated city game closed');
}
