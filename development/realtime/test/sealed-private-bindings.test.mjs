import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../src/'+p+'.mjs',import.meta.url),'utf8');
const modules=Object.fromEntries(['protocol','access','region','gateway','worker','owner-bridge','sealed-bindings'].map(p=>[p==='owner-bridge'?'bridge':p==='sealed-bindings'?'sealed':p,read(p)]));
const strip=s=>s.replace(/^import .*?;\s*/gm,'').replace(/\bexport\s+(?=(?:async\s+)?(?:const|function|class))/g,'');
function mod(s,d,n){return new Function(...Object.keys(d),strip(s)+'\nreturn {'+n.join(',')+'};')(...Object.values(d))}
const proto=mod(modules.protocol,{},['VERSION','LEASE_MS','HELLO_MS','MAX_DOWN','generation','parseFrame','validRoom','label','positive','Budget','PATH']);
const access=mod(modules.access,proto,['regionKey','validGrant','basic','inScope','sameActor']);
const region=mod(modules.region,{...proto,...access},['Region']);
const gw=mod(modules.gateway,{...proto,...access},['refuse']);
const NativeResponse=Response;
class DOResponse {constructor(body,options){if(options?.status===101){this.status=101;this.webSocket=options.webSocket;return}return new NativeResponse(body,options)}}
function socketPair(){
 const make=()=>({listeners:{},frames:[],addEventListener(k,f){(this.listeners[k]??=[]).push(f)},accept(){},close(code,reason){this.closed={code,reason}},emit(k,event){for(const f of this.listeners[k]??[])f(event)}});
 const a=make(),b=make();a.send=q=>b.emit('message',{data:q});b.send=q=>a.frames.push(JSON.parse(q));return {0:a,1:b};
}
const wr=mod(modules.worker,{...gw,...region,...access,Response:DOResponse,WebSocketPair:socketPair},['areaClass']);
const b=mod(modules.bridge,{...access,...proto},['ownerLeaseDirectory','createOwnerGrantBridge']);
const {createSealedAreaTransport,createSealedAreaClass,createSealedDirectoryProxy,createSealedDirectoryClass}=mod(modules.sealed,{...wr,...access,...proto,...b},['createSealedAreaTransport','createSealedAreaClass','createSealedDirectoryProxy','createSealedDirectoryClass']);
const bounds={width:12000,minY:0,maxY:12000,metre:24,cell:6144};
const secret='fixture secret only; 32 bytes required';
const areaInstances=new Map(),dirInstances=new Map(),env={XLRT_GRANT_SECRET:secret};
const Area=createSealedAreaClass({bounds}),Dir=createSealedDirectoryClass({bounds});
const db=new DatabaseSync(':memory:');db.exec('CREATE TABLE lease(actor TEXT,k TEXT,v TEXT,PRIMARY KEY(actor,k))');
let tail=Promise.resolve();
function storage(actor){return {transaction:fn=>{const r=tail.then(async()=>{db.exec('BEGIN IMMEDIATE');try{const tx={get:async k=>JSON.parse(db.prepare('SELECT v FROM lease WHERE actor=? AND k=?').get(actor,k)?.v??'null'),put:async(k,v)=>db.prepare('INSERT OR REPLACE INTO lease VALUES(?,?,?)').run(actor,k,JSON.stringify(v))};const v=await fn(tx);db.exec('COMMIT');return v}catch(e){db.exec('ROLLBACK');throw e}});tail=r.catch(()=>{});return r}}}
function namespace(Factory,instances,store=false){return {idFromName:key=>key,get(key){if(!instances.has(key))instances.set(key,new Factory({id:key,...(store?{storage:storage(key)}:{})},env));return {fetch:async(url,options)=>instances.get(key).fetch(new Request(url,options))}}}}
env.XLRT_AREAS=namespace(Area,areaInstances);env.XLRT_DIRECTORY=namespace(Dir,dirInstances,true);
const proxy=createSealedDirectoryProxy(env),rawTransport=createSealedAreaTransport(env);
let sockets=[];
const transport={...rawTransport,open:async(key,p)=>{const r=await rawTransport.open(key,p);if(r.status===101){sockets.push(r.webSocket);r.webSocket.send(JSON.stringify({type:'hello',version:1,last:0}))}return r}};
const opaque='a'.repeat(64),session='b'.repeat(64),role='c'.repeat(64),epoch='d'.repeat(64);
let proof={actorKey:opaque,sessionKey:session,roleKey:role,world:'world63',epoch,life:1,alias:'alias',version:1,x:100,y:100,room:'street',expires:Date.now()+1800,active:true,allowed:true,vehicle:false};
const reader={read:async()=>proof,revokeProof:async()=>({actorKey:opaque,sessionKey:session})};
const bridge=b.createOwnerGrantBridge({reader,directory:proxy,transport});
const request=new Request('https://game.invalid/api/world/world63/realtime',{headers:{Upgrade:'websocket'}});
const areaKey=access.regionKey(proof,bounds);
const checks=[];
async function check(n,f){try{await f();checks.push({n,pass:true})}catch(e){checks.push({n,pass:false,error:e.message})}}
try{
 await check('sealed real private class owner claim and open',async()=>{const r=await bridge.open(request,env);assert.equal(r.status,101);await new Promise(r=>setTimeout(r,30));assert.equal(sockets[0].frames[0].self.x,100);assert.equal(areaInstances.get(areaKey).inner.area.members.size,1)});
 await check('sealed same-owner confirm invokes actual Region movement',async()=>{proof={...proof,version:2,x:150,expires:Date.now()+1800};assert.equal(await bridge.refresh(request,env),true);await new Promise(r=>setTimeout(r,30));assert.equal(sockets[0].frames.at(-1).self.x,150)});
 await check('stale same-role proof cannot claim newer directory lease',async()=>{const p={...proof,version:1,x:100};assert.equal(await proxy(opaque).claim(p),null);assert.equal(areaInstances.get(areaKey).inner.area.members.get('alias').actor.version,2)});
 await check('tampered or unsigned Area and directory reject',async()=>{const a=areaInstances.get(areaKey),p=a.inner.area.members.get('alias').actor;const response=await env.XLRT_AREAS.get(areaKey).fetch('https://scope.invalid/confirm',{method:'POST',headers:{'Content-Type':'application/json','X-RT-Key':areaKey,'X-RT-At':String(Date.now()),'X-RT-Seal':'0'.repeat(64)},body:JSON.stringify({...p,x:999,version:3})});assert.equal(response.status,403);assert.equal(a.inner.area.members.get('alias').actor.x,150);const d=await env.XLRT_DIRECTORY.get(opaque).fetch('https://directory.invalid/claim',{method:'POST',headers:{'X-RT-Key':opaque},body:JSON.stringify({actorKey:opaque,payload:proof})});assert.equal(d.status,403)});
 await check('new explicit private claim revokes old and increments owner',async()=>{const a=areaInstances.get(areaKey),old=a.inner.area.members.get('alias').actor;assert.equal((await bridge.open(request,env)).status,101);await new Promise(r=>setTimeout(r,30));const now=a.inner.area.members.get('alias').actor;assert.notEqual(old.handle,now.handle);assert.equal(now.owner,old.owner+1);const replay=await rawTransport.open(areaKey,old);assert.equal(replay.status,409)});
 await check('signed revoke before late grant prevents resurrection',async()=>{const a=areaInstances.get(areaKey),old=a.inner.area.members.get('alias').actor;assert.equal(await bridge.revoke(request,env),true);assert.equal(a.inner.area.members.size,0);assert.equal((await rawTransport.open(areaKey,old)).status,409)});
 await check('missing private secret cannot construct transport',async()=>{assert.throws(()=>createSealedAreaTransport({...env,XLRT_GRANT_SECRET:''}))});
}finally{for(const a of areaInstances.values()){a.inner.area?.stop();a.inner.batch.clear();if(a.inner.timer!=null)clearInterval(a.inner.timer)}db.close()}
console.log(JSON.stringify({checks,pass:checks.filter(q=>q.pass).length,nativeSQLite:true,webCrypto:true,actualPrivateAreaSource:true,simulatedWebSocketPair:true}));
if(checks.some(q=>!q.pass))process.exitCode=1;
