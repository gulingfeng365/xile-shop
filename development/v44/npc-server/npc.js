// M44. Append after M43 Worker helpers, shared world clock and NPC policy.
// Only semantic codes persist. A retry replays the same versioned policy from
// its previous state and original world timestamp, never from newer turns.
const m44Npc = (() => {
  const roster = new Map([
    ['NPC-148',{uid:'NPC-148',name:'周栗',role:'值班店长'}],
    ['NPC-150',{uid:'NPC-150',name:'乔粒',role:'集市理货员'}],
    ['NPC-001',{uid:'NPC-001',name:'岚见',role:'常客'}]
  ]);
  const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
  const key=/^[a-z0-9_-]{1,40}$/;
  const send=(data,status=200,headers={})=>json(data,status,{'cache-control':'private, no-store',vary:'Cookie',...headers});
  const fail=(status,error,headers)=>send({ok:false,error},status,headers);
  const unavailable=()=>fail(503,'街坊暂时没接通，请稍后再试。');
  const hash=(...parts)=>sha256(JSON.stringify(parts));
  const actorId=id=>hash('xile:npc:actor:1',id);

  async function parse(request) {
    const reader=request.body?.getReader();
    if(!reader) return null;
    const b=new Uint8Array(4096);let n=0;
    try {
      for(;;) {
        const {value,done}=await reader.read();
        if(done) break;
        if(n+value.byteLength>b.length) { reader.cancel().catch(()=>{}); return null; }
        b.set(value,n);n+=value.byteLength;
      }
      const body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b.subarray(0,n)));
      if(!body || typeof body!=='object' || Array.isArray(body) || Object.keys(body).length!==3 ||
        !['uid','requestId','message'].every(k=>Object.hasOwn(body,k) && typeof body[k]==='string') ||
        !uuid.test(body.requestId)) return null;
      const text=body.message.normalize('NFC').replace(/\s+/gu,' ').trim();
      if(!text || [...text].length>240 || /[\p{Cc}\p{Cs}\u202a-\u202e\u2066-\u2069]/u.test(text) ||
        !/[^\s\p{Cf}\p{M}]/u.test(text)) return null;
      return {npcId:body.uid,text,requestId:body.requestId.toLowerCase()};
    } catch { return null; } finally { reader.releaseLock(); }
  }
  function memory(row) {
    return {
      turns:row?.turn??0,affinity:row?.affinity??20,lastIntent:row?.intent??null,
      lastTopic:row?.topic??null,lastWorldMs:row?.world_ms??null
    };
  }
  function plan(npcId,text,previous,worldMs) {
    const p=planNpcTurn({npcId,text,memory:previous,worldMs});
    if(!p || typeof p.reply!=='string' || !p.reply.trim() || p.reply.length>700 ||
      typeof p.intent!=='string' || !key.test(p.intent) ||
      (p.topic!==null && (typeof p.topic!=='string' || !key.test(p.topic))) ||
      !Number.isSafeInteger(p.affinityDelta) || p.affinityDelta < -5 || p.affinityDelta > 3)
      throw Error('Invalid policy result');
    return {reply:p.reply,intent:p.intent,topic:p.topic,affinity:Math.max(0,Math.min(100,previous.affinity+p.affinityDelta))};
  }
  const fields='turn,world_ms,intent,topic,affinity';
  const lastSQL=`SELECT ${fields} FROM xile_npc_turns WHERE actor_key=?1 AND npc_uid=?2 ORDER BY turn DESC LIMIT 1`;
  const beforeSQL=`SELECT ${fields} FROM xile_npc_turns WHERE actor_key=?1 AND npc_uid=?2 AND turn=?3`;
  // Quota is infrastructure time from the same primary D1 clock, not game time.
  // The two bounded index probes avoid scanning the full player event history.
  function cap(alias,windowMs,offset) {
    return `(SELECT t.server_ms + ${windowMs} FROM xile_npc_turns t
      WHERE t.actor_key=?1 AND t.server_ms > ${alias}.server_ms - ${windowMs}
      ORDER BY t.server_ms DESC LIMIT 1 OFFSET ${offset})`;
  }
  const minute=cap('c',60000,5),day=cap('c',86400000,59);
  const priorSQL=`SELECT c.server_ms AS now_ms, r.verifier, r.npc_uid, r.turn, r.world_ms,
      r.intent, r.topic, r.affinity, r.policy,
      ${minute} AS minute_until,${day} AS day_until
    FROM xile_world_now c LEFT JOIN xile_npc_turns r ON r.actor_key=?1 AND r.request_key=?2`;
  // Compare-and-append. Request uniqueness is global per account; different
  // NPCs have separate histories but cannot be used to evade the same quota.
  const appendSQL=`INSERT INTO xile_npc_turns
      (actor_key,request_key,verifier,npc_uid,turn,world_ms,server_ms,intent,topic,affinity)
    SELECT ?1,?2,?3,?4,?5,?6,c.server_ms,?7,?8,?9 FROM xile_world_now c
    WHERE c.world_ms>=?6 AND c.day_index=(CAST(?6 AS INTEGER)+28800000)/86400000
      AND NOT EXISTS(SELECT 1 FROM xile_npc_turns WHERE actor_key=?1 AND request_key=?2)
      AND COALESCE((SELECT MAX(turn) FROM xile_npc_turns WHERE actor_key=?1 AND npc_uid=?4),0)=?5-1
      AND ${minute} IS NULL AND ${day} IS NULL
    ON CONFLICT DO NOTHING RETURNING turn`;
  async function welcome(db,user,npc) {
    const row=user?await db.prepare(lastSQL).bind(await actorId(user.id),npc.uid).first():null;
    const worldMs=await worldNowMs(db);
    if((row?.world_ms??0)>worldMs) return unavailable();
    const greeting=npcWelcome({npcId:npc.uid,memory:memory(row),worldMs});
    if(typeof greeting!=='string'||!greeting.trim()) return unavailable();
    return send({ok:true,npc,greeting,authenticated:!!user,worldMs});
  }
  async function post(db,user,npc,{text,requestId}) {
    const actor=await actorId(user.id);
    // A request-specific verifier: no standalone message digest or raw UUID in storage.
    const [req,proof]=await Promise.all([
      hash('xile:npc:request:1',actor,requestId),hash('xile:npc:verify:1',actor,requestId,npc.uid,text)
    ]);
    const answer=(reply,replayed)=>send({ok:true,npc:{uid:npc.uid,name:npc.name},reply,replayed},replayed?200:201);
    for(let i=0;i<7;i++) {
      const result=await db.batch([
        db.prepare(priorSQL).bind(actor,req),
        db.prepare(lastSQL).bind(actor,npc.uid)
      ]);
      const prev=result[0].results[0], before=memory(result[1].results[0]);
      if(!prev) return unavailable();
      if(prev.verifier!=null) {
        if(prev.npc_uid!==npc.uid || !equalText(prev.verifier,proof)) return fail(409,'这次请求的内容已变，请重新发送。');
        const old=prev.turn===1?null:await db.prepare(beforeSQL).bind(actor,npc.uid,prev.turn-1).first();
        if(prev.policy!==1 || (prev.turn>1 && !old)) return unavailable();
        const replay=plan(npc.uid,text,memory(old),prev.world_ms);
        if(replay.intent!==prev.intent || replay.topic!==prev.topic || replay.affinity!==prev.affinity) return unavailable();
        return answer(replay.reply,true);
      }
      const until=Math.max(prev.minute_until??0,prev.day_until??0);
      if(until>prev.now_ms) {
        const seconds=Math.ceil((until-prev.now_ms)/1000);
        return fail(429,'消息发得有些密，等一会儿再聊吧。',{'retry-after':String(seconds)});
      }
      if(i===6) break;
      const worldMs=await worldNowMs(db);
      if((before.lastWorldMs??0)>worldMs) return unavailable();
      const p=plan(npc.uid,text,before,worldMs);
      const saved=await db.prepare(appendSQL).bind(actor,req,proof,npc.uid,before.turns+1,worldMs,p.intent,p.topic,p.affinity).first();
      if(saved?.turn===before.turns+1) return answer(p.reply,false);
    }
    return unavailable();
  }
  return async (request,env)=>{
    try {
      const write=request.method==='POST';
      if(!write && request.method!=='GET') return fail(405,'请求方法不支持。',{allow:'GET, POST'});
      if(write && !sameOrigin(request)) return fail(403,'请从本站发送。');
      const db=env.XILE_WORLD_DB;
      if(!db) return unavailable();
      const {user,error}=await currentUser(request,env);
      if(error) return unavailable();
      const params=new URL(request.url).searchParams;
      if(!write) {
        if(params.size!==1 || !params.has('uid')) return fail(400,'请选择一位街坊。');
        const npc=roster.get(params.get('uid'));
        return npc?await welcome(db,user,npc):fail(404,'这位街坊暂未开通对话。');
      }
      if(!user) return fail(401,'请先登录游戏账户。');
      if(params.size!==0) return fail(400,'请使用对话输入框。');
      if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')
        return fail(415,'请使用 JSON 格式。');
      if(Number(request.headers.get('content-length'))>4096) return fail(413,'消息内容过长。');
      const body=await parse(request);
      if(!body) return fail(400,'请输入 1 至 240 个字符，并检查请求编号。');
      const npc=roster.get(body.npcId);
      return npc?await post(db,user,npc,body):fail(404,'这位街坊暂未开通对话。');
    } catch { return unavailable(); }
  };
})();
async function worldNpc(request,env) { return m44Npc(request,env); }
