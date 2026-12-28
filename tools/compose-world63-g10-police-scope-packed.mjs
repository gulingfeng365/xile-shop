// Write-path candidate composition only; no deployment, permissions, data
// or production operations. Keeps the exact already-published read views.
import {createHash} from 'node:crypto';
export const identityAnchors={"oldId":"const sameIdentity=(p,scope)=>{const i=identity(p);return !!i&&Array.isArray(scope)&&i[0]===scope[0]&&i[1]===scope[1]};","newId":"const sameIdentity=(p,scope)=>{const i=identity(p);return !!i&&Array.isArray(scope)&&scope.length===2&&i[0]===scope[0]&&i[1]===scope[1]};","helpers":"function scopedSubject(p,call){\n const scope=call?.subjectScope;\n return Array.isArray(scope)&&scope.length===2&&sameIdentity(p,scope);\n}\nfunction ownCall(p){\n const call=p?.policeCall;\n if(!call||typeof call!=='object'||!Number.isSafeInteger(call.at)||call.at<0)return null;\n if(Object.hasOwn(call,'subjectScope'))return scopedSubject(p,call)?call:null;\n // Only a first-generation role which still has no CID may see the old\n // unbound summary. This compatibility path does not grant desk authority.\n const current=identity(p);\n return current?.[0]===1&&current[1]===null?call:null;\n}\n","anchors":[{"name":"reviewOfficer","before":"function reviewOfficer(s,id,now,spot){\n const city=policeEmployee(s,id,now);\n if(city==null||s.people[id].work.offSite!==false||\n  spot!==undefined&&spot?.room!==address(city,1).id+':1')return null;\n return city;\n}","after":"function reviewOfficer(s,id,now,spot){\n const city=policeEmployee(s,id,now);\n if(city==null||!identity(s.people[id])||s.people[id].work.offSite!==false||\n  spot!==undefined&&spot?.room!==address(city,1).id+':1')return null;\n return city;\n}"},{"name":"activeReview","before":"function activeReview(s,call,city,now){\n const r=call?.review;\n return city!=null&&r&&typeof r.actor==='string'&&Number.isSafeInteger(r.at)&&r.at>=call.at&&r.at<=now&&\n  Number.isSafeInteger(r.until)&&r.until-r.at===reviewLease&&r.until>now&&reviewOfficer(s,r.actor,now)===city;\n}","after":"function activeReview(s,call,city,now){\n const r=call?.review,scope=r?.actorScope;\n return city!=null&&r&&typeof r.actor==='string'&&Object.hasOwn(s.people,r.actor)&&\n  Array.isArray(scope)&&scope.length===2&&sameIdentity(s.people[r.actor],scope)&&Number.isSafeInteger(r.at)&&r.at>=call.at&&r.at<=now&&\n  Number.isSafeInteger(r.until)&&r.until-r.at===reviewLease&&r.until>now&&reviewOfficer(s,r.actor,now)===city;\n}"},{"name":"handleReview","before":"function handleReview(s,id,a,spot,check,formal){\n check(formal,'仅正式游戏接警台可接手核实');\n const city=reviewOfficer(s,id,s.now,spot??null);\n check(city!=null,'须由已到本市警察局的一楼正式在岗人员操作');\n check(Number.isSafeInteger(a.number)&&a.number>0,'请选择待核实来电');\n const target=Object.entries(s.people).find(([caller,q])=>caller!==id&&q.policeCall?.number===a.number);\n const call=target?.[1]?.policeCall;\n check(reviewLocation(call,s.now)===city&&(!call.subjectScope||sameIdentity(target?.[1],call.subjectScope)),'这条接警记录不存在或未归属本市');\n check(!finishedReview(call,s.now)&&call.dispatch?.resolvedAt==null,'这条接警记录已处理完成');\n check(!dispatchActive(s,target[0],call,s.now),'这条记录已有有效出警任务');\n if(a.op==='dispatchCall'){\n  check(activeReview(s,call,city,s.now)&&call.review.actor===id,'须由本市当前接手核实人员分配');\n  check(!fieldFor(s,id,s.now)&&!(s.people[id].work.post?.until>s.now),'请先完成或退回本人的现有现场勤务');\n  check(sameIdentity(target[1],call.subjectScope)&&identity(s.people[id]),'来电或警员身份已变化；请重新登记');\n  dispatchHistory(call,s.now);\n  call.dispatch={actor:id,actorScope:identity(s.people[id]),dispatchAt:s.now,until:s.now+dispatchLease};\n  s.people[id].work.policeDispatch={caller:target[0],number:call.number,at:s.now};\n  return '已分派本人的现场勤务，尚未出发。';\n }\n if(a.op==='finishCallReview'){\n  check(activeReview(s,call,city,s.now)&&call.review.actor===id,'只有仍在本市值班台的接手人员可以完成初核');\n  call.review.finishedAt=s.now;\n  return '已完成来电初核，未派警。';\n }\n check(!activeReview(s,call,city,s.now),'这条记录已经有人接手核实');\n dispatchHistory(call,s.now);\n call.review={actor:id,at:s.now,until:s.now+reviewLease};\n return '已接手核实这条游戏接警记录，未派警。';\n}","after":"function handleReview(s,id,a,spot,check,formal){\n check(formal,'仅正式游戏接警台可接手核实');\n const city=reviewOfficer(s,id,s.now,spot??null);\n check(city!=null,'须由已到本市警察局的一楼正式在岗人员操作');\n const actorScope=identity(s.people[id]);\n check(actorScope,'当前警员角色身份尚未确认');\n check(Number.isSafeInteger(a.number)&&a.number>0,'请选择待核实来电');\n const target=Object.entries(s.people).find(([caller,q])=>caller!==id&&q.policeCall?.number===a.number);\n const call=target?.[1]?.policeCall;\n check(reviewLocation(call,s.now)===city&&scopedSubject(target?.[1],call),'这条接警记录不存在或未归属本市');\n check(!finishedReview(call,s.now)&&call.dispatch?.resolvedAt==null,'这条接警记录已处理完成');\n check(!dispatchActive(s,target[0],call,s.now),'这条记录已有有效出警任务');\n if(a.op==='dispatchCall'){\n  check(activeReview(s,call,city,s.now)&&call.review.actor===id,'须由本市当前接手核实人员分配');\n  check(!fieldFor(s,id,s.now)&&!(s.people[id].work.post?.until>s.now),'请先完成或退回本人的现有现场勤务');\n  dispatchHistory(call,s.now);\n  call.dispatch={actor:id,actorScope,dispatchAt:s.now,until:s.now+dispatchLease};\n  s.people[id].work.policeDispatch={caller:target[0],number:call.number,at:s.now};\n  return '已分派本人的现场勤务，尚未出发。';\n }\n if(a.op==='finishCallReview'){\n  check(activeReview(s,call,city,s.now)&&call.review.actor===id,'只有仍在本市值班台的接手人员可以完成初核');\n  call.review.finishedAt=s.now;\n  return '已完成来电初核，未派警。';\n }\n check(!activeReview(s,call,city,s.now),'这条记录已经有人接手核实');\n dispatchHistory(call,s.now);\n call.review={actor:id,actorScope,at:s.now,until:s.now+reviewLease};\n return '已接手核实这条游戏接警记录，未派警。';\n}"},{"name":"recordPoliceCall","before":"function recordPoliceCall(s,id,p,a,spot,check,formal){\n check(helpKinds.has(a.kind),'请选择报警事由');\n check(!dispatchActive(s,id,p.policeCall,s.now),'现有出警任务尚未结束，请等待处理或由警员退回');\n check(!p.policeCall||s.now>=p.policeCall.at+180000,'接警台已收到你的请求，请稍后再拨');\n // The caller can reach the in-game desk without a known offence. Location,\n // when present, is only a visual lead, not evidence or authority to dispatch.\n const location=typeof spot?.room==='string'&&[spot.x,spot.y].every(Number.isFinite)\n  ?{room:spot.room,x:Math.round(spot.x),y:Math.round(spot.y)}:null;\n const number=formal&&deskCity(location)!=null?(s.policeDeskSeq=(s.policeDeskSeq??0)+1):null;\n p.policeCall={at:s.now,kind:a.kind,status:'awaiting-review',location,...(number!=null?{number,subjectScope:identity(p)}:{})};\n return location?'游戏接警台已记录，待核实现场。':'游戏接警台已记录；未同步到位置，暂未派警。';\n}","after":"function recordPoliceCall(s,id,p,a,spot,check,formal){\n check(helpKinds.has(a.kind),'请选择报警事由');\n const subjectScope=identity(p),current=ownCall(p);\n check(subjectScope,'当前角色身份尚未确认');\n check(!dispatchActive(s,id,current,s.now),'现有出警任务尚未结束，请等待处理或由警员退回');\n // Review leases can start late and outlive the original caller cooldown.\n const inReview=scopedSubject(p,current)&&current.review?.actor!==id&&current.dispatch?.resolvedAt==null&&\n  !finishedReview(current,s.now)&&activeReview(s,current,reviewLocation(current,s.now),s.now);\n check(!inReview,'现有来电正在核实，请等待本次处理结束后再登记新请求。');\n check(!current||s.now>=current.at+180000,'接警台已收到你的请求，请稍后再拨');\n // The caller can reach the in-game desk without a known offence. Location,\n // when present, is only a visual lead, not evidence or authority to dispatch.\n const location=typeof spot?.room==='string'&&[spot.x,spot.y].every(Number.isFinite)\n  ?{room:spot.room,x:Math.round(spot.x),y:Math.round(spot.y)}:null;\n const number=formal&&deskCity(location)!=null?(s.policeDeskSeq=(s.policeDeskSeq??0)+1):null;\n p.policeCall={at:s.now,kind:a.kind,status:'awaiting-review',location,subjectScope,...(number!=null?{number}:{})};\n return location?'游戏接警台已记录，待核实现场。':'游戏接警台已记录；未同步到位置，暂未派警。';\n}"}]};
export const reviewedQaGate="const __g10QaPolice1147=((address,column,row,WALKING_PRESENCE_MS)=>{\n// Explicit short-lived, default-off QA-only police acceptance grant. No new\n// public route, account, role, presence, ledger or data schema is created.\n// The original manufacturing, website-session and legal-action checks remain.\n\nconst formalQaPoliceEntry=Symbol('formal-qa-police-entry');\nconst minted=new WeakSet();\nconst PATH='/api/world/world63/society',FLAG='owner-approved-qa-police-v1';\nconst HOST=/^qa([1-6])\\.xn--fjqs1p\\.shop$/,UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;\nconst MAX_WINDOW=30*60*1000;\nconst int=x=>Number.isSafeInteger(x)&&x>=0;\nconst text=x=>typeof x==='string'&&x.length>0&&x.length<=160&&x.trim()===x;\nconst exact=(x,keys)=>!!x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));\nconst station=()=>address(0,1);\nconst sceneTile=(x,y)=>int(x)&&int(y)&&column(x)===station().i&&row(y)===station().j;\nconst validTime=(g,now)=>int(now)&&now>=g.startsAt&&now<g.expiresAt;\nconst roleScope=(p,g)=>Array.isArray(g)&&g.length===2&&g[0]===p.generation&&g[1]===p.cid;\nconst denied=(status=403)=>({handled:true,allowed:false,response:Response.json({error:'该独立警务验收未获准此项写入',code:'qa-police-scope-required'},{status,headers:{'Cache-Control':'private, no-store',Vary:'Cookie','X-Content-Type-Options':'nosniff'}})});\nfunction readGrant(env,now){\n if(env?.WORLD63_QA_POLICE_ACTIVE!==FLAG||!text(env.XILE_OWNER_UID))return null;\n try{\n  const g=JSON.parse(env.WORLD63_QA_POLICE_SCOPE);\n  if(!exact(g,['startsAt','expiresAt','caller','officer','scene','requests'])||!int(g.startsAt)||!int(g.expiresAt)||\n   g.expiresAt-g.startsAt>MAX_WINDOW||!validTime(g,now))return null;\n  const person=(p,officer)=>exact(p,officer?['host','uid','cid','generation','role']:['host','uid','cid','generation'])&&\n   HOST.test(p.host)&&text(p.uid)&&text(p.cid)&&int(p.generation)&&p.generation>0&&p.uid!==env.XILE_OWNER_UID&&\n   (!officer||int(p.role)&&p.role<=4);\n  if(!person(g.caller,false)||g.caller.host!=='qa1.xn--fjqs1p.shop'||\n   g.officer!==null&&(!person(g.officer,true)||g.caller.host===g.officer.host||g.caller.uid===g.officer.uid||g.caller.cid===g.officer.cid))return null;\n  const a=g.scene;\n  if(!exact(a,['x','y','radius'])||!sceneTile(a.x,a.y)||!int(a.radius)||a.radius>128)return null;\n  const r=g.requests;\n  if(!exact(r,['call','reviewCall','releaseCall'])||!Object.values(r).every(k=>typeof k==='string'&&UUID.test(k))||\n   new Set(Object.values(r).map(k=>k.toLowerCase())).size!==3)return null;\n  for(const v of [g.caller,g.officer,g.scene,g.requests,g])if(v)Object.freeze(v);\n  return g;\n }catch{return null}\n}\nfunction activePerson(p,w,officer=false){\n return !!p&&p.cid===w.cid&&p.generation===w.generation&&\n  !p.deceased&&p.lifeStatus!=='deceased'&&Number.isFinite(p.health)&&p.health>0&&!p.suspended&&!p.incident&&\n  (!officer||p.firm===1&&p.role===w.role&&p.work&&!p.work.done);\n}\nconst nameOf=w=>'xile_qa_0'+HOST.exec(w.host)[1];\nasync function readRole(db,w){\n const q=await db.prepare(\"SELECT u.username, p.body, EXISTS(SELECT 1 FROM shop_admins a WHERE a.uid=u.id) admin FROM users u JOIN society_entities p ON p.kind='people' AND p.entity_id=u.id WHERE u.id=?\").bind(w.uid).first();\n if(q?.username!==nameOf(w)||q.admin!==0)return null;\n try{return JSON.parse(q.body)}catch{return null}\n}\nconst cleanCall=(g)=>({type:'legal',op:'call',kind:'help',request:g.requests.call});\nconst cleanOfficer=(g,op,number)=>({type:'legal',op,number,request:g.requests[op]});\nfunction validBody(b,isCaller){\n return typeof b?.request==='string'&&UUID.test(b.request)&&b.type==='legal'&&\n  (isCaller?exact(b,['type','op','kind','request'])&&b.op==='call'&&b.kind==='help':\n   exact(b,['type','op','number','request'])&&['reviewCall','releaseCall'].includes(b.op)&&int(b.number)&&b.number>0);\n}\nconst atScene=(g,at)=>at?.room==='street'&&sceneTile(at.x,at.y)&&Math.hypot(at.x-g.scene.x,at.y-g.scene.y)<=g.scene.radius;\nconst atDesk=at=>at?.room===station().id+':1'&&int(at.x)&&at.x<=839&&int(at.y)&&at.y<=559;\nconst sessionToken=req=>req.headers.get('cookie')?.split(/;\\s*/).find(x=>x.startsWith('__Host-xile_session='))?.slice('__Host-xile_session='.length);\nasync function tokenHash(token){\n const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));\n return Array.from(new Uint8Array(h),v=>v.toString(16).padStart(2,'0')).join('');\n}\n// Invoke only when the unchanged manufacturing gate has refused a QA write.\n// Other hosts, APIs (including presence), methods, and actions stay refused.\nasync function gateQaPoliceWrite(req,env,authorize,now=Date.now){\n const u=new URL(req.url),g=readGrant(env,now());\n if(!g||u.protocol!=='https:'||u.port||u.pathname!==PATH||req.method!=='POST'||u.hash||\n  u.search!==''&&u.search!=='?crew=0,0'||req.headers.get('origin')!==u.origin||\n  req.headers.get('content-type')!=='application/json'||req.headers.get('X-Xile-Map-Mode')!=='national-63'||typeof authorize!=='function'||!env.XILE_DB?.prepare)return denied();\n const isCaller=u.hostname===g.caller.host,w=isCaller?g.caller:g.officer;\n if(!w||w.host!==u.hostname)return denied();\n try{\n  const uid=await authorize(req,env);\n  if(typeof uid!=='string'||uid!==w.uid)return denied();\n  const token=sessionToken(req);\n  if(!token)return denied();\n  const raw=await req.clone().text();\n  if(raw.length>800)return denied(413);\n  let b;try{b=JSON.parse(raw)}catch{return denied(400)}\n  if(!validBody(b,isCaller)||!activePerson(await readRole(env.XILE_DB,w),w,!isCaller)||!validTime(g,now()))return denied();\n  const command=Object.freeze(isCaller?cleanCall(g):cleanOfficer(g,b.op,b.number));\n  const proof=Object.freeze({g,uid,w,isCaller,originalRequest:b.request,command,sessionHash:await tokenHash(token)});\n  minted.add(proof);\n  return {handled:true,allowed:true,proof};\n }catch{return denied(503)}\n}\nfunction qaPoliceCommand(proof,user,command,formal){\n if(!minted.has(proof)||formal!==true||user!==proof.uid||!validBody(command,proof.isCaller)||\n  command.request!==proof.originalRequest||command.op!==proof.command.op||\n  (proof.isCaller?command.kind!==proof.command.kind:command.number!==proof.command.number))return null;\n return proof.command;\n}\nconst receipt=(db,uid,id)=>db.prepare('SELECT command,delta,version,world_ms FROM society_receipts WHERE actor=? AND request_id=?').bind(uid,id).first();\nconst exactReceipt=(r,c,v)=>r?.command===JSON.stringify(c)&&r.delta===0&&int(r.version)&&r.version<=v&&int(r.world_ms);\nfunction relatedCall(s,g,rec,version){\n const p=s.people[g.caller.uid],c=p?.policeCall;\n return activePerson(p,g.caller)&&exactReceipt(rec,cleanCall(g),version)&&!!c&&\n  c.kind==='help'&&int(c.number)&&c.number>0&&c.at===rec.world_ms&&roleScope(p,c.subjectScope)&&atScene(g,c.location)&&\n  Object.values(s.people).filter(person=>person?.policeCall?.number===c.number).length===1?c:null;\n}\nfunction originalDispatch(s,g,c){\n const d=c?.dispatch,p=s.people[g.officer?.uid],ref=p?.work?.policeDispatch;\n return d&&d.actor===g.officer?.uid&&roleScope(p,d.actorScope)&&d.resolvedAt==null&&d.interruptedAt==null&&\n  int(d.dispatchAt)&&int(d.until)&&d.dispatchAt>=c.at&&d.dispatchAt<=s.now&&d.until>s.now&&\n  ref?.caller===g.caller.uid&&ref.number===c.number&&ref.at===d.dispatchAt?d:null;\n}\n// Evaluated on each actual CAS snapshot, *after* advancing the ordinary clock\n// and obtaining the existing walking sample. It never creates an arrival.\nasync function checkQaPoliceCommand(db,proof,s,version,at,replay,now=Date.now){\n if(!minted.has(proof)||!validTime(proof.g,now())||\n  !activePerson(s.people[proof.uid],proof.w,!proof.isCaller))return null;\n const {g,command:c,uid,w}=proof,own=await receipt(db,uid,c.request);\n if(replay!==!!own||own&&!exactReceipt(own,c,version))return null;\n // A successful explicit release closes the grant; even a fresh request\n // cannot start a second case. Unlike a return receipt, this is not a new action.\n if(g.officer&&await receipt(db,g.officer.uid,g.requests.releaseCall))return null;\n const from=await receipt(db,g.caller.uid,g.requests.call);\n const target=relatedCall(s,g,from,version);\n if(proof.isCaller){\n  if(replay){if(!target)return null}\n  else if(from||s.people[uid].policeCall!=null||!atScene(g,at))return null;\n }else{\n  if(!target||target.number!==c.number)return null;\n  if(c.op==='reviewCall'){if(!atDesk(at)||s.people[uid].work.offSite!==false)return null}\n  else{\n   // This narrow grant never dispatches. A release needs a pre-existing\n   // same-case original dispatch by this actor, and its native zero-delta receipt.\n   const d=originalDispatch(s,g,target);\n   if(!d)return null;\n   const q=await db.prepare(\"SELECT COUNT(*) n FROM society_receipts WHERE actor=? AND world_ms=? AND delta=0 AND version<=? AND CASE WHEN json_valid(command) THEN json_extract(command,'$.type')='legal' AND json_extract(command,'$.op')='dispatchCall' AND json_extract(command,'$.number')=? AND json_extract(command,'$.request')=request_id ELSE 0 END\").bind(uid,d.dispatchAt,version,c.number).first();\n   if(q?.n!==1)return null;\n  }\n }\n if(!validTime(g,now()))return null;\n // Bind expiration, authenticated current session, dedicated identity, no admin\n // role and exact same walking location into the existing receipt CAS itself.\n // State changes already race through society_guard; presence and account\n // tables can update independently, so these are checked by SQL at commit.\n let sql=\"CAST(unixepoch('subsec')*1000 AS INTEGER)>=? AND CAST(unixepoch('subsec')*1000 AS INTEGER)<? AND EXISTS(SELECT 1 FROM sessions WHERE token_hash=? AND user_id=? AND julianday(expires_at)>julianday('now'))\";\n const bind=[g.startsAt,g.expiresAt,proof.sessionHash,uid];\n const people=proof.isCaller?[w]:[g.caller,w];\n for(const person of people){\n  sql+=\" AND EXISTS(SELECT 1 FROM users u JOIN society_entities e ON e.kind='people' AND e.entity_id=u.id WHERE u.id=? AND u.username=? AND NOT EXISTS(SELECT 1 FROM shop_admins a WHERE a.uid=u.id) AND json_extract(e.body,'$.cid')=? AND json_extract(e.body,'$.generation')=?)\";\n  bind.push(person.uid,nameOf(person),person.cid,person.generation);\n }\n if(c.op!=='releaseCall'&&!replay){\n  sql+=\" AND EXISTS(SELECT 1 FROM society_presence WHERE actor=? AND room=? AND x=? AND y=? AND vehicle=0 AND seen>CAST(unixepoch('subsec')*1000 AS INTEGER)-? AND seen<=CAST(unixepoch('subsec')*1000 AS INTEGER))\";\n  bind.push(uid,at.room,at.x,at.y,WALKING_PRESENCE_MS);\n }\n return {sql,bind};\n}\nreturn {formalQaPoliceEntry,gateQaPoliceWrite,qaPoliceCommand,checkQaPoliceCommand};\n})(e0,p2,V0,hh);\n";
export const existingQaWiring=["async function j7(e,t=null,n=null,r,o=!1){\nconst __g10QaProof1147=e[__g10QaPolice1147.formalQaPoliceEntry];if(__g10QaProof1147){n=__g10QaPolice1147.qaPoliceCommand(__g10QaProof1147,t,n,e[u2]===!0);if(!n)throw new d0(\"警务验收范围不匹配\");}\nlet i=e[u2]===!0?D2:null","let x=!m&&ic(h,u,y,e[u2]===!0),G=0,H=!1,B,parkingFence,__g10QaFence1147;if(n){let R=await l(\"SELECT command,version FROM society_receipts WHERE actor=? AND request_id=?\",t,n.request).first();","if(R){if(f.version<R.version)continue;H=!0;if(__g10QaProof1147&&!await __g10QaPolice1147.checkQaPoliceCommand(A,__g10QaProof1147,h,f.version,await l(\"SELECT room,x,y,alias FROM society_presence WHERE actor=? AND vehicle=0 AND seen>?\",t,u4()).first(),true))throw new d0(\"警务验收范围已结束或变更\");}else{if(e.SOCIETY===\"sandbox\"&&e.SOCIETY_WORLD_EVENTS===\"isolated\"&&e.SOCIETY_WORLD_EVENT_ARCHIVE===\"auto-isolated\")","if(__g10QaProof1147){__g10QaFence1147=await __g10QaPolice1147.checkQaPoliceCommand(A,__g10QaProof1147,h,f.version,S,false);if(!__g10QaFence1147)throw new d0(\"警务验收范围已结束或变更\");}\nif(pursuitBefore&&[\"dispatch\",\"pursuit\"].includes(pursuitBefore.stage)&&S&&S.room===pursuitBefore.room&&u>=pursuitBefore.arrival&&!h.people[t].incident&&!h.people[t].armory?.case||(G=pt(h,t,n,",")),__g10QaProof1147&&(G!==0||B)&&(()=>{throw new d0(\"警务验收不得改变资产\")})(),r0&&Wt(h.people[t],{command:n,before:r0,amount:G,worldMs:u}),X&&pn(h,{actor:t,command:n,delta:G,worldMs:u,","let R=(f?.version||0)+1,S=n&&!H;const __g10QaReceiptFence1147=__g10QaFence1147??parkingFence;try{await A.batch([S&&__g10QaReceiptFence1147?l(\"INSERT INTO society_receipts VALUES(?,?,?,?,CASE WHEN \"+__g10QaReceiptFence1147.sql+\" THEN ? ELSE -1 END,?)\",t,n.request,JSON.stringify(n),G,...__g10QaReceiptFence1147.bind,R,u):l(\"INSERT INTO society_receipts VALUES(?,?,?,?,?,?)\"","const qaGate=await _xlQaManufacturingGate(r,o,A2);let __g10QaOwnerGrant1147;if(qaGate.handled&&!qaGate.allowed){__g10QaOwnerGrant1147=await __g10QaPolice1147.gateQaPoliceWrite(r,o,A2);if(!__g10QaOwnerGrant1147.allowed)return qaGate.response;}","[_xlManufacturingPresence.formalManufacturingPresenceEntry]:_mfgEntry,[u2]:!0,[__g10QaPolice1147.formalQaPoliceEntry]:__g10QaOwnerGrant1147?.proof}))"];
const feedback='游戏事件已受理；本回执不确认警员出勤或到场。';
const escaped=s=>[...s].map(c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0')).join('');
function acceptanceProof(source){
 // Reuse the already-published #1094 direct/compiled return guard.
 const lower=source.toLowerCase(),variants=[feedback,escaped(feedback)],hits=[];
 for(let style=0;style<variants.length;style++){
  const word=variants[style].toLowerCase();let i=-1;
  while((i=lower.indexOf(word,i+1))>=0)hits.push({i,style});
 }
 if(hits.length!==1)throw Error('already-published acceptance wording missing or ambiguous');
 const {i,style}=hits[0],literal=source.slice(i,i+variants[style].length),quote=source[i-1];
 if(!['"',"'"].includes(quote)||source[i+literal.length]!==quote)throw Error('prior acceptance is not same literal');
 const preceding=lower.slice(Math.max(0,i-3400),i-1),anchor=x=>preceding.includes((style===0?x:escaped(x)).toLowerCase());
 const decoded=preceding.replace(/\\u([a-f0-9]{4})/g,(_,v)=>String.fromCharCode(parseInt(v,16)));
 const direct=/\breturn\s*$/.test(decoded);
 const compiled=/\breturn\b[\s\S]{0,900}\b[a-z_$][\w$]*\([a-z_$][\w$]*===['"]accepted['"],['"]当事人记录不存在['"]\),\s*$/.test(decoded);
 if(!(direct||compiled)||!anchor('当事人记录不存在')||!anchor('事件已受理')||!anchor('对应条文已经变更'))throw Error('prior acceptance handler differs');
 return quote+literal+quote;
}
const previous=(()=>{const priorDesk="async function caseDesk(db,s,id,{worldMs,paused},formal=false){\n function scopedSubject(p,call){\n  const scope=call?.subjectScope;\n  return Array.isArray(scope)&&scope.length===2&&sameIdentity(p,scope);\n }\n function ownCall(p){\n  const call=p?.policeCall;\n  if(!call||typeof call!=='object'||!Number.isSafeInteger(call.at)||call.at<0)return null;\n  if(Object.hasOwn(call,'subjectScope'))return scopedSubject(p,call)?call:null;\n  // Only a first-generation role which still has no CID may see the old\n  // unbound summary. This compatibility path does not grant desk authority.\n  const current=identity(p);\n  return current?.[0]===1&&current[1]===null?call:null;\n }\n const presence=actor=>db.prepare('SELECT room,x,y,alias FROM society_presence WHERE actor=? AND vehicle=0 AND seen>?')\n  .bind(actor,walkingPresenceSince()).first();\n const at=await presence(id);\n const me=Object.hasOwn(s.people,id)?s.people[id]:null;\n const clocked={...s,now:worldMs},law=codeView(s,me??{});\n const own=ownCall(me),currentSubject=formal&&scopedSubject(me,own);\n const incomingCity=currentSubject?reviewLocation(own,worldMs):null;\n const finished=incomingCity!=null&&finishedReview(own,worldMs);\n const activeField=formal?fieldFor(s,id,worldMs):null;\n const assigned=!finished&&activeReview(s,own,incomingCity,worldMs)&&\n  reviewOfficer(s,own.review.actor,worldMs,(await presence(own.review.actor))??null)===incomingCity;\n const city=formal?reviewOfficer(s,id,worldMs,at??null):null;\n const queue=city==null?null:Object.entries(s.people).flatMap(([caller,p])=>{\n  const q=p.policeCall;\n  if(caller===id||reviewLocation(q,worldMs)!==city||!scopedSubject(p,q)||finishedReview(q,worldMs)||q.dispatch?.resolvedAt!=null||dispatchActive(s,caller,q,worldMs))return [];\n  const active=activeReview(s,q,city,worldMs);\n  return !active||q.review.actor===id\n   ?[{number:q.number,at:q.at,reason:helpKinds.get(q.kind),...(active?{mine:true}:{})}]:[];\n }).sort((a,b)=>Number(!!b.mine)-Number(!!a.mine)||a.at-b.at||a.number-b.number).slice(0,12);\n const d=currentSubject?own.dispatch:null;\n const dispatchStatus=d?(d.resolvedAt!=null?'dispatch-completed':\n  d.interruptedAt!=null||!dispatchActive(s,id,own,worldMs)?'dispatch-interrupted':\n  d.arrivedAt!=null?'dispatch-arrived':d.departedAt!=null?'dispatch-departed':'dispatch-assigned'):null;\n const stages=d?{dispatchAt:d.dispatchAt,...(d.departedAt!=null?{departedAt:d.departedAt}:{}),\n  ...(d.arrivedAt!=null?{arrivedAt:d.arrivedAt}:{}),...(d.resolvedAt!=null?{resolvedAt:d.resolvedAt}:{}),\n  ...(dispatchStatus==='dispatch-interrupted'?{interruptedAt:d.interruptedAt??Math.min(worldMs,d.until)}:{})}:{};\n const field=activeField?.call,fd=field?.dispatch;\n const fieldAssignment=formal&&field&&fd?{number:field.number,at:field.at,reason:helpKinds.get(field.kind),\n  stage:fd.arrivedAt!=null?'arrived':fd.departedAt!=null?'departed':'assigned',city:reviewLocation(field,worldMs),\n  x:field.location.x,y:field.location.y,dispatchAt:fd.dispatchAt,\n  ...(fd.departedAt!=null?{departedAt:fd.departedAt}:{}),...(fd.arrivedAt!=null?{arrivedAt:fd.arrivedAt}:{})}:null;\n return {paused,atScene:!!at,invitations:invitations(clocked,id),reports:publicCases(clocked,at,195),\n  ...(own&&helpKinds.has(own.kind)?{call:{at:own.at,reason:helpKinds.get(own.kind),\n   status:dispatchStatus||(finished?'review-completed':assigned?'review-assigned':'awaiting-review'),locationAttached:!!own.location,\n   ...(dispatchStatus?stages:finished?{completedAt:own.review.finishedAt}:assigned?{assignedAt:own.review.at}:{})}}:{}),\n  ...(fieldAssignment?{fieldAssignment}:{}),\n  ...(queue?{reviewQueue:queue}:{}),revision:law.revision,statutes:law.statutes};\n}\n";
const checkNearby=(()=>{const projectionGuards=['policeDispatch,policeReturn,...work','privatePoliceService'];
const nearbyPrivateKeys=['onlineSince','drive','registeredMotion','_deskPresenceProof','policeTrace'];
const nearbyRowKeys=['detail','scene','contest','carried','armory','leisure'];
const identifier='[A-Za-z_$][\\w$]*';
const flatFields='[\\w$,:.\\s]{1,2048}';
const field=new RegExp('^('+identifier+')(?:\\s*:\\s*('+identifier+'))?$');
const restField=new RegExp('^\\.\\.\\.\\s*('+identifier+')$');
// Restrict this proof to the known nearby-map projection: a flat row
// destructure and direct JSON rest, then an object spreading ONLY those two
// filtered rests. Property order and local aliases may vary after packing.
const nearbyProjection=new RegExp(
 '\\blegalStage\\s*:\\s*'+identifier+'\\?\\.stage\\s*,\\s*nearby\\s*:\\s*'+identifier+'\\.map\\s*\\(\\s*\\(\\s*\\{('+flatFields+')\\}\\s*\\)\\s*=>\\s*\\{\\s*'+
 '(?:let|const|var)\\s*\\{('+flatFields+')\\}\\s*=\\s*JSON\\.parse\\s*\\(\\s*('+identifier+')\\s*\\|\\|\\s*(?:"\\{\\}"|\'\\{\\}\')\\s*\\)\\s*'+
 '(?:;\\s*(?:let|const|var)\\s+|,\\s*)('+identifier+')\\s*=\\s*\\{\\s*\\.\\.\\.('+identifier+')\\s*,\\s*\\.\\.\\.('+identifier+')\\s*\\}', 'g');
function parseRest(pattern){
 const pieces=pattern.split(',').map(p=>p.trim());
 const rest=restField.exec(pieces.pop()??'')?.[1];
 if(!rest)return null;
 const fields=new Map(),bindings=new Set([rest]);
 for(const piece of pieces){
  const m=field.exec(piece);
  if(!m)return null;
  const [,name,alias]=m,binding=alias??name;
  if(fields.has(name)||bindings.has(binding))return null;
  fields.set(name,binding);bindings.add(binding);
 }
 return {fields,rest,bindings};
}
// The supported callback finishes by returning that same projected object.
// Fail closed on direct later use of removed bindings, on a different
// top-level return, or on unexpected lexical structure. This bounded
// source-shape proof is not a substitute for review of unrelated modules.
function projectedReturn(source,start,item,forbidden){
 const tokens=/\s+|\/\/[^\r\n]*|\/\*[\s\S]*?\*\/|'(?:\\[\s\S]|[^'\\\r\n])*'|"(?:\\[\s\S]|[^"\\\r\n])*"|[A-Za-z_$][\w$]*|[0-9]+|[{}()[\].,:;!?~%+*=/|&<>^-]/y;
 tokens.lastIndex=start;
 let depth=1,returned=0;
 while(tokens.lastIndex-start<=32768){
  const t=tokens.exec(source)?.[0];
  if(!t)return false;
  if(!t.trim()||t.startsWith('//')||t.startsWith('/*'))continue;
  if(returned===1){if(t!==item)return false;returned=2;continue}
  if(returned===2&&t===';'){returned=3;continue}
  if(returned&&t!=='}')return false;
  if(t==='{'){depth++;continue}
  if(t==='}'){
   if(--depth===0)return returned>=2&&/^\s*\)/.test(source.slice(tokens.lastIndex,tokens.lastIndex+32));
   continue;
  }
  if(t==='return'&&depth===1){
   const tail=source.slice(tokens.lastIndex,tokens.lastIndex+item.length+128);
   const spacing=/^[ \t]+/.exec(tail);
   if(!spacing||!tail.slice(spacing[0].length).startsWith(item))return false;
   returned=1;continue;
  }
  if(forbidden.has(t)||((t.startsWith("'")||t.startsWith('"'))&&forbidden.has(t.slice(1,-1))))return false;
 }
 return false;
}
function hasNearbyPrivateProjection(source){
 const hits=[...source.matchAll(nearbyProjection)];
 if(hits.length!==1)return false;
 const [whole,rowPattern,detailPattern,parsed,item,rowRest,appearanceRest]=hits[0];
 const row=parseRest(rowPattern),appearance=parseRest(detailPattern);
 if(!row||!appearance||nearbyRowKeys.some(k=>!row.fields.has(k))||nearbyPrivateKeys.some(k=>!appearance.fields.has(k))||
    row.fields.get('detail')!==parsed||row.rest!==rowRest||appearance.rest!==appearanceRest||
    row.bindings.has(item)||appearance.bindings.has(item)||[...appearance.bindings].some(v=>row.bindings.has(v)))return false;
 return projectedReturn(source,hits[0].index+whole.length,item,new Set([parsed,...nearbyPrivateKeys.map(k=>appearance.fields.get(k)),...nearbyPrivateKeys]));
}

 return source=>projectionGuards.every(g=>source.includes(g))&&hasNearbyPrivateProjection(source);
})();
const checkOwner=(()=>{const ownerPoliceReadBlock=" {\n  // Only change the owner's case children. Existing client reference\n  // strings remain unchanged until a separately approved reference plan.\n  const ownCase=visible.armory?.case;\n  if(ownCase&&typeof ownCase==='object'&&!Array.isArray(ownCase)&&(Object.hasOwn(ownCase,'units')||Object.hasOwn(ownCase,'leadOfficer'))){\n   const sceneNumber=(value,min,max)=>Number.isSafeInteger(value)&&value>=min&&value<=max?value:null;\n   const ownUnit=raw=>{\n    if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;\n    const condition=sceneCondition(raw,0);\n    const meter=condition.shield;\n    const shield=sceneNumber(meter?.value??raw.vitals?.natural,0,140);\n    const shieldMax=sceneNumber(meter?.max??30,0,140);\n    const recover=sceneNumber(raw.combatRecoverAt||raw.combatKnockdown?.until,0,Number.MAX_SAFE_INTEGER);\n    const publicUnit={health:sceneNumber(condition.health?.value,0,100),shield:shield!==null&&shieldMax!==null&&shield<=shieldMax?shield:null,shieldMax,\n     injury:['minor','major','requires-care'].includes(condition.injury)?condition.injury:null,down:!!(raw.down||raw.combatKnockdown),recoverAt:recover,recoverRealMs:10000};\n    if(typeof raw.id==='string')publicUnit.id=raw.id;\n    for(const axis of ['x','y'])if(Number.isFinite(raw[axis]))publicUnit[axis]=raw[axis];\n    for(const flag of ['armed','cruiser','hat'])if(typeof raw[flag]==='boolean')publicUnit[flag]=raw[flag];\n    if(['patrol','armed','tactical'].includes(raw.role))publicUnit.role=raw.role;\n    if(raw.kind==='police')publicUnit.kind=raw.kind;\n    if(raw.job==='警员')publicUnit.job=raw.job;\n    if(raw.color==='#365781')publicUnit.color=raw.color;\n    return publicUnit;\n   };\n   const projectedCase={...ownCase};\n   if(Object.hasOwn(ownCase,'units'))projectedCase.units=Array.isArray(ownCase.units)?ownCase.units.map(ownUnit).filter(Boolean):[];\n   if(Object.hasOwn(ownCase,'leadOfficer'))projectedCase.leadOfficer=ownUnit(ownCase.leadOfficer);\n   visible.armory={...visible.armory,case:projectedCase};\n  }\n }\n";
const id='[A-Za-z_$][\\w$]*';
const fields='[\\w$,:.\\s]{1,4096}';
const assignment=new RegExp('\\b('+id+')\\.sceneCondition\\s*=\\s*('+id+')\\s*\\(\\s*('+id+')\\s*,\\s*('+id+')\\s*,\\s*(?:true|!0)\\s*\\)\\s*;','g');
const bind=new RegExp('^('+id+')(?:\\s*:\\s*('+id+'))?$');
const tailRest=new RegExp('^\\.\\.\\.\\s*('+id+')$');
const escape=x=>x.replace(/[.*+?^$\{\}()|[\]\\]/g,'\\$&');
const hash=x=>createHash('sha256').update(x).digest('hex');
function exact(source,expected){
 if(typeof source!=='string'||!/^[a-f0-9]{64}$/.test(expected)||hash(source)!==expected)
  throw new Error('exact Worker main SHA required');
}
function destructure(pattern){
 const pieces=pattern.split(',').map(x=>x.trim()),rest=tailRest.exec(pieces.pop()??'')?.[1];
 if(!rest)return null;
 const names=new Set(),bindings=new Set([rest]);
 for(const item of pieces){
  const found=bind.exec(item);
  if(!found)return null;
  const [,name,alias]=found,binding=alias??name;
  if(names.has(name)||bindings.has(binding))return null;
  names.add(name);bindings.add(binding);
 }
 return {names,rest};
}
const localNames=new Set(['ownCase','sceneNumber','ownUnit','raw','condition','meter','shield','shieldMax','recover','publicUnit','axis','flag','projectedCase','value','min','max']);
function requireOwnerContext(source,match){
 const [,visible,condition,person,world]=match;
 if(localNames.has(visible)||localNames.has(condition)||visible===condition)throw new Error('unexpected projection alias');
 const prefix=source.slice(Math.max(0,match.index-8192),match.index);
 const roots=[...prefix.matchAll(new RegExp('\\bfunction\\s+'+id+'\\s*\\(\\s*'+escape(person)+'\\s*,\\s*'+escape(world)+'\\s*\\)\\s*\\{\\s*(?:const|let|var)\\s*\\{('+fields+')\\}\\s*=\\s*'+escape(person)+'\\s*;','g'))]
  .filter(m=>{const x=destructure(m[1]);return x?.rest===visible&&['vitals','privatePoliceService','policeCall','municipalCases','privatePaidShifts'].every(key=>x.names.has(key))});
 if(roots.length!==1)throw new Error('same owner private root proof required');
 const ownerBody=prefix.slice(roots[0].index+roots[0][0].length);
 if(/\\bfunction\\b/.test(ownerBody))throw new Error('owner boundary changed unexpectedly');
 const v=escape(visible);
 const guard=[...ownerBody.matchAll(new RegExp('\\b(?:const|let|var)\\s*\\{('+fields+')\\}\\s*=\\s*'+v+'\\.work\\s*;\\s*'+v+'\\.work\\s*=\\s*('+id+')(?=\\s*[;}])','g'))];
 const exactWork=guard.filter(m=>{const item=destructure(m[1]);return item?.rest===m[2]&&item.names.has('policeDispatch')&&item.names.has('policeReturn')});
 if(exactWork.length!==1)throw new Error('same owner prior #1061 work proof required');
 return {visible,condition};
}
function projection(source){
 const candidates=[...source.matchAll(assignment)].flatMap(match=>{
  try{return [{match,...requireOwnerContext(source,match)}]}catch{return []}
 });
 if(candidates.length!==1)throw new Error('unique owner playerView boundary required');
 const {match,visible,condition}=candidates[0];
 const text=ownerPoliceReadBlock.trimEnd().replace(/\b(?:visible|sceneCondition)\b/g,name=>name==='visible'?visible:condition);
 return {offset:match.index+match[0].length,insert:'\n'+text+'\n'};
}

 return source=>{
  const {offset,insert}=projection(source);
  if(source.slice(offset,offset+insert.length)!==insert)throw Error('prior #1144 exact owner block missing');
  const owners=[...source.matchAll(assignment)].flatMap(match=>{try{return [{match,...requireOwnerContext(source,match)}]}catch{return []}});
  if(owners.length!==1)throw Error('prior owner root ambiguous');
  const [_,visible,condition,person,world]=owners[0].match;
  const prefix=source.slice(Math.max(0,owners[0].match.index-8192),owners[0].match.index);
  const roots=[...prefix.matchAll(new RegExp('\\bfunction\\s+'+id+'\\s*\\(\\s*'+escape(person)+'\\s*,\\s*'+escape(world)+'\\s*\\)\\s*\\{\\s*(?:const|let|var)\\s*\\{('+fields+')\\}\\s*=\\s*'+escape(person)+'\\s*;','g'))]
   .filter(m=>{const r=destructure(m[1]);return r?.rest===visible&&r.names.has('waterRescue')&&['vitals','privatePoliceService','policeCall','municipalCases','privatePaidShifts'].every(k=>r.names.has(k))});
  if(roots.length!==1||source.split(roots[0][0]).length!==2)throw Error('prior #1105 water root not unique');
  return {owner:insert,water:roots[0][0]};
 };
})();
const hash=x=>createHash('sha256').update(x).digest('hex');
const once=(s,k)=>{const a=s.indexOf(k);return a>=0&&a===s.lastIndexOf(k)};
function exact(source,expected){
 if(typeof source!=='string'||!/^[a-f0-9]{64}$/.test(expected)||hash(source)!==expected)throw Error('exact active main SHA required');
}
function replaceOne(source,old,next){
 if(!once(source,old))throw Error('missing or ambiguous packed source anchor');
 return source.replace(old,()=>next);
}
function prior(source){
 if(!once(source,priorDesk)||!checkNearby(source))throw Error('prior #1087/#1061 protection not verified');
 const owner=checkOwner(source),mfgStart='const _xlQaManufacturingGate=(()=>{',mfgEnd='return gateQaManufacturingWrite})();';
 if(!once(source,mfgStart)||!once(source,mfgEnd))throw Error('prior manufacturing guard ambiguous');
 const start=source.indexOf(mfgStart),end=source.indexOf(mfgEnd,start);
 if(end<start)throw Error('prior manufacturing guard missing');
 return {owner:owner.owner,water:owner.water,mfg:source.slice(start,end+mfgEnd.length)};
}

 return source=>prior(source);
})();
const sha=x=>createHash('sha256').update(x).digest('hex');
const once=(s,k)=>{const a=s.indexOf(k);return a>=0&&a===s.lastIndexOf(k)};
function exact(source,expected){
 if(typeof source!=='string'||!/^[a-f0-9]{64}$/.test(expected)||sha(source)!==expected)throw Error('exact active main SHA required');
}
function one(source,old,next){
 if(!once(source,old))throw Error('missing or ambiguous formal scope anchor');
 return source.replace(old,()=>next);
}
const gateStart='const __g10QaPolice1147=((address,column,row,WALKING_PRESENCE_MS)=>{';
const gateEnd='})(e0,p2,V0,hh);\n';
export const legacyHealthApproval=Object.freeze({"sourceCommit":"f44e9995abf3254facd3d02e63ece5537b76dfdc","mergeCommit":"a219dd99960e2d93256848de7fc84d2f4056cd22","before":"function activePerson(p,w,officer=false){\n return !!p&&p.cid===w.cid&&p.generation===w.generation&&\n  !p.deceased&&p.lifeStatus!=='deceased'&&Number.isFinite(p.health)&&p.health>0&&!p.suspended&&!p.incident&&\n  (!officer||p.firm===1&&p.role===w.role&&p.work&&!p.work.done);\n}","after":"function activePerson(p,w,officer=false){\n return !!p&&p.cid===w.cid&&p.generation===w.generation&&\n  !p.deceased&&p.lifeStatus!=='deceased'&&!p.suspended&&!p.incident&&\n  !Object.hasOwn(p,'combatKnockdown')&&!Object.hasOwn(p,'combatInjuredAt')&&!Object.hasOwn(p,'combatRecoverAt')&&p.sceneHazard?.rescue==null&&\n  (!Object.hasOwn(p,'health')||Number.isSafeInteger(p.health)&&p.health>=1&&p.health<=100)&&\n  (!officer||p.firm===1&&p.role===w.role&&p.work&&!p.work.done);\n}"});
function preserve(source){
 // Only the already-approved complete #1148 activePerson delta is accepted.
 // No caller-supplied variant can relax the existing QA gate proof.
 if(!once(reviewedQaGate,legacyHealthApproval.before))throw Error('reviewed legacy health anchor not unique');
 const approvedHealth=reviewedQaGate.replace(legacyHealthApproval.before,()=>legacyHealthApproval.after);
 const old=previous(source);
 const feedbackLiteral=acceptanceProof(source);
 if(existingQaWiring.some(k=>!once(source,k)))throw Error('existing QA native scope/receipt wiring differs');
 if(!once(source,gateStart)||!once(source,gateEnd))throw Error('existing QA gate module not unique');
 const off=source.indexOf(gateStart),end=source.indexOf(gateEnd,off);
 if(end<off)throw Error('existing QA gate module boundary not valid');
 const gate=source.slice(off,end+gateEnd.length);
 if(gate!==reviewedQaGate&&gate!==approvedHealth)throw Error('existing QA gate differs from reviewed #1147/#1148 approval');
 const healthCommit=gate===approvedHealth?legacyHealthApproval.sourceCommit:null;
 return {...old,gate,feedbackLiteral,healthCommit};
}
const localBefore=identityAnchors.oldId+'\nconst finalDispatch=';
const outerBefore=identityAnchors.oldId+'\n'+identityAnchors.helpers+'const finalDispatch=';
const finalIdentity=identityAnchors.newId+'\n'+identityAnchors.helpers+'const finalDispatch=';
function makeSteps(source){
 const local=once(source,localBefore),outer=once(source,outerBefore);
 if(local===outer)throw Error('unambiguous existing read helper layout required');
 const variant=local?'local-read-helpers':'existing-outer-read-helpers';
 const scopedCount=source.split('function scopedSubject(p,call)').length-1;
 const ownCount=source.split('function ownCall(p)').length-1;
 if(scopedCount!==(local?1:2)||ownCount!==(local?1:2))throw Error('unexpected shared helper scope');
 return {variant,steps:[{before:local?localBefore:outerBefore,after:finalIdentity},...identityAnchors.anchors]};
}
function inverse(source,variant){
 if(!['local-read-helpers','existing-outer-read-helpers'].includes(variant))throw Error('prior helper layout required');
 const steps=[{before:variant==='local-read-helpers'?localBefore:outerBefore,after:finalIdentity},...identityAnchors.anchors];
 let result=source;
 for(const p of steps.slice().reverse())result=one(result,p.after,p.before);
 return result;
}
export function composeFormalPoliceScope(source,expected){
 exact(source,expected);const old=preserve(source),{variant,steps}=makeSteps(source);
 const qaHash=sha(old.gate);
 let main=source;
 for(const p of steps)main=one(main,p.before,p.after);
 const after=preserve(main);
 if(old.owner!==after.owner||old.water!==after.water||old.mfg!==after.mfg||old.gate!==after.gate||old.feedbackLiteral!==after.feedbackLiteral||inverse(main,variant)!==source)
  throw Error('previous protection, gate or inverse changed');
 return {main,priorSha:expected,candidateSha:sha(main),variant,anchors:steps.length,addedBindings:0,restoredExact:true,priorQaGateSha:qaHash,approvedLegacyHealthCommit:old.healthCommit,priorManufacturingSha:sha(old.mfg),priorOwnerSha:sha(old.owner),priorWaterSha:sha(old.water)};
}
export function restoreFormalPoliceScope(source,expected,priorSha,variant){
 exact(source,expected);const before=inverse(source,variant);exact(before,priorSha);preserve(before);return before;
}

