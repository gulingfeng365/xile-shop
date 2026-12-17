// Isolated browser harness. Never accepts an external URL, fixture or database.
import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from 'node:net';
import {once} from 'node:events';
import {setTimeout} from 'node:timers/promises';
import {sandbox,guest} from '../development/society/preview.mjs';
import {processWorld} from '../development/society/worker.mjs';
import {readState,writeState} from '../development/society/storage.mjs';

const folder=await mkdtemp(join(tmpdir(),'xile-lineage-browser-'));
const file=join(folder,'browser.sqlite');
let preview,browser;
async function stop(child){
 if(!child||child.exitCode!==null||child.signalCode!==null)return;
 child.kill();
 await once(child,'exit');
}
process.once('SIGTERM',()=>{browser?.kill();preview?.kill();});
try{
 const fixture=sandbox(file);
 let a,b;
 try{
  a=await guest(fixture.db,1250);b=await guest(fixture.db,888);
  await processWorld(fixture,a.id,{type:'avatar',request:'preview-lineage-setup',age:29,height:177,gender:'男',build:1,hair:0,outfit:1});
  const before=await readState(fixture.XILE_DB),s=before.state,p=s.people[a.id],version=before.version+1;
  p.incident={number:111,stage:'dead',detail:'这位角色的人生已结束。',start:s.now};
  p.health=0;p.bag[6]=3;
  await fixture.XILE_DB.batch([
   fixture.XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind('','lineage-browser-fixture','fixture',0,version,s.now),
   ...writeState(fixture.XILE_DB,s,version,before.previous)
  ]);
 }finally{fixture.db.close()}
 const sock=createServer().listen(0,'127.0.0.1');
 await once(sock,'listening');
 const {port}=sock.address();
 await new Promise((resolve,reject)=>sock.close(e=>e?reject(e):resolve()));
 const base='http://127.0.0.1:'+port;
 preview=spawn(process.execPath,['development/society/preview.mjs'],{stdio:'inherit',
  env:{...process.env,CITY_NATIONAL:'0',SOCIETY_WORLD_EVENTS:'isolated',TRIAL_DB:file,PORT:String(port)}});
 let ready=false;
 for(let tries=0;tries<80&&!ready;tries++){
  if(preview.exitCode!=null)throw Error('The temporary preview closed.');
  try{ready=(await fetch(base+'/life',{signal:AbortSignal.timeout(800)})).ok}catch{}
  if(!ready)await setTimeout(100);
 }
 if(!ready)throw Error('The temporary preview did not start.');
 browser=spawn('python',['tools/test-city2d-lineage.py'],{stdio:'inherit',
  env:{...process.env,CITY_URL:base,TRIAL_LINEAGE_OWNER:a.token,TRIAL_LINEAGE_OTHER:b.token}});
 const [code]=await once(browser,'exit');
 process.exitCode=code??1;
}finally{
 await stop(browser);await stop(preview);await rm(folder,{recursive:true,force:true});
}
