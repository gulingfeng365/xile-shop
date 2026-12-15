import {defaultLook,validateLook} from './model.mjs';
const json=(status,x,headers={})=>Response.json(x,{status,headers:{'cache-control':'private, no-store','vary':'Cookie','x-content-type-options':'nosniff',...headers}});
const active='EXISTS (SELECT 1 FROM sessions WHERE user_id=? AND token_hash=? AND expires_at>?)';
export async function appearance(request,env){
 if(!['GET','PUT'].includes(request.method))return json(405,{error:'不支持此操作。'},{allow:'GET, PUT'});
 const write=request.method==='PUT';
 if(write&&request.headers.get('origin')!==new URL(request.url).origin)return json(403,{error:'请求来源无效。'});
 try{
  if(!env.DB)return json(503,{error:'外观存档暂不可用。'});
  const cookie=(request.headers.get('cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('__Host-xile_session='));
  const token=cookie?.slice('__Host-xile_session='.length);
  if(!token||token.length>256)return json(401,{error:'登录后才能保存角色。'});
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));
  const hash=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
  const db=env.DB, instant=new Date().toISOString();
  const player=await db.prepare(`SELECT s.user_id FROM sessions s JOIN player_uids p ON p.user_id=s.user_id WHERE s.token_hash=? AND s.expires_at>?`).bind(hash,instant).first();
  if(!player)return json(401,{error:'请登录有角色的账号。'});
  const id=player.user_id;
  if(!write){
    const row=await db.prepare('SELECT appearance_json,revision FROM xile_avatar_appearance_v2 WHERE user_id=?').bind(id).first();
    if(row){const look=validateLook(JSON.parse(row.appearance_json));return look?json(200,{look,revision:row.revision}):json(503,{error:'暂时无法读取角色存档。'});}
    const legacy=await db.prepare('SELECT face_json FROM player_avatar_faces WHERE user_id=?').bind(id).first();
    return json(200,{look:defaultLook(legacy?JSON.parse(legacy.face_json):{}),revision:0,fromLegacy:!!legacy});
  }
  if(request.headers.get('content-type')?.split(';',1)[0].trim()!=='application/json')return json(415,{error:'需要 JSON。'});
  if(!request.body)return json(400,{error:'没有外观数据。'});
  const stream=request.body.getReader(), decoder=new TextDecoder('utf-8',{fatal:true});
  let raw='',size=0,body;
  try{for(;;){const {done,value}=await stream.read();if(done)break;size+=value.byteLength;if(size>4096){await stream.cancel();return json(413,{error:'外观数据过长。'});}raw+=decoder.decode(value,{stream:true});}body=JSON.parse(raw+decoder.decode());}
  catch{return json(400,{error:'外观数据无效。'});}finally{stream.releaseLock();}
  const l=validateLook(body?.look),rev=body?.revision;
  if(!l||Object.keys(body).length!==2||!Number.isSafeInteger(rev)||rev<0||rev>=2**31)return json(400,{error:'外观参数超出范围。'});
  const now=new Date().toISOString(),encoded=JSON.stringify(l),guard=[id,hash,now];
  const stmt=rev===0?
   db.prepare('INSERT INTO xile_avatar_appearance_v2(user_id,appearance_json,revision,updated_at) SELECT ?,?,1,? WHERE '+active+' ON CONFLICT(user_id) DO NOTHING').bind(id,encoded,now,...guard):
   db.prepare('UPDATE xile_avatar_appearance_v2 SET appearance_json=?,revision=revision+1,updated_at=? WHERE user_id=? AND revision=? AND '+active).bind(encoded,now,id,rev,...guard);
  if(!(await stmt.run()).meta?.changes)return json(409,{error:'角色存档已更新或登录已过期，请重新读取。'});
  return json(200,{look:l,revision:rev+1});
 }catch{return json(503,{error:'角色外观服务暂不可用。'});}
}
