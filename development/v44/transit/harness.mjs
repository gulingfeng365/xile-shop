import {createRequire} from 'node:module';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join,dirname} from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
const dir=dirname(fileURLToPath(import.meta.url)),read=name=>readFileSync(join(dir,name),'utf8');
const require=createRequire(import.meta.url);
let mfPkg;
try{mfPkg=require('miniflare')}catch{mfPkg=require('../../v40/budget/harness/node_modules/miniflare')}
const {Miniflare,convertV4MiniflareOptions}=mfPkg;
const base='https://transit.test', endpoint='/api/world/transit';
const helpers=read('fixtures/common.js');
export const ms=(h=7,m=50)=>1797177600000+(h*60+m)*60000;
export const sql=read('transit.sql');
function splitSQL(text){
  const out=[];let query='';
  for(const raw of text.split('\n')){
    const line=raw.trim();if(!line||line.startsWith('--'))continue;
    query+=line+'\n';
    if(line.endsWith(';')&&(!/^CREATE TRIGGER/i.test(query)||line==='END;')){out.push(query);query=''}
  }
  if(query)throw Error(query);return out;
}
export const install=async(db,text=sql)=>db.batch(splitSQL(text).map(q=>db.prepare(q)));
export async function harness(liveClock=false){
  const tmp=mkdtempSync(join(dir,'transit-test-'));
  const tokens=Array.from({length:16},()=>randomUUID());
  const clock=liveClock?read('fixtures/clock-worker.js'):"async function worldNowMs(db){return (await db.prepare('SELECT world_ms FROM xile_world_now').first()).world_ms}";
  const code='const __name=f=>f;\n'+helpers+'\n'+clock+'\n'+read('worker-transit.js')+
    '\nexport default {fetch(request,env){return new URL(request.url).pathname==="'+endpoint+'"?worldTransit(request,env):new Response(null,{status:404})}}';
  let mf,account,world;
  async function start(){
    const conf=convertV4MiniflareOptions({cf:false,host:'127.0.0.1',port:0,workers:[{name:'xile-local-transit',compatibilityDate:'2026-12-12',modulesRoot:dir,
      d1Databases:['XILE_DB','XILE_WORLD_DB'],modules:[{type:'ESModule',path:join(dir,'fixture.mjs'),contents:code}],outboundService:()=>new Response('isolated',{status:503})}]});
    mf=new Miniflare({...conf,resourcePersistencePath:tmp});
    account=await mf.getD1Database('XILE_DB');world=await mf.getD1Database('XILE_WORLD_DB');
  }
  await start();
  try{
    await account.prepare('CREATE TABLE users(id TEXT PRIMARY KEY,username TEXT,balance INTEGER)').run();
    await account.prepare('CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at TEXT)').run();
    await account.batch(tokens.flatMap((t,i)=>[
      account.prepare('INSERT INTO users VALUES(?,?,?)').bind('user-'+i,'qa'+i,100),
      account.prepare('INSERT INTO sessions VALUES(?,?,?)').bind(createHash('sha256').update(t).digest('hex'),'user-'+i,i===15?'2000-01-01':'2100-01-01')
    ]));
    if(liveClock)await install(world,read('fixtures/world-clock.sql'));
    else{
      await world.prepare('CREATE TABLE xile_world_now(world_ms INTEGER,rate INTEGER DEFAULT 50)').run();
      await world.prepare('INSERT INTO xile_world_now(world_ms) VALUES(?)').bind(ms()).run();
    }
    await install(world);await install(world);
  }catch(e){await mf.dispose();rmSync(tmp,{force:true,recursive:true});throw e}
  const cookie=i=>'__Host-xile_session='+tokens[i];
  async function ask(i,body,opts={}){
    const method=opts.method??(body===undefined?'GET':'POST');
    const headers={Origin:opts.origin??base,'content-type':opts.type??'application/json'};
    if(i!=null)headers.Cookie=cookie(i);
    const r=await mf.dispatchFetch(base+endpoint+(opts.query??''),{method,headers,body:body===undefined?undefined:typeof body==='string'?body:JSON.stringify(body)});
    const data=await r.json();
    return {status:r.status,data};
  }
  return {ask,dispatch:(url,options)=>mf.dispatchFetch(url,options),get account(){return account},get world(){return world},cookie,
    set:(h,m)=>{if(liveClock)throw Error('live clock');return world.prepare('UPDATE xile_world_now SET world_ms=?').bind(ms(h,m)).run()},
    restart:async()=>{await mf.dispose();await start()},
    close:async()=>{await mf.dispose();rmSync(tmp,{force:true,recursive:true})}};
}
