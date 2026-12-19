import {DatabaseSync} from 'node:sqlite';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import worker,{hash,processWorld} from './worker.mjs';
import {openCleanerLobbyPreview} from '../../tools/cleaner-lobby-preview-controller.mjs';
import {createManagedCleanerDayjob,cleanerDayjobPath} from '../../tools/managed-cleaner-dayjob.mjs';
import {shiftMs} from '../../site/city2d-jobs.js';
import {openManagedStreetCleanup,streetCleanupPath} from '../../tools/cleaner-public-street-preview.mjs';
const read=name=>readFileSync(new URL('../../'+name,import.meta.url),'utf8');
export function sandbox(path=':memory:'){
 const db=new DatabaseSync(path);
 for(const file of ['schema','migrations/youdan-bank','migrations/city2d-society'])db.exec(read('database/'+file+'.sql'));
 db.exec('CREATE TABLE IF NOT EXISTS anchor(start INTEGER PRIMARY KEY); INSERT INTO anchor SELECT '+Date.now()+' WHERE NOT EXISTS(SELECT 1 FROM anchor)');
 const start=db.prepare('SELECT start FROM anchor').get().start;
 return {db,SOCIETY:'sandbox',WORLD_CLOCK:{fetch:()=>Response.json({worldMs:3600000+(Date.now()-start)*50,rate:50})},
 XILE_DB:{prepare(sql){
  const stmt=db.prepare(sql);
  return {bind(...args){return {first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)}),run:()=>stmt.run(...args)}},first:()=>stmt.get(),all:()=>({results:stmt.all()})}
 },batch(stmts){
  db.exec('BEGIN IMMEDIATE');
  try{for(const stmt of stmts)stmt.run();db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}
 }}}
}
export async function guest(db,deposit=2000){
 const id=crypto.randomUUID(),token=crypto.randomUUID();
 db.prepare("INSERT INTO users VALUES(?,?,'','',0,'')").run(id,id);
 db.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01','')").run(await hash(token),id);
 db.prepare("INSERT INTO bank_accounts VALUES(?,?,?,0,'')").run(id,deposit,id);
 return {token,id}
}
if(import.meta.main){
 const cleanerPreview=openCleanerLobbyPreview(process.env,typeof process.send==='function');
 if(cleanerPreview)process.on('message',message=>{
  const result=cleanerPreview.drive(message);
  if(result)process.send({type:'cleaner-lobby-preview-result',requestId:message.requestId,result});
 });
 const managedCleaner=process.env.TRIAL_CLEANER_DAYJOB==='isolated';
 if(managedCleaner&&(cleanerPreview||process.env.TRIAL_DB!==':memory:'||process.env.TRIAL_MANAGED!=='1'||process.env.CITY_NATIONAL!=='1'))
  throw Error('Cleaner dayjob requires a separate managed national memory-only preview');
 const managedStreet=process.env.TRIAL_PUBLIC_STREET_CLEANUP==='managed-memory-v1';
 if(managedStreet&&(cleanerPreview||managedCleaner||process.env.TRIAL_DB!==':memory:'||
    process.env.TRIAL_MANAGED!=='1'||process.env.CITY_NATIONAL!=='1'||typeof process.send!=='function'))
  throw Error('Street cleanup requires its own parent-controlled memory-only preview');
 const env=sandbox(process.env.TRIAL_DB||(process.env.CITY_NATIONAL==='1'?'/tmp/xile-nation.sqlite':'/tmp/xile-society.sqlite'));
 const streetCleanup=openManagedStreetCleanup(env,process.env,typeof process.send==='function');
 if(streetCleanup)process.on('message',message=>{
  const result=streetCleanup.drive(message);
  if(result)process.send({type:'street-cleanup-supervision-result',requestId:message.requestId,result});
 });
 const clockStart=Date.now();
 if(managedCleaner){
  env.WORLD63_DUAL_PHASE='isolated-v1';
  env.WORLD_CLOCK={fetch:()=>{const motionMs=Date.now()-clockStart;
   return Response.json({worldMs:shiftMs*1000+Math.floor(motionMs*1.5),motionMs,paused:false,
    rate:1.5,revision:1,protocol:'world63-dual-phase-v1'})}};
 }
 const cleanerDayjob=managedCleaner?createManagedCleanerDayjob(env,{database:process.env.TRIAL_DB,managed:true,
  receiptReview:process.env.TRIAL_CLEANER_RECEIPT==='read-only'}):null;
 if(process.env.SOCIETY_OFFICIAL_BACKPACK==='isolated'){
  env.SOCIETY_OFFICIAL_BACKPACK='isolated';
  for(const path of ['nutrition','practice-rounds'])env.db.exec(read('database/migrations/'+path+'.sql'));
 }
 const officialSkuFixture=process.env.TRIAL_OFFICIAL_SKU_FIXTURE==='1';
 if(officialSkuFixture&&(process.env.TRIAL_DB!==':memory:'||process.env.TRIAL_MANAGED!=='1'||
    env.SOCIETY_OFFICIAL_BACKPACK!=='isolated'))throw Error('Official inventory fixture requires a managed memory-only preview');
 if(process.env.SOCIETY_CULTURE==='isolated')env.SOCIETY_CULTURE='isolated';
 if(process.env.SOCIETY_FARM==='isolated')env.SOCIETY_FARM='isolated';
 if(process.env.SOCIETY_WORLD_EVENTS==='isolated'){
  env.SOCIETY_WORLD_EVENTS='isolated';
  if(process.env.SOCIETY_WORLD_EVENT_ARCHIVE==='auto-isolated')env.SOCIETY_WORLD_EVENT_ARCHIVE='auto-isolated';
 }
 if(!cleanerDayjob)setInterval(()=>processWorld(env).catch(console.error),30000);
 const server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost');
  let file=url.pathname.slice(1)||(process.env.CITY_NATIONAL==='1'?'index':'life');
  const cleanerPath=url.pathname===cleanerDayjobPath,streetPath=url.pathname===streetCleanupPath;
  if(streetPath&&!streetCleanup){res.writeHead(404);res.end();return}
  if(cleanerPath&&!cleanerDayjob){res.writeHead(404);res.end();return}
  if(streetPath||cleanerPath||['api/world/society','api/world/society/presence','api/world/society/official-backpack'].includes(file)){
   const chunks=[];for await(const chunk of req)chunks.push(chunk);
   // The private Cloud portal terminates TLS upstream.
   const forwarded=req.headers['x-forwarded-host']||req.headers.host;
   const origin=req.headers['sec-fetch-site']==='same-origin'&&/^https:\/\/[a-z0-9-]+\.preview\.chatgpt\.site$/.test(req.headers.origin)
    ?req.headers.origin:(req.headers['x-forwarded-proto']==='https'?'https':'http')+'://'+forwarded;
   const request=new Request(origin+url.pathname+url.search,{method:req.method,headers:req.headers,
    body:req.method==='POST'?Buffer.concat(chunks):undefined});
   const response=streetPath?await streetCleanup.fetch(request):cleanerPath?await cleanerDayjob.fetch(request):await worker.fetch(request,env);
   const headers=Object.fromEntries(response.headers);
   if((cleanerPreview||cleanerDayjob)&&file==='api/world/society'&&req.method==='GET'&&response.ok){
    const state=await response.json();
    if(state?.me)state.cleanerLobbyTrial=cleanerDayjob?(await cleanerDayjob.view(request))?.marker:cleanerPreview.state();
    delete headers['content-length'];
    res.writeHead(response.status,headers);res.end(JSON.stringify(state));return
   }
   res.writeHead(response.status,headers);res.end(await response.text());return
  }
  if(file==='open-world/')file='open-world';
  if(file==='map')file='index';
  if(['index','open-world','life','city2d','phone'].includes(file))file+='.html';
  if(!/^(index|district-map|site-nav|assembly-notice|cart-badge|city-hall|street-return|open-world|life|city2d(-[a-z]+)*|city-lab-engine|phone(-embed)?|immersion-overlay|neighbors)\.(html|css|js|mjs)$/.test(file)){res.writeHead(404);res.end();return}
  if(['open-world.html','city2d.html'].includes(file)&&!req.headers.cookie?.includes('trial_id=')){
   const {token,id}=await guest(env.db,Number(process.env.TRIAL_DEPOSIT||2000));
   if(cleanerDayjob)await cleanerDayjob.initializeGuest(id);
   if(streetCleanup?.registerGuest(id))process.send({type:'street-cleanup-preview-guest',actor:id});
   if(officialSkuFixture){
    const oid='official-sku-fixture-'+id;
    env.db.prepare('INSERT INTO orders(id,user_id,request_id,total,created_at) VALUES(?,?,?,?,?)')
     .run(oid,id,'fixture',18,'2000-01-01T00:00:00Z');
    env.db.prepare('INSERT INTO order_items(id,order_id,product_id,product_name,unit_price,quantity,subtotal) VALUES(?,?,?,?,?,?,?)')
     .run(oid+'-sku',oid,'red-fuji-apples','红富士苹果',6,3,18);
   }
   res.setHeader('Set-Cookie','trial_id='+token+'; HttpOnly; SameSite=Lax; Path=/')
  }
  try{const data=read('site/'+file);
   res.setHeader('Content-Type',({'html':'text/html',css:'text/css'}[file.split('.').pop()]||'text/javascript')+'; charset=utf-8');
   const nationalEntry=file==='open-world.html'&&process.env.CITY_NATIONAL==='1';
   const content=nationalEntry?data.replace('<html ','<html data-nation="63" '):data;
   if(nationalEntry&&streetCleanup){res.end(content.replace(/<body(?=[\s>])/,'<body data-cleaner-street-memory-preview'));return}
   res.end(nationalEntry&&(cleanerPreview||cleanerDayjob)?content.replace(/<body(?=[\s>])/,
    cleanerDayjob?'<body data-cleaner-lobby-memory-preview data-cleaner-dayjob-memory-preview':'<body data-cleaner-lobby-memory-preview'):content)
  }catch{res.writeHead(404);res.end()}
 }).listen(Number(process.env.PORT||3000),'127.0.0.1')
 if(process.env.TRIAL_DB===':memory:'){
  if(process.send && process.env.TRIAL_MANAGED==='1'){
   // IPC closes even if the test runner itself is killed.
   process.once('disconnect',()=>process.exit(0));
   server.once('listening',()=>process.send({port:server.address().port}));
  }else{
   const seconds=Number(process.env.TRIAL_IDLE_SECONDS??900);
   if(!Number.isInteger(seconds)||seconds<1||seconds>2147483)throw Error('Invalid TRIAL_IDLE_SECONDS');
   const timer=setTimeout(()=>{
    console.info('Idle in-memory preview stopped',server.address().port);
    process.exit(0);
   },seconds*1000);
   server.on('request',()=>timer.refresh());
  }
 }
}
