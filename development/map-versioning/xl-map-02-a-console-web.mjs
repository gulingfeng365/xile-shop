// Isolated loopback UI for the existing candidate controller. No formal routes,
// static site modification, cookies, external URLs or production credentials.
import http from 'node:http';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import fs from 'node:fs';
import {createCandidateConsole} from './xl-map-02-a-console.mjs';
const html=fs.readFileSync(new URL('./xl-map-02-a-console-web.html',import.meta.url),'utf8');
const script=fs.readFileSync(new URL('./xl-map-02-a-console-web-client.mjs',import.meta.url),'utf8');
const shardScript=fs.readFileSync(new URL('./xl-map-02-a-shard-client.mjs',import.meta.url),'utf8');
const css=fs.readFileSync(new URL('./xl-map-02-a-console-web.css',import.meta.url),'utf8');
const baseHeaders={'cache-control':'private, no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer',
 'content-security-policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"};
function eq(a,b){if(typeof a!=='string'||a.length!==b.length)return false;return timingSafeEqual(Buffer.from(a),Buffer.from(b))}
async function boundedJson(req){
 if(req.headers['content-type']!=='application/json')throw Error('JSON required');
 let length=0;const parts=[];for await(const chunk of req){length+=chunk.length;if(length>16384)throw Error('Command too large');parts.push(chunk)}
 return JSON.parse(Buffer.concat(parts).toString('utf8'));
}
export async function startCandidateConsoleWeb({controller,authorize,port=0,token=randomBytes(24).toString('hex'),maxConcurrentSourceReads=8}={}){
 if(typeof controller?.command!=='function'||typeof authorize!=='function'||!Number.isSafeInteger(port)||port<0||port>65535||!/^[a-f0-9]{48}$/.test(token)||!Number.isSafeInteger(maxConcurrentSourceReads)||maxConcurrentSourceReads<1||maxConcurrentSourceReads>32)throw Error('Explicit local console authorization required');
 let origin,activeSourceReads=0;const activeSourceAborts=new Set();
 const server=http.createServer(async(req,res)=>{
   const respond=(status,value,type='application/json; charset=utf-8')=>{
     if(res.destroyed||res.writableEnded)return;
     res.writeHead(status,{...baseHeaders,'content-type':type});
     res.end(type.startsWith('application/json')?JSON.stringify(value):value)
   };
   try{
     if(req.headers.host!==new URL(origin).host||req.headers.origin!==undefined&&req.headers.origin!==origin)return respond(403,{ok:false,error:'Local origin required'});
     const path=req.url;
     if(req.method==='GET'&&path==='/')return respond(200,html,'text/html; charset=utf-8');
     if(req.method==='GET'&&path==='/client.mjs')return respond(200,script,'text/javascript; charset=utf-8');
     if(req.method==='GET'&&path==='/console.css')return respond(200,css,'text/css; charset=utf-8');
     if(req.method==='GET'&&path==='/shard-client.mjs')return respond(200,shardScript,'text/javascript; charset=utf-8');
     const sourceUrl=new URL(path,origin),sourcePin=sourceUrl.pathname==='/api/shard-source-pin',
       footwayRoute=['/shadow-footway-evidence/district','/shadow-footway-evidence/door'].includes(sourceUrl.pathname),
       sourceRoute=footwayRoute||['/shadow-map/manifest','/shadow-map/shard'].includes(sourceUrl.pathname);
     if(req.method==='GET'&&(sourcePin||sourceRoute)){
       if(!eq(req.headers.authorization,'Bearer '+token))return respond(403,{ok:false,error:'Local console token required'});
       if(await authorize(req,{phase:'before-map-source',path:sourceUrl.pathname})!==true)return respond(403,{ok:false,error:'Local source authorization denied'});
       if(sourcePin){
         if(sourceUrl.search||typeof controller.readShardSourcePin!=='function')return respond(404,{ok:false,error:'No selected candidate source'});
         const pin=await controller.readShardSourcePin();if(await authorize(req,{phase:'after-map-source',path:sourceUrl.pathname})!==true)return respond(403,{ok:false,error:'Local source authorization denied'});return respond(200,pin);
       }
       const readSource=footwayRoute?controller.readFootwayEvidenceResponse:controller.readShardClientResponse;
       if(typeof readSource!=='function')return respond(404,{ok:false,error:'No selected candidate source'});
       // Bounded local source reads, no waiting queue and no bypass on
       // conditional requests. A client can explicitly retry after clearing.
       if(activeSourceReads>=maxConcurrentSourceReads)return respond(429,{ok:false,error:'Local source read budget exceeded'});
       activeSourceReads++;
       const abort=new AbortController();activeSourceAborts.add(abort);
       const onAborted=()=>abort.abort(),onClose=()=>{if(!res.writableEnded)abort.abort()};
       req.once('aborted',onAborted);res.once('close',onClose);
       try{
         if(req.aborted||res.destroyed)abort.abort();
         abort.signal.throwIfAborted();
         const beforeScope=await controller.readShardSourcePin();
         const original=await readSource(new Request(sourceUrl,{headers:req.headers['if-none-match']?{'if-none-match':req.headers['if-none-match']}:undefined,signal:abort.signal}));
         abort.signal.throwIfAborted();
         if(await authorize(req,{phase:'after-map-source',path:sourceUrl.pathname})!==true)return respond(403,{ok:false,error:'Local source authorization denied'});
         if(![200,304].includes(original.status))return respond([400,403,404,408,409].includes(original.status)?original.status:422,{ok:false,error:'Original source read rejected'});
         const headers={...baseHeaders};for(const key of ['content-type','cache-control','vary','etag','x-xl-map-source-revision','x-xl-map-manifest-digest']){const value=original.headers.get(key);if(value!==null)headers[key]=value}
         const body=original.status===304?undefined:Buffer.from(await original.arrayBuffer());
         const afterScope=await controller.readShardSourcePin();if(JSON.stringify(beforeScope)!==JSON.stringify(afterScope))return respond(409,{ok:false,error:'Candidate source scope changed'});
         abort.signal.throwIfAborted();if(res.destroyed||res.writableEnded)return;
         res.writeHead(original.status,headers);res.end(body);return;
       }finally{activeSourceReads--;activeSourceAborts.delete(abort);req.removeListener('aborted',onAborted);res.removeListener('close',onClose)}

     }
     if(req.method!=='POST'||path!=='/api/command')return respond(404,{ok:false,error:'No such candidate endpoint'});
     if(!eq(req.headers.authorization,'Bearer '+token))return respond(403,{ok:false,error:'Local console token required'});
     if(await authorize(req,{phase:'before-command'})!==true)return respond(403,{ok:false,error:'Local authorization denied'});
     const envelope=await boundedJson(req);
     if(!envelope||typeof envelope!=='object'||Array.isArray(envelope)||Object.keys(envelope).sort().join('|')!=='command|confirmed'||typeof envelope.confirmed!=='boolean')return respond(400,{ok:false,error:'Invalid command envelope'});
     const action=envelope.command?.action;
     if(['stage','retry','commitRegistryBinding'].includes(action)&&!envelope.confirmed)return respond(403,{ok:false,error:'Explicit temporary stage confirmation required'});
     if(await authorize(req,{phase:'candidate-action',action,confirmed:envelope.confirmed})!==true)return respond(403,{ok:false,error:'Local candidate action denied'});
     const value=await controller.command(envelope.command);
     return respond(200,{ok:true,value});
   }catch(err){
     // Do not reveal arbitrary owner/provider exceptions or private values.
     return respond(422,{ok:false,error:'Candidate command rejected; verify selection, version and permission'});
   }
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve)});
 origin='http://127.0.0.1:'+server.address().port;
 return {origin,token,close:()=>{for(const abort of activeSourceAborts)abort.abort();return new Promise((resolve,reject)=>server.close(e=>e?reject(e):resolve()))}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 if(process.argv.length!==3||process.env.XL_MAP_A_CONSOLE_LOCAL!=='1')throw Error('Use XL_MAP_A_CONSOLE_LOCAL=1 with an explicit disposable provider');
 const provider=await import(pathToFileURL(resolve(process.argv[2])).href),deps=await provider.createLocalCandidateProviders();
 const server=await startCandidateConsoleWeb({controller:createCandidateConsole(deps),authorize:()=>true});
 console.log('Local candidate console: '+server.origin+'\nOne-time session token (paste into local page): '+server.token);
 let closing=false;const close=async()=>{if(closing)return;closing=true;await server.close();await deps.close?.()};
 process.once('SIGINT',close);process.once('SIGTERM',close);
}
