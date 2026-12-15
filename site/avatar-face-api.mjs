import {defaultFace,validateFace} from './avatar-face-core.mjs';
export function createAvatarFaceHandler({identify}) {
  const reply=(json,status=200,headers={})=>Response.json(json,{status,headers:{'cache-control':'private, no-store','x-content-type-options':'nosniff',...headers}});
  return async (request,env) => {
    if (!['GET','PUT'].includes(request.method)) return reply({error:'不支持此操作。'},405,{allow:'GET, PUT'});
    const write=request.method==='PUT';
    if(write&&request.headers.get('origin')!==new URL(request.url).origin)return reply({error:'请求来源无效。'},403);
    try {
      const db=env.XILE_DB;
      if(!db)return reply({error:'角色服务暂不可用。'},503);
      const {user,error,tokenHash}=await identify(request,env);
      if(typeof user?.id!=='string'||typeof tokenHash!=='string')return reply({error:error?'账户服务暂不可用。':'登录后才能保存角色。'},error?503:401);
      const id=user.id;
      const player=await db.prepare('SELECT 1 AS player FROM player_uids WHERE user_id=?').bind(id).first();
      if(!player)return reply({error:'未找到可用的玩家角色。'},404);
      if(!write){
        const row=await db.prepare('SELECT face_json,revision FROM player_avatar_faces WHERE user_id=?').bind(id).first();
        const face=row?validateFace(JSON.parse(row.face_json)):defaultFace;
        if(!face)return reply({error:'已存档外观暂不可用。'},503);
        return reply({face,revision:row?.revision??0});
      }
      if(request.headers.get('content-type')?.split(';',1)[0].trim()!=='application/json')return reply({error:'需要 JSON。'},415);
      const reader=request.body?.getReader();
      if(!reader)return reply({error:'缺少外观参数。'},400);
      let raw='',size=0;
      const decoder=new TextDecoder();
      while(true){const {value,done}=await reader.read(); if(done)break;
        size+=value.byteLength;if(size>2048){await reader.cancel();return reply({error:'外观参数过长。'},413);}
        raw+=decoder.decode(value,{stream:true});}
      raw+=decoder.decode();
      let body;try{body=JSON.parse(raw);}catch{return reply({error:'外观参数不是有效的 JSON。'},400);}
      const face=validateFace(body?.face), revision=body?.revision;
      if(!face||!Number.isSafeInteger(revision)||revision<0||revision>=2**31||Object.keys(body).length!==2)
        return reply({error:'外观参数不符合范围。'},400);
      const encoded=JSON.stringify(face),t=new Date().toISOString();
      const active='EXISTS (SELECT 1 FROM sessions WHERE user_id=? AND token_hash=? AND expires_at>?)';
      const activeParams=[id,tokenHash,t];
      const statement=revision===0?db.prepare('INSERT INTO player_avatar_faces(user_id,face_json,revision,updated_at) SELECT ?,?,1,? WHERE '+active+' ON CONFLICT(user_id) DO NOTHING').bind(id,encoded,t,...activeParams):
        db.prepare('UPDATE player_avatar_faces SET face_json=?, revision=revision+1, updated_at=? WHERE user_id=? AND revision=? AND '+active).bind(encoded,t,id,revision,...activeParams);
      if(!(await statement.run()).meta?.changes)return reply({error:'外观已在其他页面更新。请先重新读取。'},409);
      return reply({face,revision:revision+1});
    } catch {return reply({error:'暂时无法读取或保存外观。'},503);}
  };
}
