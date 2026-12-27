// Starts only a disposably isolated loopback fixture. No database file, proxy,
// production binding, cloud preview, or credentials are accepted.
import {createServer} from 'node:http';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const build=fileURLToPath(new URL('./build-city2d-worker.py',import.meta.url));
const module=new URL('../development/society/world63-play-fixture.mjs',import.meta.url);
if(process.env.CITY_NATIONAL!=='1')throw Error('Run with CITY_NATIONAL=1');
const code=execFileSync('python',[build,'--world63-play-fixture'],{encoding:'utf8',maxBuffer:12_000_000})
 .replace("'./world63-play-fixture.mjs'",JSON.stringify(module.href));
const {default:connect}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
let fixture;
const server=createServer(async(req,res)=>{
 try{
  if(req.headers.host!==new URL(origin).host){res.writeHead(404);res.end();return}
  const parts=[];let size=0;
  for await(const chunk of req){
   size+=chunk.length;
   if(size>4096){res.writeHead(413);res.end();return}
   parts.push(chunk)
  }
  const url=new URL(req.url,origin);
  const body=parts.length&&!['GET','HEAD'].includes(req.method)?Buffer.concat(parts):undefined;
  const r=await fixture.fetch(new Request(url,{method:req.method,headers:req.headers,body}));
  res.writeHead(r.status,Object.fromEntries(r.headers));
  res.end(Buffer.from(await r.arrayBuffer()))
 }catch{res.writeHead(500);res.end('Isolated fixture failed')}
});
await new Promise((ok,no)=>server.once('error',no).listen(0,'127.0.0.1',ok));
const origin='http://127.0.0.1:'+server.address().port;
fixture=connect({origin,paused:process.env.WORLD63_FIXTURE_PAUSED==='1',linked:process.env.SOCIETY_LINKED==='isolated'});
console.log(origin+'/fixture-login');
if(process.send)process.send({port:server.address().port});
let stopping=false;
function stop(){
 if(stopping)return;stopping=true;
 server.close(()=>fixture.close());server.closeAllConnections()
}
process.once('SIGTERM',stop);
process.once('SIGINT',stop);
if(process.send)process.once('disconnect',stop);
else if(process.env.SOCIETY_LINKED==='isolated'){
 const timer=setTimeout(stop,15*60*1000).unref();
 server.on('request',()=>timer.refresh())
}
