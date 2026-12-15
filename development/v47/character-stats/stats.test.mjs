import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {weaveCharacterStats} from './weave.mjs';
import {createCharacterStatsHandler,gameplayStats} from './runtime.mjs';

const root=new URL('../../../',import.meta.url);
const read=path=>readFileSync(new URL(path,root),'utf8');
const migration='database/migrations/character-stats-v1.sql';
const source=read('site/_worker.js'), runtime=read('development/v47/character-stats/runtime.mjs');
const stitched=weaveCharacterStats(source,runtime);
const {default:worker}=await import('data:text/javascript;base64,'+Buffer.from(stitched).toString('base64'));
const now='2026-12-15T11:15:00.000Z';
const future='2099-01-01T00:00:00.000Z';
const token=x=>Buffer.from(x).toString('hex');
const digest=async s=> Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))).toString('hex');
const site='https://xile.test';
const A={fitness:9,agility:7,learning:5,craft:6,social:5,presence:4};
const B={fitness:2,agility:2,learning:7,craft:5,social:10,presence:10};
function request({who,method='GET',origin=site,path='/api/character-stats',payload,headers={}}={}) {
  const h={...headers};
  if(who)h.cookie='__Host-xile_session='+token(who);
  if(method==='POST'){h.origin=origin;h['content-type']??='application/json';}
  return new Request(site+path,{method,headers:h,body:payload===undefined?undefined:typeof payload==='string'?payload:JSON.stringify(payload)});
}
async function fixture({withStats=true}={}) {
  const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');
  for(const path of ['database/schema.sql','database/migrations/public-uid.sql','database/migrations/player-avatars.sql',...(withStats?[migration]:[])])db.exec(read(path));
  const user=db.prepare('INSERT INTO users(id,username,password_salt,password_hash,balance,created_at) VALUES (?,?,?,?,?,?)');
  const add=db.prepare('INSERT INTO sessions(token_hash,user_id,expires_at,created_at) VALUES (?,?,?,?)');
  for(const [who,expires] of [['a',future],['b',future],['expired',now],['no-uid',future]]) {
    user.run(who,'tmp-'+who,'test','test',120,now);
    add.run(await digest(token(who)),who,expires,now);
  }
  db.prepare('DELETE FROM player_uids WHERE user_id=?').run('no-uid');
  const adapter={prepare(sql){return {bind(...args){return {
    first:async()=>db.prepare(sql).get(...args)??null,
    run:async()=>({meta:db.prepare(sql).run(...args)})
  };}};}};
  const env={XILE_DB:adapter,ASSETS:{fetch:async()=>new Response('ASSET',{status:404})}};
  const invoke=options=>worker.fetch(request(options),env,{waitUntil(){}});
  return {db,env,invoke};
}
const save=(who,payload,opts)=>({who,method:'POST',payload,...opts});
const rowCount=db=>db.prepare('SELECT count(*) count FROM xile_character_stats_v1').get().count;

