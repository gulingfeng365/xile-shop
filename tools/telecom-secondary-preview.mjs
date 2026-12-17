// Test-only browser bridge. No outbound requests, app session, or persistent DB.
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {createFixture} from '../development/freedom/telecom/secondary-sim-fixture.mjs';
const f=await createFixture();
const west=await f.activate('west','huacheng'),east=await f.activate('east','xielian');
const from=west.simCards.find(q=>q.carrierId==='huacheng'),to=east.simCards.find(q=>q.carrierId==='xielian');
f.db.exec("UPDATE xile_telecom_sim_funding_policy SET enabled=1 WHERE carrier_id='huacheng'; UPDATE xile_telecom_sim_sms_policy SET enabled=1 WHERE singleton=1");
await f.success('west','/api/telecom/sim-billing',{simId:from.simId,coins:2,requestId:crypto.randomUUID()});
let drop=true;
const api=new Set(['/api/telecom','/api/telecom/sim-billing','/api/telecom/sim-sms']);
const mime={html:'text/html',css:'text/css',js:'text/javascript',svg:'image/svg+xml'};
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://127.0.0.1').pathname;
  if(api.has(path)){
   const who=(req.headers.cookie??'').split(';').map(x=>x.trim()).find(x=>x.startsWith('xile_synthetic='))?.slice(15);
   let body;
   if(req.method==='POST'){
    const parts=[];let bytes=0;
    for await(const chunk of req){bytes+=chunk.length;if(bytes>5000){res.writeHead(413);res.end();return}parts.push(chunk)}
    body=JSON.parse(Buffer.concat(parts).toString());
   }
   const reply=await f.dispatch(who,path,req.method,body);
   if(drop&&path==='/api/telecom/sim-sms'&&req.method==='POST'&&reply.ok){
    drop=false;res.writeHead(503,{'content-type':'application/json'});res.end('{"error":"simulated lost receipt"}');return;
   }
   res.writeHead(reply.status,Object.fromEntries(reply.headers));res.end(await reply.text());return
  }
  const name=(path==='/'?'/telecom.html':path).slice(1);
  if(!/^[A-Za-z0-9_-]+\.(html|css|js|svg)$/.test(name)){res.writeHead(404);res.end();return}
  const body=readFileSync(new URL('../site/'+name,import.meta.url));
  res.writeHead(200,{'content-type':mime[name.split('.').at(-1)]+'; charset=utf-8'});
  res.end(body)
 }catch{res.writeHead(404);res.end();}
}).listen(0,'127.0.0.1');
server.once('listening',()=>console.log(JSON.stringify({port:server.address().port,from:from.number,to:to.number,fromId:from.simId,toId:to.simId})));
function close(){server.close(()=>{f.db.close();process.exit(0)});}
process.once('SIGTERM',close);process.once('SIGINT',close);
