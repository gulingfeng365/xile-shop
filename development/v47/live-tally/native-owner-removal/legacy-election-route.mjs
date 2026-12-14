const COOKIE='__Host-xile_session';
const json=(x,status=200,headers)=>Response.json(x,{status,headers:{...headers,'x-content-type-options':'nosniff'}});
const sameOrigin=r=>r.headers.get('Origin')===new URL(r.url).origin&&!['cross-site','same-site'].includes(r.headers.get('Sec-Fetch-Site'));
const equalText=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.length===b.length&&Array.from(a).reduce((v,c,i)=>v|(c.charCodeAt(0)^b.charCodeAt(i)),0)===0;
const sha256=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(x))),b=>b.toString(16).padStart(2,'0')).join('');
async function currentUser(req,env){
 const cookies=(req.headers.get('cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(COOKIE+'='));
 if(cookies.length!==1||!/^__Host-xile_session=[A-Za-z0-9_-]{43}$/.test(cookies[0]))return {user:null};
 const tokenHash=await sha256(cookies[0].slice(COOKIE.length+1));
 const db=env.ACCOUNTS?.withSession?.('first-primary')??env.ACCOUNTS;
 if(!db)return {error:'unavailable'};
 const user=await db.prepare("SELECT u.id FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')").bind(tokenHash).first();
 return {user,tokenHash};
}
export const civicElectionEndpoint = (() => {
  const uuid4 = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
  const slug = /^[a-zA-Z0-9_-]{1,64}$/;
  const reply = (body,status=200,headers={}) => json(body,status,{
    'cache-control':'private, no-store', 'vary':'Cookie', ...headers
  });
  const unavailable = () => reply({error:'选务服务暂时不可用，请稍后重试。'},503);
  const invalid = () => reply({error:'请检查场次、选项和请求编号。'},400);
  const timeSQL = "strftime('%Y-%m-%dT%H:%M:%fZ','now')";
  // One snapshot: the displayed status and the conditional release of counts
  // use the same SQLite statement time, not a player-supplied timestamp.
  const listSQL = `WITH clock(ts) AS (SELECT ${timeSQL}),
    listed AS (
      SELECT e.* FROM civic_publications p JOIN civic_elections e ON e.id=p.election_id CROSS JOIN clock c
      WHERE e.id NOT LIKE 'c38-ref-%' AND NOT EXISTS(SELECT 1 FROM xile_legacy_ref_owner_deletion_v1 d WHERE d.election_id=e.id)
      ORDER BY CASE WHEN e.opens_at<=c.ts AND c.ts<e.closes_at THEN 0 WHEN c.ts<e.opens_at THEN 1 ELSE 2 END,
        CASE WHEN c.ts<e.closes_at THEN e.opens_at END ASC,e.closes_at DESC,e.id LIMIT 48
    ), summary AS MATERIALIZED (
      SELECT l.*,
        (SELECT count(*) FROM civic_roll r WHERE r.election_id=l.id) AS registered,
        (SELECT count(*) FROM civic_receipts r WHERE r.election_id=l.id) AS cast_total,
        (SELECT count(*) FROM civic_ballots b WHERE b.election_id=l.id) AS counted,
        EXISTS(SELECT 1 FROM civic_roll r WHERE r.election_id=l.id AND r.user_id=?1) AS eligible,
        EXISTS(SELECT 1 FROM civic_receipts r WHERE r.election_id=l.id AND r.user_id=?1) AS voted
        FROM listed l
    )
    SELECT c.ts,s.id,s.title,s.kind,s.opens_at,s.closes_at,
      s.registered,s.cast_total,s.counted,s.eligible,s.voted,
      o.id AS option_id,o.label,
      CASE WHEN c.ts>=s.closes_at THEN (
        SELECT count(*) FROM civic_ballots b WHERE b.election_id=s.id AND b.option_id=o.id
      ) ELSE NULL END AS option_votes
    FROM clock c LEFT JOIN summary s ON 1=1 LEFT JOIN civic_options o ON o.election_id=s.id
    ORDER BY CASE WHEN s.opens_at<=c.ts AND c.ts<s.closes_at THEN 0 WHEN c.ts<s.opens_at THEN 1 ELSE 2 END,
      CASE WHEN c.ts<s.closes_at THEN s.opens_at END ASC,s.closes_at DESC,s.id,o.position`;
  async function snapshot(db,user,tag,canPublish) {
    const result = await db.prepare(listSQL).bind(user?.id??'').all();
    const rows = result.results;
    if(!rows?.length || !rows[0].ts) return unavailable();
    const serverNow = rows[0].ts;
    const elections = [];
    for (const row of rows) {
      if(row.id===null) continue; // No publication; never populate this from a browser fixture.
      if(row.counted!==row.cast_total || row.counted>row.registered || !row.option_id) return unavailable();
      let e = elections.at(-1);
      if(e?.id!==row.id) {
        e = {
          id:row.id,title:row.title,kind:row.kind,
          stage:serverNow<row.opens_at?'upcoming':serverNow<row.closes_at?'open':'closed',
          opensAt:row.opens_at,closesAt:row.closes_at,eligible:!!row.eligible,
          hasVoted:!!row.voted,registered:row.registered,cast:row.cast_total,options:[]
        };
        elections.push(e);
      }
      e.options.push({id:row.option_id,label:row.label,votes:e.stage==='closed'?row.option_votes:null});
    }
    for(const e of elections) {
      if(e.options.length<2 || (e.stage==='closed' && e.options.reduce((n,o)=>n+o.votes,0)!==e.cast)) return unavailable();
    }
    return reply({serverNow,clock:'server-utc',configured:true,authenticated:!!user,voterTag:tag,canPublish,elections});
  }
  // Keep mutating requests small even if Content-Length is missing or incorrect.
  async function readVote(request) {
    const reader=request.body?.getReader();
    if(!reader) return null;
    const bytes=new Uint8Array(1024);
    let size=0;
    try {
      for(;;) {
        const {value,done}=await reader.read();
        if(done) break;
        if(size+value.length>bytes.length) {
          // Workers routes use cloned bodies; do not await cancellation of the other branch.
          reader.cancel().catch(()=>{});
          return null;
        }
        bytes.set(value,size);
        size+=value.length;
      }
      return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,size)));
    } catch { return null; } finally { reader.releaseLock(); }
  }
  // The D1 statement rechecks roster, choice, window and uniqueness as it writes.
  // Its INSTEAD OF trigger writes a private receipt and a separate anonymous ballot.
  // Neither the application nor a retry updates a tally or changes an existing vote.
  const castSQL = `INSERT INTO civic_cast(election_id,user_id,fingerprint,option_id)
    SELECT e.id,r.user_id,?3,o.id
    FROM civic_elections e JOIN civic_publications p ON p.election_id=e.id
      JOIN civic_roll r ON r.election_id=e.id AND r.user_id=?2
      JOIN civic_options o ON o.election_id=e.id AND o.id=?4
    WHERE e.id=?1 AND e.id NOT LIKE 'c38-ref-%' AND NOT EXISTS(SELECT 1 FROM xile_legacy_ref_owner_deletion_v1 d WHERE d.election_id=e.id) AND e.opens_at<=${timeSQL} AND ${timeSQL}<e.closes_at
      AND NOT EXISTS (SELECT 1 FROM civic_receipts t WHERE t.election_id=e.id AND t.user_id=r.user_id)
    RETURNING 1 AS inserted`;
  const explainSQL = `SELECT
      EXISTS(SELECT 1 FROM civic_roll WHERE election_id=e.id AND user_id=?2) AS eligible,
      EXISTS(SELECT 1 FROM civic_options WHERE election_id=e.id AND id=?3) AS valid_option,
      (SELECT fingerprint FROM civic_receipts WHERE election_id=e.id AND user_id=?2) AS prior,
      ${timeSQL}<e.opens_at AS not_yet, ${timeSQL}>=e.closes_at AS ended
    FROM civic_elections e JOIN civic_publications p ON p.election_id=e.id WHERE e.id=?1 AND e.id NOT LIKE 'c38-ref-%' AND NOT EXISTS(SELECT 1 FROM xile_legacy_ref_owner_deletion_v1 d WHERE d.election_id=e.id)`;
  async function vote(db,request,user,tag) {
    if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')
      return reply({error:'投票仅接受 JSON 请求。'},415);
    if(Number(request.headers.get('content-length'))>1024) return reply({error:'请求内容过长。'},413);
    const body=await readVote(request);
    if(!body || typeof body!=='object' || Array.isArray(body) || Object.keys(body).length!==4) return invalid();
    const {electionId,optionId,requestId,voterTag}=body;
    if(typeof electionId!=='string'||!slug.test(electionId)||typeof optionId!=='string'||!slug.test(optionId)||
      typeof requestId!=='string'||!uuid4.test(requestId)||typeof voterTag!=='string') return invalid();
    if(!equalText(tag,voterTag)) return reply({error:'登录状态已改变，请刷新页面后重新确认。'},409);
    const fingerprint=await sha256(JSON.stringify(['civic-receipt-v1',electionId,user.id,requestId,optionId]));
    const written=await db.prepare(castSQL).bind(electionId,user.id,fingerprint,optionId).first();
    if(written?.inserted===1) return reply({ok:true,replayed:false},201);
    const prior=await db.prepare(explainSQL).bind(electionId,user.id,optionId).first();
    if(!prior) return reply({error:'未找到已公告的场次。'},404);
    if(!prior.eligible) return reply({error:'本账户不在该场次的登记名册中。'},403);
    if(prior.prior) return equalText(prior.prior,fingerprint)
      ? reply({ok:true,replayed:true})
      : reply({error:'本账户已在该场次投票，不能改投或重复投票。'},409);
    if(!prior.valid_option) return reply({error:'该选项不属于本场次。'},400);
    if(prior.not_yet || prior.ended) return reply({error:prior.not_yet?'投票尚未开始。':'投票已结束。'},409);
    return unavailable();
  }
  return async function civicElectionRequest({request,env}) {
    try {
      const write=request.method==='POST';
      if(!write && request.method!=='GET') return reply({error:'请求方法不支持。'},405,{allow:'GET, POST'});
      if(write && !sameOrigin(request)) return reply({error:'请求来源无效。'},403);
      const {user,tokenHash,error}=await currentUser(request,env);
      if(error) return unavailable();
      if(write && !user) return reply({error:'请先登录游戏账户。'},401);
      const tag=user?await sha256(JSON.stringify(['civic-session-v1',user.id,tokenHash])):null;
      const db=env.ELECTIONS?.withSession?.('first-primary')??env.ELECTIONS;
      if(!db) return write?unavailable():reply({
        serverNow:new Date().toISOString(),clock:'server-utc',configured:false,
        authenticated:!!user,voterTag:tag,elections:[]
      });
      // The platform's default D1 binding sends statements to the primary.
      return write?await vote(db,request,user,tag):await snapshot(db,user,tag,!!user && !!env.OWNER_UID && user.id===env.OWNER_UID);
    } catch { return unavailable(); }
  };
})();


