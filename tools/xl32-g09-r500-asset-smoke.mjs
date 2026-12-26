import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {sandbox,guest} from '../development/society/preview.mjs';
import {processWorld} from '../development/society/worker.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const path=process.argv[2],{default:app}=await import(pathToFileURL(path));
const source=readFileSync(path,'utf8');
const assets=new Map([...source.matchAll(/"(\/[\w.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)].map(([,k,v])=>[k,gunzipSync(Buffer.from(v,'base64'))]));
const env=sandbox(),actor=await guest(env.db,100);
env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:3600000,rate:50,paused:false});
await processWorld(env,actor.id,{type:'stride',request:crypto.randomUUID(),run:false});
env.db.prepare("UPDATE society_receipts SET request_id='national-initial-world.formal.v1',command='initial-national-world',actor='' WHERE version=1").run();
Object.assign(env,{WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',SOCIETY:'enabled'});
const test=async function(path,key){
 const r=await app.fetch(new Request('https://isolated.invalid'+path,{headers:{origin:'https://isolated.invalid',cookie:'__Host-xile_session='+actor.token,accept:path==='/open-world'?'text/html':'*/*'}}),env);
 console.log(path,r.status,r.headers.get('content-encoding'),r.headers.get('content-type'));
 assert.equal(r.status,200,await r.clone().text());
 let out=Buffer.from(await r.arrayBuffer());
 if(out[0]===0x1f&&out[1]===0x8b)out=gunzipSync(out);
 assert.equal(sha(out),sha(assets.get(key)));
};
try{
 const denied=await app.fetch(new Request('https://isolated.invalid/open-world',{headers:{accept:'text/html'}}),env);
 assert.equal(denied.status,303);assert.equal(denied.headers.get('location'),'/account#desk');
 await test('/open-world','/open-world.html');
 await test('/world63-assets/city2d.js','/city2d.js');
 assert.equal(env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(actor.id).deposit,100);
}finally{env.db.close()}