test('candidate routing: real Pages worker routes guests and methods, unrelated routes are retained',async t=>{
  const {db,invoke}=await fixture();t.after(()=>db.close());
  const guest=await invoke();assert.equal(guest.status,401);
  assert.equal(guest.headers.get('cache-control'),'no-store');
  assert.equal((await invoke({method:'DELETE'})).status,405);
  assert.equal((await invoke({path:'/api/avatar',who:'a'})).status,200);
  assert.equal((await invoke({path:'/unrelated'})).status,404);
  assert.equal(rowCount(db),0);
  assert.throws(()=>weaveCharacterStats(stitched,runtime),/ROUTE_EXISTS/);
});
test('initialization is read only; stored profiles reset neither avatar nor balance',async t=>{
  const {db,invoke}=await fixture();t.after(()=>db.close());
  const before=await (await invoke({who:'a'})).json();
  assert.equal(before.revision,0);
  assert.deepEqual(Object.values(before.attributes),[6,6,6,6,6,6]);
  assert.equal(rowCount(db),0);
  const saved=await invoke(save('a',{revision:0,attributes:A}));
  assert.equal(saved.status,200);
  const profile=await saved.json();
  assert.equal(profile.revision,1);
  assert.deepEqual(profile.attributes,A);
  assert.deepEqual(profile.gameplay,gameplayStats(A));
  assert.notEqual(profile.gameplay.staminaCapacity,before.gameplay.staminaCapacity);
  assert.deepEqual(await (await invoke({who:'a'})).json(),profile);
  assert.equal((await (await invoke({who:'b'})).json()).revision,0);
  assert.equal(db.prepare('SELECT balance FROM users WHERE id=?').get('a').balance,120);
  assert.equal(db.prepare('SELECT COUNT(*) count FROM player_avatars').get().count,0);
});
test('strict budget, bounds, request shape and byte limits; no cross-origin write',async t=>{
  const {db,invoke}=await fixture();t.after(()=>db.close());
  for(const payload of [
    {revision:0,attributes:{...A,presence:11}},
    {revision:0,attributes:{...A,presence:2}},
    {revision:0,attributes:{...A,presence:'4'}},
    {revision:0,attributes:{...A,presence:4.5}},
    {revision:0,attributes:{...A,userId:'b'}},
    {revision:0,attributes:A,userId:'b'},
    {revision:-1,attributes:A}, ' '.repeat(2200)
  ]) assert.equal((await invoke(save('a',payload))).status,400);
  assert.equal((await invoke(save('a',{revision:0,attributes:A},{origin:'https://else.test'}))).status,403);
  assert.equal((await invoke(save('a',{revision:0,attributes:A},{headers:{'content-type':'text/plain'}}))).status,400);
  assert.throws(()=>db.prepare("INSERT INTO xile_character_stats_v1 VALUES ('a',10,10,10,10,10,10,1,'now')").run(),/CHECK/);
  assert.equal(rowCount(db),0);
});
test('competing writes and retries: one winning revision, other cannot overwrite',async t=>{
  const {db,invoke}=await fixture();t.after(()=>db.close());
  const answers=await Promise.all([invoke(save('a',{revision:0,attributes:A})),invoke(save('a',{revision:0,attributes:B}))]);
  assert.deepEqual(answers.map(r=>r.status).sort(),[200,409]);
  const saved=await answers.find(r=>r.status===200).json();
  const conflict=await answers.find(r=>r.status===409).json();
  assert.deepEqual(conflict.current,saved);
  const changed=await invoke(save('a',{revision:1,attributes:saved.attributes.fitness===A.fitness?B:A}));
  assert.equal(changed.status,200);
  assert.equal((await changed.json()).revision,2);
  assert.equal((await invoke(save('a',{revision:1,attributes:A}))).status,409);
  assert.equal(rowCount(db),1);
});
test('in-write authorization rechecks expired or removed sessions and rejects a missing UID',async t=>{
  const {db,env,invoke}=await fixture();t.after(()=>db.close());
  const handler=createCharacterStatsHandler({currentUser:async()=>({user:{id:'a'},tokenHash:await digest(token('a'))}),now:()=>new Date(now)});
  db.prepare('UPDATE sessions SET expires_at=? WHERE user_id=?').run(now,'a');
  assert.equal((await handler({request:request(save('a',{revision:0,attributes:A})),env})).status,401);
  assert.equal((await invoke({who:'expired'})).status,401);
  assert.equal((await invoke({who:'no-uid'})).status,404);
  assert.equal((await invoke(save('no-uid',{revision:0,attributes:A}))).status,404);
  assert.equal(rowCount(db),0);
});
test('missing migration fails closed instead of claiming save',async t=>{
  const {db,invoke}=await fixture({withStats:false});t.after(()=>db.close());
  assert.equal((await invoke({who:'a'})).status,503);
  assert.equal((await invoke(save('a',{revision:0,attributes:A}))).status,503);
});

