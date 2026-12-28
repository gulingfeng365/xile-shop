// Real game entry and Pages lab gate, synthetic identities in an in-memory
// database only. One loopback service for the life of the browser child.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {execFileSync,spawn} from 'node:child_process';
import {once} from 'node:events';
import pages from '../site/_worker.js';
import {nationalMapAssets} from './national-map-assets.mjs';
process.env.CITY_NATIONAL='1';
const {sandbox,guest}=await import('../development/society/preview.mjs');
const {world63OwnerEntry}=await import('../development/society/world63-owner-entry.mjs');
const {initializePausedNationalWorld}=await import('../development/society/fresh-national-world.mjs');
const {newBlankPlayer}=await import('../development/society/player-shape.mjs');
const read=file=>readFileSync('site/'+file,'utf8');
// Use the same registry and mode transforms as the clean player build.
const build=execFileSync(process.env.PYTHON??'python3',['tools/build-city2d-worker.py','--world63-owner-rollout'],
 {encoding:'utf8',maxBuffer:16_000_000});
const prefix='const files = ';
assert.ok(build.startsWith(prefix));
const files=JSON.parse(build.slice(prefix.length,build.indexOf(';\n')));
const assets=nationalMapAssets(files);
assert.deepEqual(assets.changed,[]);
for(const name of ['panel','catalogue'])assert.ok(!Object.hasOwn(files,'/city2d-urban-apartment-'+name+'.js'));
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
