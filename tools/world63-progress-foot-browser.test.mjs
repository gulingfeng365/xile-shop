import {readFileSync,mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import {spawn} from 'node:child_process';import assert from 'node:assert/strict';import {createServer} from 'node:http';
const main=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8'),fixture=readFileSync(new URL('./world63-progress-foot-browser-fixture.mjs',import.meta.url),'utf8');const a=main.indexOf('const footEscapeQueue=createProgressFootQueue()'),z=main.indexOf('function updateBridgeApproach',a);assert.ok(a>=0&&z>a&&fixture.includes(main.slice(a,z)),'fixture must match exact released navigation function');
const folder=mkdtempSync(join(tmpdir(),'longwalk-r560-'));
// Serve the unmodified fixture as a module on an ephemeral loopback origin.
// This works in Chromium installations where file navigation is unavailable.
const page='/tools/world63-progress-foot-browser-fixture.html';
const script='/tools/world63-progress-foot-browser-fixture.mjs';
const server=createServer((req,res)=>{
 const path=req.url.split('?')[0];
 if(req.method!=='GET'||(path!==page&&path!==script&&!/^\/site\/[A-Za-z0-9_-]+\.m?js$/.test(path))){
  res.writeHead(404);res.end();return
 }
 try{
  const bytes=readFileSync(new URL('..'+path,import.meta.url));
  res.writeHead(200,{'Content-Type':path===page?'text/html;charset=utf-8':'text/javascript;charset=utf-8',
   'Content-Security-Policy':"default-src 'none'; script-src 'self'; base-uri 'none'",
   'X-Content-Type-Options':'nosniff','Cache-Control':'no-store'});
  res.end(bytes)
 }catch{res.writeHead(404);res.end()}
});
let chrome;const wait=ms=>new Promise(r=>setTimeout(r,ms));try{
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
 const url='http://127.0.0.1:'+server.address().port+page;
 chrome=spawn(process.env.CHROME_BIN??'/tmp/chromium',['--headless','--no-sandbox','--disable-gpu','--no-zygote','--single-process','--disable-dev-shm-usage','--remote-debugging-pipe','--disable-background-networking','--user-data-dir='+join(folder,'profile'),'about:blank'],{stdio:['ignore','ignore','pipe','pipe','pipe']});
 let id=0,buffer='',pending=new Map();chrome.stdio[4].on('data',chunk=>{buffer+=chunk.toString();let at;while((at=buffer.indexOf('\0'))>=0){const s=buffer.slice(0,at);buffer=buffer.slice(at+1);if(!s)continue;const m=JSON.parse(s),p=pending.get(m.id);if(p){pending.delete(m.id);clearTimeout(p.timer);m.error?p.reject(Error(JSON.stringify(m.error))):p.resolve(m.result)}}});chrome.stderr.on('data',()=>{});
 const call=(method,params={},sessionId)=>new Promise((resolve,reject)=>{const key=++id,timer=setTimeout(()=>{pending.delete(key);reject(Error('CDP timeout '+method))},12000);pending.set(key,{resolve,reject,timer});chrome.stdio[3].write(JSON.stringify({id:key,method,params,...(sessionId?{sessionId}:{})})+'\0')});
 const version=await call('Browser.getVersion');console.log(version.product);
 for(const [width,height] of [[1280,800],[390,844]]){
  const target=await call('Target.createTarget',{url:'about:blank'}),attach=await call('Target.attachToTarget',{targetId:target.targetId,flatten:true}),session=attach.sessionId;
  await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<500},session);await call('Page.enable',{},session);await call('Page.navigate',{url:url+(width<500?'?short=1':'')},session);
  let result='';for(let i=0;i<240;i++){await wait(250);const r=await call('Runtime.evaluate',{expression:"document.getElementById('result')?.textContent||''",returnByValue:true},session);result=r.result?.value??'';if(result)break}
  console.log(result);assert.match(result,/^PASS /);const data=JSON.parse(result.slice(5));assert.equal(data.view,width);await call('Target.closeTarget',{targetId:target.targetId});
 }
}finally{
 chrome?.kill('SIGKILL');
 server.closeAllConnections();await new Promise(resolve=>server.close(resolve));
 rmSync(folder,{recursive:true,force:true})
}
