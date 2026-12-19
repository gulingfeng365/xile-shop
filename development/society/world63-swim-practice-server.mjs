import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {createWorld63SwimPracticeHandler} from './world63-swim-practice.mjs';

// Dot-local/test-only launcher. No routing, binding, cookies or production data.
export async function serveWorld63SwimPractice(html,{sessions}={}){
 const handle=createWorld63SwimPracticeHandler({html,sessions});
 let origin;
 const server=createServer(async(req,res)=>{
  try{
   const chunks=[];let bytes=0;
   for await(const chunk of req){
    bytes+=chunk.length;
    if(bytes>256){res.writeHead(413);res.end();return}
    chunks.push(chunk);
   }
   const request=new Request(origin+req.url,{method:req.method,headers:req.headers,
    ...(bytes?{body:Buffer.concat(chunks)}:{})});
   const out=await handle(request);
   res.writeHead(out.status,Object.fromEntries(out.headers));res.end(Buffer.from(await out.arrayBuffer()));
  }catch{res.writeHead(400);res.end()}
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
 origin='http://127.0.0.1:'+server.address().port;
 return {url:origin+'/practice',close:()=>new Promise((resolve,reject)=>server.close(e=>e?reject(e):resolve()))};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
 console.log((await serveWorld63SwimPractice(await readFile(new URL('./world63-swim-practice.html',import.meta.url),'utf8'))).url);