// R759-only release gate: the exact earlier independent gameplay clock and
// expiry acknowledgements must themselves already be present in the prior pack.
import {anchors as releasedClockAnchors} from './compose-world63-g10-clock-step-packed.mjs';
import {afterAnchor as releasedCustodyAnchor} from './compose-world63-g10-custody-exit-packed.mjs';
const releasedR759=Object.freeze([...releasedClockAnchors.map(x=>x.next),releasedCustodyAnchor]);
function preserveReleasedR759(source){
 if(releasedR759.some(k=>source.split(k).length!==2))throw Error('R759 released clock or expiry acknowledgement differs');
}
export function composeFormalPoliceScopeR759(source,expected){
 preserveReleasedR759(source);const result=composeFormalPoliceScope(source,expected);
 preserveReleasedR759(result.main);
 if(restoreFormalPoliceScopeR759(result.main,result.candidateSha,result.priorSha,result.variant)!==source)throw Error('R759 exact inverse mismatch');
 return {...result,priorClockAnchors:3,priorCustodyAnchors:1};
}
export function restoreFormalPoliceScopeR759(source,expected,priorSha,variant){
 preserveReleasedR759(source);const prior=restoreFormalPoliceScope(source,expected,priorSha,variant);
 preserveReleasedR759(prior);return prior;
}
