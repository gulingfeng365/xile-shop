from pathlib import Path
import re
base=Path('base')
target=Path('candidate')
target.mkdir(exist_ok=True)
def rewrite(file,changes):
 s=(base/file).read_text()
 for old,new in changes:
  if old not in s: raise ValueError((file,old))
  s=s.replace(old,new,1)
 (target/file).write_text(s)
modules='\n'.join(re.sub(r'(?m)^(?:import .*\n|export )','',Path(n).read_text()) for n in ['src/meaning.mjs','src/count.mjs'])
rewrite('_worker.js',[
 ('// Owner-only in-game referendum publication.', 'const civicNpc = (()=>{\n'+modules+'\nreturn {interpret,computeNpcBallots,result};\n})();\n\n// Owner-only in-game referendum publication.'),
 ('o.id AS option_id,o.label,\n', '''o.id AS option_id,o.label,
      CASE WHEN n.election_id IS NULL THEN NULL ELSE json_extract(n.snapshot,'$.input.text') END AS npc_description,
      CASE WHEN n.election_id IS NOT NULL AND c.ts>=s.closes_at THEN json_array_length(n.snapshot,'$.rows') END AS npc_registered,
      CASE WHEN n.election_id IS NOT NULL AND c.ts>=s.closes_at THEN
        (SELECT count(*) FROM json_each(n.snapshot,'$.rows') AS q WHERE json_extract(q.value,'$.choice')=o.id)
      END AS npc_option_votes,
'''),
 ('LEFT JOIN civic_options o ON o.election_id=s.id\n','LEFT JOIN civic_options o ON o.election_id=s.id LEFT JOIN civic_npc_pools n ON n.election_id=s.id\n'),
 ("      e.options.push({id:row.option_id,label:row.label,votes:e.stage==='closed'?row.option_votes:null});","      e.options.push({id:row.option_id,label:row.label,votes:e.stage==='closed'?row.option_votes:null});\n      if(e.includesNpc&&e.stage==='closed')e.npcCounts.push(row.npc_option_votes);"),
 ('hasVoted:!!row.voted,registered:row.registered,cast:row.cast_total,options:[]','''hasVoted:!!row.voted,registered:row.registered,cast:row.cast_total,options:[],
          description:row.npc_description,
          includesNpc:row.npc_description!==null,
          npcRegistered:row.npc_registered,npcCounts:[]'''),
 ("""      if(e.options.length<2 || (e.stage==='closed' && e.options.reduce((n,o)=>n+o.votes,0)!==e.cast)) return unavailable();""","""      if(e.options.length<2 || (e.stage==='closed' && e.options.reduce((n,o)=>n+o.votes,0)!==e.cast)) return unavailable();
      if(e.stage==='closed' && e.includesNpc){
        const npc=e.npcCounts.reduce((a,c)=>a+c,0);
        if(e.npcRegistered!==150||e.npcCounts.some(v=>!Number.isSafeInteger(v)||v<0)||npc>e.npcRegistered)return unavailable();
        e.npcResult={status:'closed',registeredNpc:e.npcRegistered,cast:{players:e.cast,npc,combined:e.cast+npc},
          options:e.options.map((o,i)=>({id:o.id,playerVotes:o.votes,npcVotes:e.npcCounts[i],votes:o.votes+e.npcCounts[i]}))};
      }
      delete e.npcRegistered;
      delete e.npcCounts;"""),
 ('!!user && !!env.XILE_OWNER_UID && user.id===env.XILE_OWNER_UID);','!!user && !!env.XILE_NPC_AI && !!env.XILE_OWNER_UID && user.id===env.XILE_OWNER_UID);'),
 ("Object.keys(input).length!==6", "Object.keys(input).length!==7"),
 ("   const {requestId,sessionTag,opensAt,closesAt}=input;","   const {requestId,sessionTag,opensAt,closesAt}=input;\n   const description=typeof input.description==='string'?input.description.trim():'';"),
 ("!title||[...title].length>150", "!description||[...description].length>1000||!title||[...title].length>150"),
 ("SELECT e.title,e.opens_at,e.closes_at,\n", "SELECT e.title,e.opens_at,e.closes_at,json_extract(n.snapshot,'$.input.text') AS description,\n"),
 ("      WHERE e.id=? AND e.kind='referendum'","      LEFT JOIN civic_npc_pools n ON n.election_id=e.id\n      WHERE e.id=? AND e.kind='referendum'"),
 ("row.title===title&&row.opens_at===opensAt", "row.title===title&&row.description===description&&row.opens_at===opensAt"),
 ("   // One account snapshot", """   if(!env.XILE_NPC_AI)return unavailable();
   const agenda={id,kind:'referendum',text:description,options:options.map((text,i)=>({id:'option-'+(i+1),text}))};
   let pool;
   try{
     const [answer]=await civicNpc.interpret(env.XILE_NPC_AI,[agenda]);
     if(answer.state!=='clear')return reply({error:'未能判断各选项的实际含义。请补充现状和选项差异。'},422);
     if(!answer.options.some((o,i)=>i&&JSON.stringify(o.effects)!==JSON.stringify(answer.options[0].effects)))return reply({error:'无法区分选项的政策效果。请补充具体差异。'},422);
     pool=civicNpc.computeNpcBallots(agenda,answer,crypto.randomUUID());
   }catch{return reply({error:'NPC 语义判断暂不可用，公投尚未发布。'},503);}
   // One account snapshot"""),
 ("   plan.push(db.prepare('INSERT INTO civic_publications(election_id) VALUES(?)').bind(id));","   plan.push(db.prepare('INSERT INTO civic_npc_pools(election_id,snapshot) VALUES(?,?)').bind(id,JSON.stringify(pool)));\n   plan.push(db.prepare('INSERT INTO civic_publications(election_id) VALUES(?)').bind(id));")
 ])