test('Android-sized Chromium: edit, save, reload and confirm the persisted values', {skip:!process.env.CHROMIUM_BIN, timeout:30000}, async t=>{
  const {createServer}=await import('node:http');
  const {spawn}=await import('node:child_process');
  const {mkdtempSync,rmSync}=await import('node:fs');
  const {tmpdir}=await import('node:os');
  const {once}=await import('node:events');
  const {db,env}=await fixture();
  const shell=`<!doctype html><html lang="zh"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <script type="module" src="/character-stats-widget.mjs"></script><main><section data-xile-character-stats></section></main></html>`;
  const files={'/character-stats-widget.mjs':'text/javascript','/character-stats-widget.css':'text/css'};
  const server=createServer(async(req,res)=>{
    if(req.url==='/avatar'){res.writeHead(200,{'content-type':'text/html'});return res.end(shell);}
    const name=new URL(req.url,site).pathname;
    if(Object.hasOwn(files,name)){res.writeHead(200,{'content-type':files[name]});return res.end(read('site'+name));}
    if(name!=='/api/character-stats'){res.writeHead(404);return res.end();}
    const headers={...req.headers,cookie:'__Host-xile_session='+token('a')};
    if(req.method==='POST'&&headers.origin==='http://'+req.headers.host)headers.origin=site;
    const parts=[];for await (const part of req)parts.push(part);
    const body=parts.length?Buffer.concat(parts):undefined;
    const response=await worker.fetch(new Request(site+name,{method:req.method,headers,body}),env,{waitUntil(){}});
    res.writeHead(response.status,Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  });
  server.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(()=>{server.closeAllConnections();server.close();db.close();});
  const profile=mkdtempSync(tmpdir()+'/xile-stats-chrome-');
  const chrome=spawn(process.env.CHROMIUM_BIN,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:['ignore','ignore','pipe']});
  t.after(async()=>{if(chrome.exitCode===null&&chrome.signalCode===null){chrome.kill();await once(chrome,'exit');}rmSync(profile,{recursive:true,force:true});});
  const port=await new Promise((resolve,reject)=>{
    let logs='';chrome.stderr.on('data',chunk=>{
      logs+=chunk.toString();
      const match=logs.match(/DevTools listening on ws:\/\/[^:]+:(\d+)\//);
      if(match)resolve(match[1]);
    });
    chrome.once('error',reject);chrome.once('exit',()=>reject(new Error(logs)));
  });
  const targets=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
  const socket=new WebSocket(targets.find(x=>x.type==='page').webSocketDebuggerUrl);
  t.after(()=>socket.close());
  await once(socket,'open');
  let id=0;
  const pending=new Map();
  socket.addEventListener('message',event=>{
    const data=JSON.parse(event.data);
    if(!pending.has(data.id))return;
    const [resolve,reject]=pending.get(data.id);pending.delete(data.id);
    if(data.error)reject(new Error(JSON.stringify(data.error)));else resolve(data.result);
  });
  const cmd=(method,params={})=>new Promise((resolve,reject)=>{
    const key=++id;pending.set(key,[resolve,reject]);socket.send(JSON.stringify({id:key,method,params}));
  });
  await cmd('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
  const evaluate=async expr=>(await cmd('Runtime.evaluate',{expression:expr,returnByValue:true})).result.value;
  const until=async expr=>{
    const timeout=Date.now()+5000;
    while(Date.now()<timeout){if(await evaluate(expr)) return;await new Promise(r=>setTimeout(r,60));}
    throw new Error('Browser condition not met: '+expr);
  };
  const url='http://127.0.0.1:'+server.address().port+'/avatar';
  await cmd('Page.navigate',{url});
  await until("document.querySelector('input')?.value==='6'");
  await until("document.querySelector('link[data-character-stats-css]')?.sheet!==null");
  await evaluate("(()=>{const a=document.querySelectorAll('input');a[0].value='7';a[0].dispatchEvent(new Event('input'));})()");
  assert.equal(await evaluate("document.querySelector('button[type=submit]').disabled"),true);
  await evaluate("(()=>{const a=document.querySelectorAll('input');a[1].value='5';a[1].dispatchEvent(new Event('input'));document.querySelector('button[type=submit]').click();})()");
  await until("document.querySelector('[role=status]')?.textContent==='已保存角色数值。'");
  assert.equal(await evaluate('document.documentElement.scrollWidth===innerWidth&&innerWidth===390'),true);
  await cmd('Page.reload',{ignoreCache:true});
  await until("document.querySelector('input')?.value==='7'&&document.querySelector('[role=status]')?.textContent==='已读取保存的数值。'");
  assert.equal(db.prepare('SELECT fitness,agility,revision FROM xile_character_stats_v1 WHERE user_id=?').get('a').revision,1);
});
