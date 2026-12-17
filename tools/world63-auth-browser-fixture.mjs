// Local only: run generated namespaced output with a frozen prepared test account.
import {createServer} from 'node:http';
import {execFileSync} from 'node:child_process';
import {sandbox,guest} from '../development/society/preview.mjs';
import {create,act} from '../development/society/model.mjs';

if(process.env.CITY_NATIONAL!=='1')throw Error('Run with CITY_NATIONAL=1');
const code=execFileSync('python',['tools/build-city2d-worker.py','--world63-auth-readonly'],{encoding:'utf8'})
 .replace("'./world63-auth-entry.mjs'",JSON.stringify(new URL('../development/society/world63-auth-entry.mjs',import.meta.url).href));
const {default:app}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const {db,XILE_DB}=sandbox();
const {id,token}=await guest(db,1982);
const fresh=await guest(db,0);
db.prepare('DELETE FROM bank_accounts WHERE user_id=?').run(fresh.id);
const time=1802479753842;
const sample={ok:true,worldMs:time,rate:0,paused:true,revision:1,offsetMinutes:480,
  calendar:{revision:'fixture-1995',displayInstantMs:788889600000,localIso:'1995-01-01T00:00:00.000+08:00'}};
const state=create(time);
act(state,id,{type:'shop',firm:6,price:18});
db.prepare('INSERT INTO society_world VALUES(1,7,?)').run(JSON.stringify(state));
let protocolWrites=0,transportGets=0;
const world={SOCIETY:'enabled',XILE_DB,WORLD_CLOCK:{fetch:r=>{
 if(new URL(r.url).pathname!=='/api/world/clock')throw Error('Unexpected clock binding request');
 return Response.json(sample)
}}};
globalThis.fetch=()=>{throw Error('No external network in browser fixture')};
const server=createServer(async(req,res)=>{
 try{
  const base='http://127.0.0.1:'+server.address().port;
  const url=new URL(req.url,base);
  if(req.method!=='GET'&&req.method!=='HEAD')protocolWrites++;
  let r;
  if(['/fixture-login','/fixture-login-new'].includes(url.pathname)&&req.method==='GET'){
   const cookieValue=url.pathname==='/fixture-login-new'?fresh.token:token;
   r=new Response(null,{status:302,headers:{Location:'/open-world','Set-Cookie':
    '__Host-xile_session='+cookieValue+'; Secure; HttpOnly; SameSite=Lax; Path=/'}});
  } else if(url.pathname==='/api/world/clock'&&req.method==='GET'){
   r=Response.json(sample);
  } else if(url.pathname==='/api/world/transit'&&req.method==='GET'){
   // Stub only on this in-memory route: renderer/namespace smoke, not a ticket-service test.
   transportGets++;
   r=Response.json({ok:true,signedIn:true,station:'bus',worldMs:time,rate:0,clockVerified:true,
    stops:{bus:'银杏路',dh:'东湖花市'},choices:{},history:[],
    active:{id:'fixture-old-ticket',state:'reserved',legs:[
     {from:'bus',to:'dh',line:'D1',departure:time+600000,arrival:time+1200000}
    ]}});
  }else if(url.pathname==='/fixture-evidence'){
   const value=(s)=>db.prepare(s).get().n;
   r=Response.json({protocolWrites,transportGets,balance:value('SELECT deposit n FROM bank_accounts'),
      version:value('SELECT version n FROM society_world'),places:value('SELECT count(*) n FROM society_presence'),
      receipts:value('SELECT count(*) n FROM society_receipts')});
  }else r=await app.fetch(new Request(url,{method:req.method,headers:req.headers}),world);
  res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()));
 }catch(error){console.error(error);res.writeHead(500);res.end('fixture failure')}
}).listen(Number(process.env.PORT||0),'127.0.0.1',()=>console.log(server.address().port));