rewrite('elections.html',[
 ('/elections.js?v=m41','/elections.js?v=m42'),
 ('/referendum-admin.js?v=m41','/referendum-admin.js?v=m42'),
 ('            <label>选项','            <label>公投说明<textarea name="description" rows="4" maxlength="1000" placeholder="写明现状、提案，以及各选项会改变什么。" required></textarea></label>\n            <label>选项'),
 ('发布时锁定已注册玩家名册，不含 NPC；发布后不可修改。','发布后锁定玩家名册、提案和 NPC 投票口径。'),
 ('投票期间只显示参与人数；截止后公布得票。不计 NPC 票。','公投计入 NPC 票；截止后分列玩家票、NPC 票与合计。')
 ])
rewrite('referendum-admin.js',[
 ("proposal={title:values.get('title').trim(),","proposal={title:values.get('title').trim(),description:values.get('description').trim(),"),
 ("if(!proposal.title||","if(!proposal.title||!proposal.description||")
 ])
rewrite('elections.js',[
 ("      if (e.stage === 'closed' && sum !== e.cast) return false;","""      if (e.stage === 'closed' && sum !== e.cast) return false;
      if(typeof e.includesNpc!=='boolean'||(e.includesNpc&&(!nonblank(e.description)||e.kind!=='referendum')))return false;
      const n=e.npcResult;
      if(e.includesNpc&&e.stage==='closed'){
        if(n?.status!=='closed'||!count(n.registeredNpc)||!count(n.cast?.npc)||n.cast.npc>n.registeredNpc||
           n.cast.players!==e.cast||n.cast.combined!==e.cast+n.cast.npc||!Array.isArray(n.options)||n.options.length!==e.options.length||
           n.options.some((o,i)=>!o||o.id!==e.options[i].id||o.playerVotes!==e.options[i].votes||!count(o.npcVotes)||o.votes!==o.playerVotes+o.npcVotes)||
           n.options.reduce((a,o)=>a+o.npcVotes,0)!==n.cast.npc)return false;
      }else if(n!==undefined)return false;"""),
 ("'登记 ' + integer(e.registered) + ' 人'), el('span','已投 ' + integer(e.cast) + ' 人'","'登记玩家 ' + integer(e.registered) + ' 人'), el('span','已投玩家 ' + integer(e.cast) + ' 人'"),
 ("    if (e.stage === 'closed') {\n      box.append(el('h3','计票结果'));","""    if(e.includesNpc)box.append(el('p',e.description));
    else if(e.kind==='referendum')box.append(el('p','旧场次：仅计玩家票。','note'));
    if (e.stage === 'closed') {
      const nc=e.npcResult, total=nc?.cast.combined??e.cast;
      box.append(el('h3','计票结果'));
      if(nc)box.append(el('p','玩家 '+nc.cast.players+' 票 · NPC '+nc.cast.npc+' 票 · 合计 '+total+' 票'));"""),
 ("const share = integer(o.votes) + ' 票 · ' + percent(o.votes, e.cast);","""const split=nc?.options.find(x=>x.id===o.id), votes=split?.votes??o.votes;
        const share = integer(votes) + ' 票 · ' + percent(votes, total)
            +(split?'（玩家 '+split.playerVotes+' · NPC '+split.npcVotes+'）':'');"""),
 ("bar.max = e.cast || 1;\n        bar.value = o.votes;","bar.max = total || 1;\n        bar.value = votes;"),
 ("e.cast ? '占比按本场","total ? '占比按本场")
 ])
