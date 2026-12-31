import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {createServer,request} from 'node:https';

const root='qa-login.test',a='a.qa-login.test',b='b.qa-login.test';
const hosts=new Map([[root,'main-fixture'],[a,'lane-a-fixture'],[b,'lane-b-fixture']]);
const sessionName='__Host-xile_session',attrs='Secure; HttpOnly; SameSite=Lax; Path=/';
const methodFor=path=>path==='/whoami'?'GET':'POST';

function certificate(){
 const generated=spawnSync('openssl',['req','-x509','-nodes','-newkey','rsa:2048','-days','1','-subj','/CN='+root,
  '-addext','subjectAltName='+Array.from(hosts.keys(),h=>'DNS:'+h).join(','),
  '-keyout','-','-out','-'],{encoding:'utf8'});
 assert.equal(generated.status,0,'a local OpenSSL binary is required');
 const key=generated.stdout.match(/-----BEGIN PRIVATE KEY-----[\s\S]*?-----END PRIVATE KEY-----/)?.[0];
 const cert=generated.stdout.match(/-----BEGIN CERTIFICATE-----[\s\S]*?-----END CERTIFICATE-----/)?.[0];
 assert.ok(key&&cert,'ephemeral TLS material not generated');
 return {key,cert};
}
function fixture(tls){
 const sessions=new Map(Array.from(hosts.keys(),h=>[h,new Set()]));
 return createServer(tls,(req,res)=>{
  const host=req.headers.host,known=hosts.has(host),path=req.url;
  if(!known||req.method!==methodFor(path)||!['/login','/logout','/whoami'].includes(path)){
   res.writeHead(404).end();return;
  }
  const tokens=sessions.get(host);
  if(path==='/login'){
   const token=randomUUID();tokens.add(token);
   res.writeHead(204,{'Set-Cookie':sessionName+'='+token+'; '+attrs}).end();return;
  }
  const token=req.headers.cookie?.split('; ').find(x=>x.startsWith(sessionName+'='))?.slice(sessionName.length+1);
  if(path==='/logout'){
   tokens.delete(token);
   res.writeHead(204,{'Set-Cookie':sessionName+'=; Max-Age=0; '+attrs}).end();return;
  }
  const authenticated=tokens.has(token);
  res.writeHead(authenticated?200:401,{'Content-Type':'application/json','Cache-Control':'no-store'});
  res.end(JSON.stringify({actor:authenticated?hosts.get(host):null}));
 });
}

test('three hosts with one local HTTPS cookie jar stay independent across refresh and logout',async()=>{
 const tls=certificate(),server=fixture(tls);
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
 const jar=new Map();
 const hit=(host,path)=>new Promise((resolve,reject)=>{
  // Node does not implement browser cookies. This fixture explicitly models
  // one shared host-only jar; use real Chromium for browser acceptance.
  const issued=jar.get(host);
  const req=request({host:'127.0.0.1',port:server.address().port,servername:host,path,
   ca:tls.cert,method:methodFor(path),headers:{Host:host,...(issued?{Cookie:issued}:{})}},res=>{
   const chunks=[];res.on('data',chunk=>chunks.push(chunk));res.on('end',()=>resolve({
    status:res.statusCode,set:res.headers['set-cookie']?.[0],body:Buffer.concat(chunks).toString('utf8')}));
  });req.on('error',reject);req.end();
 });
 const apply=(host,raw)=>{
  assert.ok(raw);assert.match(raw,/(?:^|; )Secure(?:;|$)/);
  assert.match(raw,/(?:^|; )HttpOnly(?:;|$)/);
  assert.match(raw,/(?:^|; )Path=\/(?:;|$)/);
  assert.doesNotMatch(raw,/(?:^|;)\s*Domain=/i);
  if(raw.includes('Max-Age=0'))jar.delete(host);else jar.set(host,raw.split(';')[0]);
 };
 const login=async host=>{const r=await hit(host,'/login');assert.equal(r.status,204);apply(host,r.set)};
 const actor=async host=>{const r=await hit(host,'/whoami');const value=JSON.parse(r.body).actor;assert.equal(r.status,value===null?401:200);return value};
 try{
  await login(root);
  await login(a);
  assert.equal(await actor(a),hosts.get(a));assert.equal(await actor(b),null);assert.equal(await actor(root),hosts.get(root));
  await login(b);
  for(const host of hosts.keys())assert.equal(await actor(host),hosts.get(host));
  const out=await hit(a,'/logout');assert.equal(out.status,204);apply(a,out.set);
  assert.equal(await actor(a),null);assert.equal(await actor(b),hosts.get(b));assert.equal(await actor(root),hosts.get(root));
 }finally{
  server.closeAllConnections();await new Promise(r=>server.close(r));
 }
});
