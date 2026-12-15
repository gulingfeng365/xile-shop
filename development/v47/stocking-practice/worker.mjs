import {buildFromRecord,createPractice,play,view} from './model.mjs';
import {html,script,css,cast} from './assets.mjs';
const api='/api/game/stocking-practice',page='/stocking-practice';
const reply=(body,status=200,more={})=>Response.json(body,{status,headers:{'cache-control':'private, no-store',vary:'Cookie','x-content-type-options':'nosniff','x-xile-stocking-practice':'1',...more}});
const error=(code,status)=>reply({error:code},status);
const find='SELECT revision,state_json FROM xile_stocking_practice_v1 WHERE user_id=?';
const hasSession='EXISTS (SELECT 1 FROM sessions WHERE user_id=? AND token_hash=? AND expires_at>?)';
const hasProfile='EXISTS (SELECT 1 FROM player_uids WHERE user_id=?)';
const statSelect=`SELECT COALESCE(s.revision,0) revision,COALESCE(s.fitness,6) fitness,
 COALESCE(s.agility,6) agility,COALESCE(s.craft,6) craft,COALESCE(s.learning,6) learning,
 COALESCE(s.social,6) social,COALESCE(s.presence,6) presence
 FROM player_uids p LEFT JOIN xile_character_stats_v1 s ON p.user_id=s.user_id WHERE p.user_id=?`;
function validCmd(c) {
 if(!c||!Number.isSafeInteger(c.revision)||c.revision<0||c.revision>=2**31||typeof c.action!=='string')return false;
 if(c.action==='rest'||c.action==='start')return Object.keys(c).length===2;
 return c.action==='sort'&&Object.keys(c).length===3&&['produce','pantry','household'].includes(c.department);
}
async function body(req){
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type')??'')||!req.body)return null;
 const reader=req.body.getReader(), decoder=new TextDecoder('utf-8',{fatal:true});
 let n=0,t='';
 try{while(true){const {value,done}=await reader.read();if(done)break;n+=value.byteLength;if(n>1024){await reader.cancel();return null;}t+=decoder.decode(value,{stream:true});}return JSON.parse(t+decoder.decode());}
 catch{return null;}finally{reader.releaseLock();}
}
async function auth(req,db,now){
 const token=(req.headers.get('cookie')??'').split(';').map(x=>x.trim()).find(x=>x.startsWith('__Host-xile_session='))?.slice('__Host-xile_session='.length);
 if(!token||token.length>256)return null;
 const raw=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));
 const hash=Array.from(new Uint8Array(raw),n=>n.toString(16).padStart(2,'0')).join('');
 const row=await db.prepare('SELECT s.user_id AS id FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?').bind(hash,now).first();
 return typeof row?.id==='string'?{id:row.id,hash}:null;
}
function stateFromRow(row){return row?JSON.parse(row.state_json):null;}
async function handle(req,env){
 if(!['GET','POST'].includes(req.method))return reply({error:'METHOD'},405,{allow:'GET, POST'});
 if(req.method==='POST'&&req.headers.get('origin')!==new URL(req.url).origin)return error('ORIGIN',403);
 if(new URL(req.url).search)return error('BAD_QUERY',400);
 try{
  const db=env.XILE_DB, session=await auth(req,db,new Date().toISOString());
  if(!session)return error('LOGIN',401);
  const row=await db.prepare(find).bind(session.id).first(), state=stateFromRow(row), revision=row?.revision??0;
  if(req.method==='GET'){
   if(!await db.prepare('SELECT 1 AS present FROM player_uids WHERE user_id=?').bind(session.id).first())return error('NO_PLAYER',404);
   return reply(view(state,revision));
  }
  const cmd=await body(req);if(!validCmd(cmd))return error('BAD_INPUT',400);
  if(cmd.revision!==revision)return error('STALE',409);
  let next;
  if(cmd.action==='start'){
   if(state&&!view(state,revision).finished)return error('ALREADY_STARTED',409);
   const stats=await db.prepare(statSelect).bind(session.id).first();if(!stats)return error('NO_PLAYER',404);
   next=createPractice(buildFromRecord(stats));
  }else{
   if(!state)return error('NOT_STARTED',409);
   const step=play(state,cmd);if(step.error)return error(step.error,409);next=step.state;
  }
  const stamp=new Date().toISOString(), sessionParams=[session.id,session.hash,stamp,session.id];
  const sql=revision===0
   ?`INSERT INTO xile_stocking_practice_v1(user_id,revision,state_json,updated_at)
      SELECT ?,1,?,? WHERE ${hasSession} AND ${hasProfile} ON CONFLICT(user_id) DO NOTHING RETURNING revision,state_json`
   :`UPDATE xile_stocking_practice_v1 SET revision=revision+1,state_json=?,updated_at=?
      WHERE user_id=? AND revision=? AND ${hasSession} AND ${hasProfile} RETURNING revision,state_json`;
  const payload=JSON.stringify(next);
  const args=revision===0?[session.id,payload,stamp,...sessionParams]:[payload,stamp,session.id,revision,...sessionParams];
  const saved=await db.prepare(sql).bind(...args).first();
  if(!saved){
   if(!await db.prepare('SELECT 1 AS active WHERE '+hasSession).bind(...sessionParams.slice(0,3)).first())return error('LOGIN',401);
   return error('STALE',409);
  }
  return reply(view(stateFromRow(saved),saved.revision));
 }catch{return error('UNAVAILABLE',503);}
}
export default {fetch(req,env){
 const path=new URL(req.url).pathname;
 if(path===api)return handle(req,env);
 const file=path===page||path===page+'/'?[html,'text/html']:path===page+'/play.js'?[script,'text/javascript']:path===page+'/style.css'?[css,'text/css']:path===page+'/cast.mjs'?[cast,'text/javascript']:null;
 if(!file)return error('NOT_FOUND',404);
 if(!['GET','HEAD'].includes(req.method))return reply({error:'METHOD'},405,{allow:'GET, HEAD'});
 return new Response(req.method==='HEAD'?null:file[0],{headers:{'content-type':file[1]+'; charset=utf-8','cache-control':'no-cache','x-content-type-options':'nosniff','referrer-policy':'same-origin','content-security-policy':"default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"}});
}};
