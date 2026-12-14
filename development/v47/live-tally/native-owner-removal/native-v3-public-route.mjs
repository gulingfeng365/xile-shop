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
 AND NOT EXISTS(SELECT 1 FROM xile_c38_v3_owner_deletion del WHERE del.election_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id IN(e.id,i.roster_id))
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked z WHERE z.contest_id=i.roster_id)`;
async function player(req,accounts){
 const cookies=(req.headers.get('cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith('__Host-xile_session='));
 if(cookies.length!==1||!/^__Host-xile_session=[a-zA-Z0-9_-]{43}$/.test(cookies[0]))return null;
 const t=await sha(cookies[0].slice('__Host-xile_session='.length));
 const u=await accounts.prepare("SELECT u.id FROM users u JOIN sessions s ON s.user_id=u.id WHERE s.token_hash=? AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')").bind(t).first();
 return u&&{user:u.id,tag:await sha(canonical('civic-session-v1',u.id,t))};
}
async function reportedStationPrefix(rows,r,opts,opens,closes,digest=sha){
 const ids=opts.map(v=>v[0]), plus=Object.fromEntries(ids.map(id=>[id,0])), seen=new Set();
 if(!Array.isArray(rows)||rows.length>2080||!hex.test(r.plan_digest)||!hex.test(r.npc_manifest))return null;
 let count=0, registered=0, votes=0;
 for(let i=0;i<rows.length;i+=48){
  const checked=await Promise.all(rows.slice(i,i+48).map(async v=>{
   try{
    const match=/^c38-v3-station-([0-9]{3})-([0-9]{2})$/.exec(v.station);
    const parent=Number(match?.[1]),child=Number(match?.[2]);
    if(!(parent>=1&&parent<=128&&child>=1&&child<=(parent%4===0?17:16))||typeof v.body!=='string'||!hex.test(v.receipt)||await digest(v.body)!==v.receipt)return null;
    const x=JSON.parse(v.body);
    if(x.electionId!==r.id||x.station!==v.station||x.planDigest!==r.plan_digest||x.npcManifest!==r.npc_manifest||
     x.opensAt!==opens||x.closesAt!==closes||!n(x.registered,r.npc_registered)||!n(x.completed,x.registered)||
     !x.choices||Object.keys(x.choices).length!==ids.length||!ids.every(k=>Object.hasOwn(x.choices,k)&&n(x.choices[k],x.completed))||
     ids.reduce((sum,k)=>sum+x.choices[k],0)!==x.completed)return null;
    return x;
   }catch{return null;}
  }));
  for(const x of checked){
   if(!x)continue;
   if(seen.has(x.station))return null;
   seen.add(x.station);count++;registered+=x.registered;votes+=x.completed;
   if(registered>r.npc_registered||votes>registered)return null;
   for(const k of ids)plus[k]+=x.choices[k];
  }
 }
 return count?{reported:count,totals:plus}:null;
}

function chooseConfiguredOfficialResult(mode,status,stage,options){
 if(mode?.mode!=='owner')return null;
 const pending={pending:true,status:stage==='closed'?'counting':stage==='upcoming'?'scheduled':'open'};
 if(status!=='final'||mode.ready!==true)return pending;
 if(!n(mode.registered,100000000)||mode.registered<1||!n(mode.cast,mode.registered)||!n(mode.valid,mode.cast)||
   !mode.totals||Object.keys(mode.totals).length!==options.length||!options.every(o=>Object.hasOwn(mode.totals,o[0])&&n(mode.totals[o[0]],mode.valid))||
   options.reduce((a,o)=>a+mode.totals[o[0]],0)!==mode.valid)return pending;
 return {pending:false,status:'final',registered:mode.registered,cast:mode.cast,totals:Object.fromEntries(options.map(o=>[o[0],mode.totals[o[0]]]))};
}

const publicCancel="EXISTS(SELECT 1 FROM xile_c38_v3_owner_lifecycle z WHERE z.election_id=e.id AND z.action='cancel' AND z.signed_plan_digest=s.plan_digest)";
const listJoins=joins.replace('r.election_id IN(e.id,i.roster_id)',`(r.election_id=i.roster_id OR (r.election_id=e.id AND NOT ${publicCancel}))`);
async function list(db,identity,ownerResult){
 const k=identity?.user??'',q=(s,...v)=>db.prepare(s).bind(...v);
 const [clock,rows]=await Promise.all([
  q("SELECT CAST(unixepoch('subsec')*1000 AS INTEGER) now").first(),
  q(`SELECT e.id,e.title,e.opens_at,e.closes_at,a.player_registered,a.npc_registered,a.plan_digest,i.npc_manifest,
   v.closed_by_ms,${publicCancel} AS cancelled,(p.election_id IS NOT NULL OR oe.election_id IS NOT NULL) AS npc_evidence_ready,
   oe.election_id IS NOT NULL AS online_station_evidence,
   EXISTS(SELECT 1 FROM civic_roll r WHERE r.election_id=e.id AND r.user_id=?1) eligible,
   EXISTS(SELECT 1 FROM civic_receipts r WHERE r.election_id=e.id AND r.user_id=?1) voted,
   (SELECT COALESCE(json_group_array(json_array(id,label,player)), '[]') FROM (SELECT o.id,o.label,
    (SELECT count(*) FROM civic_ballots b WHERE b.election_id=e.id AND b.option_id=o.id) player FROM civic_options o WHERE o.election_id=e.id ORDER BY position)) options
   ${listJoins} AND NOT EXISTS(SELECT 1 FROM xile_c38_v3_owner_lifecycle a WHERE a.election_id=e.id AND a.action='archive') ORDER BY e.opens_at DESC LIMIT 30`,k).all()
 ]);
 if(!rows.success||!n(clock?.now))throw Error('native V3 directory not verified');
 const polls=[],elections=[];
 for(const r of rows.results){
  const opts=JSON.parse(r.options),opens=Date.parse(r.opens_at),closes=Date.parse(r.closes_at),now=clock.now,
   stage=r.cancelled===1?'cancelled':now<opens?'upcoming':now>=closes?'closed':'open';
  if(!cid.test(r.id)||!n(r.player_registered)||!n(r.npc_registered)||!Array.isArray(opts)||opts.length<2||opts.length>20||
    opts.some(x=>!Array.isArray(x)||x.length!==3||!/^option-[0-9]+$/.test(x[0])||typeof x[1]!=='string'||!n(x[2],r.player_registered)))throw Error('invalid native V3 ballot scope');
  const playerCount=opts.reduce((a,o)=>a+o[2],0);if(playerCount>r.player_registered)throw Error('native player count mismatch');
  const key=[r.id,r.plan_digest,r.npc_manifest];let reg=r.player_registered+r.npc_registered;
  let cast=null,totals=null,onlineVerified=null,reported=0,partialStations=false,status=stage==='cancelled'?'cancelled':stage==='upcoming'?'scheduled':stage==='closed'?'counting':'open';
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
      if(v.station==='national-online'){online=true;onlineVerified=t.choices;}else reported++;
      for(const o of opts)plus[o[0]]+=t.choices[o[0]];
     }
     const total=Object.values(plus).reduce((a,b)=>a+b,0);
     if(total>cast||reported>2080)throw Error('V3 count exceeds locked turnout');
     if(online||reported>0)totals=plus;
     if(online&&reported===2080&&total===cast)status='final';
    }
   }
   // Station records are immutable and scoped to the verified contest. Do not
   // count them as nationally locked turnout or expose their private fields.
   if(status!=='final'&&r.online_station_evidence===1){
    try{
     const prefix=await q(`SELECT f.station,f.receipt,f.body FROM xile_c38_v3_station_forecast f
       JOIN xile_ref_station_v3_online_projection_context c
        ON c.election_id=f.election_id AND c.plan_digest=f.plan_digest AND c.npc_manifest=f.npc_manifest
       WHERE f.election_id=? AND f.plan_digest=? AND f.npc_manifest=? ORDER BY f.station LIMIT 2081`,...key).all();
     if(prefix.success){
      const valid=await reportedStationPrefix(prefix.results,r,opts,opens,closes);
      if(valid&&valid.reported>reported){
       const sum=Object.fromEntries(opts.map(([k])=>[k,valid.totals[k]+(onlineVerified?.[k]??0)]));
       if(n(Object.values(sum).reduce((x,y)=>x+y,0),cast??reg)){reported=valid.reported;totals=sum;partialStations=true;}
      }
     }
    }catch{/* Leave the independent final counting lane available. */}
   }
  }
  if(stage!=='cancelled'&&ownerResult?.readDecision){
   let d=null;try{d=await ownerResult.readDecision({id:r.id,planDigest:r.plan_digest,closesMs:closes,includeResult:status==='final'});}catch{}
   const use=chooseConfiguredOfficialResult(d,status,stage,opts);
   if(use){status=use.status;partialStations=false;
    if(use.pending){cast=null;totals=null;}
    else{reg=use.registered;cast=use.cast;totals=use.totals;}
   }
  }
  elections.push({id:r.id,title:r.title,kind:'referendum',nativeV3:true,stage,opensAt:r.opens_at,closesAt:r.closes_at,
   eligible:!!identity&&!!r.eligible,hasVoted:!!identity&&!!r.voted,registered:reg,cast:cast??0,
   npcEvidenceReady:r.npc_evidence_ready===1,
   options:opts.map(x=>({id:x[0],label:x[1],votes:partialStations?null:(totals?.[x[0]]??null)}))});
  if(stage!=='cancelled')polls.push({id:r.id,title:r.title,opensAt:r.opens_at,closesAt:r.closes_at,status,registered:reg,cast,
   npcEvidenceReady:r.npc_evidence_ready===1,
   turnout:cast===null?null:reg?cast/reg:0,stationsReported:stage==='closed'?reported:null,stationsTotal:stage==='closed'?2080:null,partialStations,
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
  if(req.method==='GET')return result(await list(db,identity,env.XILE_OWNER_OFFICIAL_RESULT));if(req.method==='POST')return await vote(req,db,identity);
 }catch{return result({error:'暂时无法核实新版投票。'},503);}
 return result({error:'请求方式无效。'},405);
}


