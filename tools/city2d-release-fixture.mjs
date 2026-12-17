// Run the generated Worker in an isolated process with a synthetic 50x clock,
// a local fixture account and an in-memory bank. No production bindings.
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {sandbox,guest} from '../development/society/preview.mjs';

const env=sandbox();
env.SOCIETY='enabled';
const base='http://127.0.0.1:'+Number(process.env.PORT);
const life=readFileSync('site/life.html');
const candidate=process.env.RELEASE_NATIONAL_CANDIDATE==='1';
if(candidate&&process.env.CITY_NATIONAL!=='1')throw Error('Candidate must match the isolated authority map mode');
const source=execFileSync('python',['tools/build-city2d-worker.py','--integrated',
 ...(candidate?['--national-route-candidate']:[])],{encoding:'utf8'});
const entry=new URL('../development/society/entry.mjs',import.meta.url).href;
// Never let the local fixture fall through to the network.
globalThis.fetch=async()=>new Response('Current walking map',{status:200,headers:{'X-Fixture-Origin':'existing'}});
const {default:app}=await import('data:text/javascript;base64,'+Buffer.from(source.replace("'./entry.mjs'",JSON.stringify(entry))).toString('base64'));
createServer(async(req,res)=>{
 const url=new URL(req.url,base);
 if(url.pathname==='/life'){
  const newGuest=!req.headers.cookie?.split(/; */).some(v=>v.startsWith('__Host-xile_session='));
  const token=newGuest?(await guest(env.db)).token:null;
  res.writeHead(200,{'Content-Type':'text/html;charset=utf-8',
   ...(token?{'Set-Cookie':'__Host-xile_session='+token+'; Secure; HttpOnly; SameSite=Lax; Path=/'}:{})});
  res.end(life);return
 }
 const chunks=[];for await(const chunk of req)chunks.push(chunk);
 const response=await app.fetch(new Request(base+url.pathname+url.search,{method:req.method,headers:req.headers,
  body:req.method==='POST'?Buffer.concat(chunks):undefined}),env);
 res.writeHead(response.status,Object.fromEntries(response.headers));
 res.end(Buffer.from(await response.arrayBuffer()))
}).listen(Number(process.env.PORT),'127.0.0.1')
