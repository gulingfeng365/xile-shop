import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import {spawn} from 'node:child_process';import assert from 'node:assert/strict';import {fileURLToPath} from 'node:url';
const folder=mkdtempSync(join(tmpdir(),'npc-r576-'));let chrome;const wait=ms=>new Promise(r=>setTimeout(r,ms));
try{
 const path=fileURLToPath(new URL('./browser.html',import.meta.url));
 chrome=spawn(process.env.CHROME_BIN??'/tmp/chromium',['--headless','--no-sandbox','--disable-gpu','--no-zygote','--single-process','--disable-dev-shm-usage','--remote-debugging-pipe','--allow-file-access-from-files','--user-data-dir='+join(folder,'profile'),'about:blank'],{stdio:['ignore','ignore','pipe','pipe','pipe']});
 let id=0,buffer='',pending=new Map();chrome.stdio[4].on('data',chunk=>{buffer+=chunk.toString();let at;while((at=buffer.indexOf('\0'))>=0){const s=buffer.slice(0,at);buffer=buffer.slice(at+1);if(!s)continue;const m=JSON.parse(s),p=pending.get(m.id);if(p){pending.delete(m.id);clearTimeout(p.timer);m.error?p.reject(Error(JSON.stringify(m.error))):p.resolve(m.result)}}});chrome.stderr.on('data',()=>{});
 const call=(method,params={},sessionId)=>new Promise((resolve,reject)=>{const key=++id,timer=setTimeout(()=>{pending.delete(key);reject(Error('CDP timeout '+method))},20000);pending.set(key,{resolve,reject,timer});chrome.stdio[3].write(JSON.stringify({id:key,method,params,...(sessionId?{sessionId}:{})})+'\0')});
 const version=await call('Browser.getVersion');console.log(version.product);let results=[];
 for(const mode of ['base','candidate'])for(const [width,height] of [[1280,800],[390,844]]){
  const target=await call('Target.createTarget',{url:'about:blank'}),attach=await call('Target.attachToTarget',{targetId:target.targetId,flatten:true}),session=attach.sessionId;
  await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<500},session);await call('Page.enable',{},session);await call('Page.navigate',{url:'file://'+path+'?mode='+mode},session);
  let result='';for(let i=0;i<240;i++){await wait(250);const r=await call('Runtime.evaluate',{expression:"document.getElementById('result')?.textContent||''",returnByValue:true},session);result=r.result?.value??'';if(result)break}
  console.log(result);assert.match(result,/^PASS /);const data=JSON.parse(result.slice(5));assert.equal(data.width,width);results.push(data);
  const shot=await call('Page.captureScreenshot',{format:'png'},session);writeFileSync('npc-'+mode+'-'+width+'.png',Buffer.from(shot.data,'base64'));await call('Target.closeTarget',{targetId:target.targetId});
 }
 assert.ok(results.filter(x=>x.mode==='candidate').every(x=>x.results.some(r=>r.hour===21&&r.model>0)));writeFileSync('browser-result.json',JSON.stringify({chrome:version.product,results},null,2));
}finally{chrome?.kill('SIGKILL');rmSync(folder,{recursive:true,force:true})}
