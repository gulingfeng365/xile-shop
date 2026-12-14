// V3 shadow lane, mounted by the unchanged original elections route.
const origin='https://xn--fjqs1p.shop',path='/api/elections/v3-native';
const hex=/^[a-f0-9]{64}$/,uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/,cid=/^c38-ref-[0-9a-f-]{36}$/;
const enc=new TextEncoder(),result=(x,status=200)=>Response.json(x,{status,headers:{'cache-control':'private, no-store','x-content-type-options':'nosniff'}});
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(x))),b=>b.toString(16).padStart(2,'0')).join('');
const n=(x,cap=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=0&&x<=cap;
const canonical=(...x)=>JSON.stringify(x);
const joins=`FROM xile_c38_v3_owner_form_intent i JOIN civic_elections e ON e.id=i.election_id AND e.kind='referendum'
 JOIN xile_new_referendum v ON v.id=e.id
 JOIN xile_ref_publication_seal s ON s.election_id=e.id
 JOIN xile_ref_publication_approval a ON a.election_id=e.id AND a.plan_digest=s.plan_digest AND a.npc_manifest=i.npc_manifest
 JOIN xile_ref_station_v3_owner_extension x ON x.election_id=e.id AND x.plan_digest=s.plan_digest
 LEFT JOIN xile_ref_station_v3_evidence p ON p.election_id=e.id AND p.kind='partitions' AND p.plan_digest=s.plan_digest
 LEFT JOIN xile_ref_station_v3_online_release l ON l.election_id=e.id AND l.plan_digest=s.plan_digest AND l.issue_digest=x.issue_policy_digest
 LEFT JOIN xile_ref_station_v3_online_evidence oe ON oe.election_id=l.election_id AND oe.plan_digest=l.plan_digest AND oe.issue_digest=l.issue_digest AND oe.kind='partitions'
 WHERE (p.election_id IS NOT NULL OR l.election_id IS NOT NULL)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id IN(e.id,i.roster_id))
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked z WHERE z.contest_id=i.roster_id)`;
async function player(req,accounts){
 const cookies=(req.headers.get('cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith('__Host-xile_session='));
 if(cookies.length!==1||!/^__Host-xile_session=[a-zA-Z0-9_-]{43}$/.test(cookies[0]))return null;
 const t=await sha(cookies[0].slice('__Host-xile_session='.length));
 const u=await accounts.prepare("SELECT u.id FROM users u JOIN sessions s ON s.user_id=u.id WHERE s.token_hash=? AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')").bind(t).first();
 return u&&{user:u.id,tag:await sha(canonical('civic-session-v1',u.id,t))};
}
async function list(db,identity){
 const k=identity?.user??'',q=(s,...v)=>db.prepare(s).bind(...v);
 const [clock,rows]=await Promise.all([
  q("SELECT CAST(unixepoch('subsec')*1000 AS INTEGER) now").first(),
  q(`SELECT e.id,e.title,e.opens_at,e.closes_at,a.player_registered,a.npc_registered,a.plan_digest,i.npc_manifest,
   v.closed_by_ms,(p.election_id IS NOT NULL OR oe.election_id IS NOT NULL) AS npc_evidence_ready,
   EXISTS(SELECT 1 FROM civic_roll r WHERE r.election_id=e.id AND r.user_id=?1) eligible,
   EXISTS(SELECT 1 FROM civic_receipts r WHERE r.election_id=e.id AND r.user_id=?1) voted,
   (SELECT COALESCE(json_group_array(json_array(id,label,player)), '[]') FROM (SELECT o.id,o.label,
    (SELECT count(*) FROM civic_ballots b WHERE b.election_id=e.id AND b.option_id=o.id) player FROM civic_options o WHERE o.election_id=e.id ORDER BY position)) options
   ${joins} ORDER BY e.opens_at DESC LIMIT 30`,k).all()
 ]);
 if(!rows.success||!n(clock?.now))throw Error('native V3 directory not verified');
 const polls=[],elections=[];
 for(const r of rows.results){
  const opts=JSON.parse(r.options),opens=Date.parse(r.opens_at),closes=Date.parse(r.closes_at),now=clock.now,
   stage=now<opens?'upcoming':now>=closes?'closed':'open';
  if(!cid.test(r.id)||!n(r.player_registered)||!n(r.npc_registered)||!Array.isArray(opts)||opts.length<2||opts.length>20||
    opts.some(x=>!Array.isArray(x)||x.length!==3||!/^option-[0-9]+$/.test(x[0])||typeof x[1]!=='string'||!n(x[2],r.player_registered)))throw Error('invalid native V3 ballot scope');
  const playerCount=opts.reduce((a,o)=>a+o[2],0);if(playerCount>r.player_registered)throw Error('native player count mismatch');
  const key=[r.id,r.plan_digest,r.npc_manifest],reg=r.player_registered+r.npc_registered;
  let cast=null,totals=null,reported=0,status=stage==='upcoming'?'scheduled':stage==='closed'?'counting':'open';
  if(stage==='open'){
   const a=await q('SELECT receipt,body FROM xile_c38_v3_national_timeline WHERE election_id=? AND plan_digest=? AND npc_manifest=?',...key).first();
   if(a&&await sha(a.body)===a.receipt){const t=JSON.parse(a.body);if(n(t.stepMs)&&t.stepMs>=1000&&n(t.npcFinal,r.npc_registered)&&t.cumulative?.at(-1)===t.npcFinal){
    const value=t.cumulative[Math.min(t.cumulative.length-1,Math.floor((now-opens)/t.stepMs))];
    if(n(value,r.npc_registered))cast=playerCount+value;
   }}
  }else if(stage==='closed'){
   const sealed=await q(`SELECT c.receipt,c.body,k.closure_seal_root FROM xile_c38_v3_cutoff c
     JOIN xile_c38_v3_wall_close k ON k.election_id=c.election_id AND k.plan_digest=c.plan_digest
     WHERE c.election_id=? AND c.plan_digest=? AND c.npc_manifest=?`,...key).first();
   if(sealed&&await sha(sealed.body)===sealed.receipt){
    const cut=JSON.parse(sealed.body);
    if(cut.closureRoot===sealed.closure_seal_root&&n(cut.cast,reg)){
     cast=cut.cast; const publicRows=await q('SELECT station,receipt,body FROM xile_c38_v3_public_station WHERE election_id=? AND plan_digest=? AND npc_manifest=?',...key).all();
     if(!publicRows.success||publicRows.results.length>2081)throw Error('V3 public station read');
     const plus=Object.fromEntries(opts.map(x=>[x[0],0]));let online=false;
     for(const v of publicRows.results){
      if(await sha(v.body)!==v.receipt)throw Error('invalid public certification digest');
      const t=JSON.parse(v.body);
      if(t?.station!==v.station||t.closureRoot!==cut.closureRoot||t.certified!==true||!n(t.publishedAt,now)||t.publishedAt<closes||
       !t.choices||Object.keys(t.choices).length!==opts.length||!opts.every(x=>Object.hasOwn(t.choices,x[0])&&n(t.choices[x[0]],cast)))throw Error('invalid published station');
      if(v.station==='national-online')online=true;else reported++;
      for(const o of opts)plus[o[0]]+=t.choices[o[0]];
     }
     const total=Object.values(plus).reduce((a,b)=>a+b,0);
     if(total>cast||reported>2080)throw Error('V3 count exceeds locked turnout');
     if(online&&reported>0)totals=plus;
     if(online&&reported===2080&&total===cast)status='final';
    }
   }
  }
  elections.push({id:r.id,title:r.title,kind:'referendum',nativeV3:true,stage,opensAt:r.opens_at,closesAt:r.closes_at,
   eligible:!!identity&&!!r.eligible,hasVoted:!!identity&&!!r.voted,registered:reg,cast:cast??0,
   npcEvidenceReady:r.npc_evidence_ready===1,
   options:opts.map(x=>({id:x[0],label:x[1],votes:totals?.[x[0]]??null}))});
  polls.push({id:r.id,title:r.title,opensAt:r.opens_at,closesAt:r.closes_at,status,registered:reg,cast,
   npcEvidenceReady:r.npc_evidence_ready===1,
   turnout:cast===null?null:reg?cast/reg:0,stationsReported:stage==='closed'?reported:null,stationsTotal:stage==='closed'?2080:null,
   options:opts.map(x=>({id:x[0],label:x[1],total:totals?.[x[0]]??null})),countModel:'xile-national-station-policy-v3'});
 }
 return {elections,polls,serverNow:new Date(clock.now).toISOString()};
}
async function vote(req,db,identity){
 if(!identity)return result({error:'请登录后再投票。'},401);
 if(req.headers.get('Origin')!==origin||['same-site','cross-site'].includes(req.headers.get('Sec-Fetch-Site'))||!/^application\/json(?:\s*;|$)/i.test(req.headers.get('Content-Type')??''))return result({error:'请求来源无效。'},403);
 const body=await req.text();if(body.length>1024)return result({error:'选票格式无效。'},400);
 const x=JSON.parse(body);
 if(!x||Object.keys(x).sort().join(',')!=='electionId,optionId,requestId,voterTag'||!cid.test(x.electionId)||!uuid.test(x.requestId)||
   !/^option-(?:[1-9]|1[0-9]|20)$/.test(x.optionId)||x.voterTag!==identity.tag)return result({error:'选票或登录状态无效。'},400);
 const fp=await sha(canonical('xile-v3-original-form-ballot/1',x.electionId,identity.user,x.requestId,x.optionId));
 const prior=()=>db.prepare('SELECT fingerprint FROM civic_receipts WHERE election_id=? AND user_id=?').bind(x.electionId,identity.user).first();
 const prev=await prior();if(prev)return prev.fingerprint===fp?result({ok:true,replayed:true}):result({error:'你已经投票。'},409);
 const sql=`INSERT INTO civic_cast(election_id,user_id,fingerprint,option_id)
   SELECT e.id,?2,?3,?4 ${joins} AND e.id=?1 AND v.closed_by_ms IS NULL
   AND e.opens_at<=strftime('%Y-%m-%dT%H:%M:%fZ','now') AND strftime('%Y-%m-%dT%H:%M:%fZ','now')<e.closes_at
   AND EXISTS(SELECT 1 FROM civic_options o WHERE o.election_id=e.id AND o.id=?4)
   AND EXISTS(SELECT 1 FROM civic_roll w WHERE w.election_id=e.id AND w.user_id=?2)
   AND NOT EXISTS(SELECT 1 FROM civic_receipts w WHERE w.election_id=e.id AND w.user_id=?2)`;
 try{await db.prepare(sql).bind(x.electionId,identity.user,fp,x.optionId).run();}catch{}
 const saved=await prior();return saved?.fingerprint===fp?result({ok:true,replayed:false},201):result({error:'投票尚未开放、已经关闭，或账户不在名册中。'},409);
}
export async function nativeV3ElectionRequest(req,env){
 const u=new URL(req.url);if(u.origin!==origin||u.pathname!==path||u.search)return result({error:'找不到投票接口。'},404);
 try{const identity=await player(req,env.ACCOUNTS),db=typeof env.ELECTIONS.withSession==='function'?env.ELECTIONS.withSession('first-primary'):env.ELECTIONS;
  if(req.method==='GET')return result(await list(db,identity));if(req.method==='POST')return await vote(req,db,identity);
 }catch{return result({error:'暂时无法核实新版投票。'},503);}
 return result({error:'请求方式无效。'},405);
}

