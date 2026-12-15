// Production candidate: private character numbers kept outside wardrobe, economy and election state.
export const CHARACTER_STATS_PATH = '/api/character-stats';
export const STATS_VERSION = 'character-stats-v1';
export const ATTRIBUTE_BUDGET = 36;
export const ATTRIBUTE_MIN = 2;
export const ATTRIBUTE_MAX = 10;
export const ATTRIBUTES = Object.freeze([
  ['fitness','体魄'],['agility','敏捷'],['learning','学习'],
  ['craft','实务'],['social','社交'],['presence','仪表']
].map(([id,label])=>Object.freeze({id,label})));
const names = ATTRIBUTES.map(({id})=>id);
const keysAre = (value, keys)=> value!==null && typeof value==='object' && !Array.isArray(value)
  && Object.keys(value).length===keys.length && keys.every(k=>Object.hasOwn(value,k));
const defaults = ()=> Object.fromEntries(names.map(k=>[k,6]));
const bounded = n=>Number.isInteger(n) && n>=ATTRIBUTE_MIN && n<=ATTRIBUTE_MAX;

export function readAllocation(body) {
  if(!keysAre(body,['revision','attributes']) || !Number.isSafeInteger(body.revision)
    || body.revision<0 || !keysAre(body.attributes,names)) return null;
  const values=names.map(k=>body.attributes[k]);
  if(!values.every(bounded) || values.reduce((a,b)=>a+b,0)!==ATTRIBUTE_BUDGET) return null;
  return {revision:body.revision,values};
}

export function gameplayStats(a) {
  return {
    staminaCapacity:60+4*a.fitness+2*a.agility,
    stockingRating:3*a.fitness+4*a.craft+3*a.agility,
    studyRating:7*a.learning+3*a.craft,
    serviceRating:6*a.social+2*a.presence+2*a.learning
  };
}

const selectStats=`SELECT s.fitness,s.agility,s.learning,s.craft,s.social,s.presence,s.revision,s.updated_at
 FROM player_uids p LEFT JOIN xile_character_stats_v1 s ON s.user_id=p.user_id WHERE p.user_id=?`;
const active=`EXISTS (SELECT 1 FROM sessions WHERE user_id=? AND token_hash=? AND expires_at>?)`;
const insertStats=`INSERT INTO xile_character_stats_v1(user_id,${names.join(',')},revision,updated_at)
 SELECT ?,?,?,?,?,?,?,1,? WHERE ${active} AND EXISTS (SELECT 1 FROM player_uids WHERE user_id=?)
 ON CONFLICT(user_id) DO NOTHING RETURNING ${names.join(',')},revision,updated_at`;
const updateStats=`UPDATE xile_character_stats_v1 SET ${names.map(k=>k+'=?').join(',')},
 revision=revision+1,updated_at=? WHERE user_id=? AND revision=? AND ${active}
 RETURNING ${names.join(',')},revision,updated_at`;

function snapshot(row) {
  const saved=Number.isInteger(row.revision);
  const attributes=saved?Object.fromEntries(names.map(k=>[k,row[k]])):defaults();
  return {version:STATS_VERSION,revision:row.revision??0,attributes,gameplay:gameplayStats(attributes),
    budget:ATTRIBUTE_BUDGET,minimum:ATTRIBUTE_MIN,maximum:ATTRIBUTE_MAX,updatedAt:row.updated_at??null};
}

const respond=(status,payload,headers={})=>Response.json(payload,{status,headers:{
  'cache-control':'no-store','vary':'Cookie','x-content-type-options':'nosniff',
  'x-xile-character-stats':STATS_VERSION,...headers}});

async function tinyJson(request) {
  if(!/^application\/json(?:\s*;|\s*$)/i.test(request.headers.get('content-type')??'') || !request.body) return null;
  const max=2048;
  const length=request.headers.get('content-length');
  if(length!==null && (Number(length)>max||!/^\d+$/.test(length))) return null;
  const stream=request.body.getReader(), decoder=new TextDecoder('utf-8',{fatal:true});
  let bytes=0,text='';
  try {
    for(;;) {
      const {value,done}=await stream.read();
      if(done) break;
      bytes+=value.length;
      if(bytes>max){await stream.cancel();return null;}
      text+=decoder.decode(value,{stream:true});
    }
    return JSON.parse(text+decoder.decode());
  } catch {return null;}
  finally {stream.releaseLock();}
}

// currentUser is the existing Pages session resolver (server-side user id + tokenhash + ISO expiry).
export function createCharacterStatsHandler({currentUser,now=()=>new Date()}) {
  if(typeof currentUser!=='function') throw new TypeError('currentUser required');
  return async ({request,env})=>{
    const method=request.method;
    if(method!=='GET'&&method!=='POST') return respond(405,{error:'不支持此操作。'},{allow:'GET, POST'});
    if(method==='POST'&&request.headers.get('origin')!==new URL(request.url).origin)
      return respond(403,{error:'请求来源无效。'});
    if(!env?.XILE_DB) return respond(503,{error:'角色数值服务暂不可用。'});
    try {
      const session=await currentUser(request,env);
      const id=session?.user?.id;
      if(typeof id!=='string'||typeof session?.tokenHash!=='string')
        return respond(session?.error?503:401,{error:session?.error?'角色数值服务暂不可用。':'请先登录。'});
      const db=env.XILE_DB;
      if(method==='GET'){
        const row=await db.prepare(selectStats).bind(id).first();
        return row?respond(200,snapshot(row)):respond(404,{error:'还没有可用的玩家身份。'});
      }
      const input=readAllocation(await tinyJson(request));
      if(!input) return respond(400,{error:'每项须为 2 到 10 的整数，总计 36 点。'});
      const stamp=now().toISOString(), activeParams=[id,session.tokenHash,stamp];
      const row=input.revision===0
        ?await db.prepare(insertStats).bind(id,...input.values,stamp,...activeParams,id).first()
        :await db.prepare(updateStats).bind(...input.values,stamp,id,input.revision,...activeParams).first();
      if(row) return respond(200,snapshot(row));
      const stillActive=await db.prepare('SELECT 1 AS active WHERE '+active).bind(...activeParams).first();
      if(!stillActive) return respond(401,{error:'登录已过期，请重新登录。'});
      const latest=await db.prepare(selectStats).bind(id).first();
      if(!latest) return respond(404,{error:'还没有可用的玩家身份。'});
      return respond(409,{error:'角色数值已经变化，请重新加载后再保存。',current:snapshot(latest)});
    }catch{return respond(503,{error:'角色数值服务暂不可用。'});}
  };
}
