// QA6 caller-only initial acceptance candidate. Exact existing main source
// transform: no deployment, new DB or authorization by this file.
export const qa6GateSteps=[
  {
    "before": "const formalQaPoliceEntry=Symbol('formal-qa-police-entry');",
    "after": "const formalQaPoliceEntry=Symbol('formal-qa-police-entry');\nconst formalQaPolicePresenceEntry=Symbol('formal-qa-police-qa6-presence-entry');"
  },
  {
    "before": "const minted=new WeakSet();",
    "after": "const minted=new WeakSet(),presenceMinted=new WeakSet();"
  },
  {
    "before": "CALLER5_FLAG='owner-approved-qa-police-caller5-v1';",
    "after": "CALLER5_FLAG='owner-approved-qa-police-caller5-v1',CALLER6_FLAG='owner-approved-qa-police-caller6-once-v1';"
  },
  {
    "before": "const mode=env?.WORLD63_QA_POLICE_ACTIVE,caller5=mode===CALLER5_FLAG;\n if((mode!==FLAG&&!caller5)||!text(env.XILE_OWNER_UID))return null;",
    "after": "const mode=env?.WORLD63_QA_POLICE_ACTIVE,caller5=mode===CALLER5_FLAG,caller6=mode===CALLER6_FLAG;\n if((mode!==FLAG&&!caller5&&!caller6)||!text(env.XILE_OWNER_UID))return null;"
  },
  {
    "before": "g.expiresAt-g.startsAt>(caller5?5*60*1000:MAX_WINDOW)",
    "after": "g.expiresAt-g.startsAt>(caller5||caller6?5*60*1000:MAX_WINDOW)"
  },
  {
    "before": "g.caller.host!==(caller5?'qa5.xn--fjqs1p.shop':'qa1.xn--fjqs1p.shop')||\n   caller5&&g.officer!==null",
    "after": "g.caller.host!==(caller6?'qa6.xn--fjqs1p.shop':caller5?'qa5.xn--fjqs1p.shop':'qa1.xn--fjqs1p.shop')||\n   (caller5||caller6)&&g.officer!==null"
  },
  {
    "before": "if(!exact(a,['x','y','radius'])||!sceneTile(a.x,a.y)||!int(a.radius)||a.radius>128)return null;",
    "after": "if(caller6){\n   // Exact approved existing point only, not an asserted destination. Actual\n   // current public geometry is independently read before any action.\n   if(!exact(a,['x','y','radius','city'])||!int(a.x)||!int(a.y)||a.radius!==0||!int(a.city)||a.city>=63)return null;\n  }else if(!exact(a,['x','y','radius'])||!sceneTile(a.x,a.y)||!int(a.radius)||a.radius>128)return null;"
  },
  {
    "before": "const atScene=(g,at)=>at?.room==='street'&&sceneTile(at.x,at.y)&&Math.hypot(at.x-g.scene.x,at.y-g.scene.y)<=g.scene.radius;",
    "after": "const qa6=g=>g?.caller?.host==='qa6.xn--fjqs1p.shop';\nconst atScene=(g,at)=>at?.room==='street'&&(qa6(g)?at.x===g.scene.x&&at.y===g.scene.y:sceneTile(at.x,at.y)&&Math.hypot(at.x-g.scene.x,at.y-g.scene.y)<=g.scene.radius);\nconst qa6Idle=p=>!!p&&(p.work==null||p.work.done===true)&&p.assignment==null&&p.tram==null&&p.railJourney==null&&p.highwayJourney==null&&p.caravan?.vehicleParking?.status!=='driving';\nfunction qa6PresenceBody(a,g){\n const keys=['room','x','y','vehicle','driving','directing','parkingDriving','emote','item','playing'];\n return !!a&&typeof a==='object'&&!Array.isArray(a)&&Object.keys(a).every(k=>keys.includes(k))&&a.room==='street'&&a.x===g.scene.x&&a.y===g.scene.y&&a.vehicle===false&&a.driving===false&&a.directing===false&&\n  (a.parkingDriving===undefined||a.parkingDriving===false)&&(a.emote===undefined||a.emote===null||typeof a.emote==='string'&&a.emote.length<=64)&&(a.item===undefined||a.item==='')&&(a.playing===undefined||a.playing===false);\n}\nasync function qa6RoleSnapshot(db,w){\n const row=await db.prepare(\"SELECT u.username,p.body,EXISTS(SELECT 1 FROM shop_admins a WHERE a.uid=u.id) admin FROM users u JOIN society_entities p ON p.kind='people' AND p.entity_id=u.id WHERE u.id=?\").bind(w.uid).first();\n if(row?.username!==nameOf(w)||row.admin!==0||typeof row.body!=='string')return null;\n try{return {body:row.body,person:JSON.parse(row.body)}}catch{return null}\n}\nasync function qa6PriorPoint(db,w,g,now){\n const v=await db.prepare(\"SELECT room,x,y,vehicle,seen FROM society_presence WHERE actor=?\").bind(w.uid).first();\n return v?.room==='street'&&v.x===g.scene.x&&v.y===g.scene.y&&v.vehicle===0&&int(v.seen)&&v.seen>0&&v.seen<=now?v:null;\n}\nconst sceneFenceOK=f=>f&&typeof f.sql==='string'&&f.sql.length>0&&Array.isArray(f.bind)&&f.bind.length>0;\nconst qa6Query=(u,g,presence)=>presence?u.search==='':u.search===''||u.search===('?crew=0,'+g.scene.city)||u.search===('?crew='+g.scene.city+','+g.scene.city);"
  },
  {
    "before": "// Other hosts, APIs (including presence), methods, and actions stay refused.",
    "after": "// Other hosts, APIs, methods and actions stay refused. QA6 may only\n// refresh its exact pre-existing approved walking point; no movement/leave."
  },
  {
    "before": "async function gateQaPoliceWrite(req,env,authorize,now=Date.now){\n const u=new URL(req.url),g=readGrant(env,now());\n if(!g||u.protocol!=='https:'||u.port||u.pathname!==PATH||req.method!=='POST'||u.hash||\n  u.search!==''&&u.search!=='?crew=0,0'||",
    "after": "async function gateQaPoliceWrite(req,env,authorize,now=Date.now,readQa6Scene){\n const u=new URL(req.url),g=readGrant(env,now()),is6=qa6(g),presence=is6&&u.pathname===PATH+'/presence';\n if(!g||u.protocol!=='https:'||u.port||!presence&&u.pathname!==PATH||req.method!=='POST'||u.hash||\n  (is6?!qa6Query(u,g,presence):u.search!==''&&u.search!=='?crew=0,0')||"
  },
  {
    "before": "if(!validBody(b,isCaller)||!activePerson(await readRole(env.XILE_DB,w),w,!isCaller)||!validTime(g,now()))return denied();\n  const command=",
    "after": "// The original ordinary gate remains the only path for QA1 and QA5.\n  let sceneFence;\n  if(is6){\n   if(!isCaller||typeof readQa6Scene!=='function'||(presence?!qa6PresenceBody(b,g):!validBody(b,true)))return denied();\n   const snapshot=await qa6RoleSnapshot(env.XILE_DB,w);\n   if(!activePerson(snapshot?.person,w)||!qa6Idle(snapshot.person))return denied();\n   const prior=await qa6PriorPoint(env.XILE_DB,w,g,now());\n   if(!prior)return denied();\n   sceneFence=await readQa6Scene(env,uid,w,g.scene);\n   if(!sceneFenceOK(sceneFence)||!validTime(g,now()))return denied();\n   sceneFence=Object.freeze({sql:sceneFence.sql,bind:Object.freeze([...sceneFence.bind])});\n   if(presence){\n    if(snapshot.person.policeCall!=null||await receipt(env.XILE_DB,uid,g.requests.call))return denied();\n    const proof=Object.freeze({g,uid,w,sessionHash:await tokenHash(token),roleBody:snapshot.body,priorSeen:prior.seen,sceneFence});\n    presenceMinted.add(proof);\n    return {handled:true,allowed:true,presenceProof:proof};\n   }\n  }else if(!validBody(b,isCaller)||!activePerson(await readRole(env.XILE_DB,w),w,!isCaller)||!validTime(g,now()))return denied();\n  const command="
  },
  {
    "before": "command,sessionHash:await tokenHash(token)});",
    "after": "command,sessionHash:await tokenHash(token),...(is6?{sceneFence}: {})});"
  },
  {
    "before": "const receipt=(db,uid,id)=>",
    "after": "// The existing presence handler uses this only for a minted QA6 proof.\n// Refresh the timestamp of one exact already-present row under a native\n// commit fence. Never INSERT, change room/x/y/vehicle/alias, write outfits,\n// mark an arrival, or grant formal motion. No generic presence bypass.\nasync function refreshQa6PolicePresence(db,proof,uid,b,stamp,now=Date.now){\n if(!presenceMinted.has(proof)||proof.uid!==uid||!qa6(proof.g)||!qa6PresenceBody(b,proof.g)||!int(stamp)||!validTime(proof.g,stamp)||!validTime(proof.g,now())||!sceneFenceOK(proof.sceneFence))return null;\n const {g,w}=proof;\n try{\n  const r=await db.prepare(`UPDATE society_presence SET seen=CAST(unixepoch('subsec')*1000 AS INTEGER)\n   WHERE actor=? AND room='street' AND x=? AND y=? AND vehicle=0 AND seen=?\n   AND CAST(unixepoch('subsec')*1000 AS INTEGER)>=? AND CAST(unixepoch('subsec')*1000 AS INTEGER)<?\n   AND EXISTS(SELECT 1 FROM sessions WHERE token_hash=? AND user_id=? AND julianday(expires_at)>julianday('now'))\n   AND EXISTS(SELECT 1 FROM users u JOIN society_entities e ON e.kind='people' AND e.entity_id=u.id\n     WHERE u.id=? AND u.username=? AND NOT EXISTS(SELECT 1 FROM shop_admins a WHERE a.uid=u.id) AND e.body=? AND json_extract(e.body,'$.cid')=? AND json_extract(e.body,'$.generation')=? AND json_extract(e.body,'$.policeCall') IS NULL)\n   AND NOT EXISTS(SELECT 1 FROM society_receipts WHERE actor=? AND request_id=?)\n   AND (${proof.sceneFence.sql}) RETURNING alias`).bind(uid,g.scene.x,g.scene.y,proof.priorSeen,g.startsAt,g.expiresAt,proof.sessionHash,uid,uid,nameOf(w),proof.roleBody,w.cid,w.generation,uid,g.requests.call,...proof.sceneFence.bind).first();\n  return typeof r?.alias==='string'&&r.alias?{alias:r.alias}:null;\n }catch{return null}\n}\nconst receipt=(db,uid,id)=>"
  },
  {
    "before": "!activePerson(s.people[proof.uid],proof.w,!proof.isCaller))return null;",
    "after": "!activePerson(s.people[proof.uid],proof.w,!proof.isCaller)||qa6(proof.g)&&(!qa6Idle(s.people[proof.uid])||!sceneFenceOK(proof.sceneFence)))return null;"
  },
  {
    "before": "  bind.push(uid,at.room,at.x,at.y,WALKING_PRESENCE_MS);\n }\n return {sql,bind};",
    "after": "  bind.push(uid,at.room,at.x,at.y,WALKING_PRESENCE_MS);\n }\n if(qa6(g)&&!replay){sql+=' AND ('+proof.sceneFence.sql+')';bind.push(...proof.sceneFence.bind)}\n return {sql,bind};"
  }
];
export const qa6PackedSteps=[
  {
    "before": "return {caseDesk,recordPoliceCall,handleReview,handleField,policeFieldAttendance,policeHasFieldAssignment};",
    "after": "return {caseDesk,recordPoliceCall,handleReview,handleField,policeFieldAttendance,policeHasFieldAssignment,reportableStreetCity:deskCity};"
  },
  {
    "before": "return {formalQaPoliceEntry,gateQaPoliceWrite,qaPoliceCommand,checkQaPoliceCommand};",
    "after": "return {formalQaPoliceEntry,formalQaPolicePresenceEntry,gateQaPoliceWrite,refreshQa6PolicePresence,qaPoliceCommand,checkQaPoliceCommand};"
  },
  {
    "before": "const __g10QaPolice1147=((address,column,row,WALKING_PRESENCE_MS)=>{",
    "after": "async function __g10Qa6PoliceStreetContext(env,uid,w,scene){\n try{\n  // Reuse existing current authoritative scene owner, not a movement grant.\n  // This validates a public legal walking point, never a person's location.\n  const S=await import('./pop-formal-local-scene-runtime.mjs'),q=await S.readFormalMotionContext(env,uid,await y1(env,uid),S.formalMotionContextAuthority);\n  if(!q||!q.clockRunning||q.uid!==uid||q.actorCid!==w.cid||q.actorGeneration!==w.generation||\n    q.staticMotionFence?.phase!=='active'||q.resolveCity([scene.x,scene.y])!==scene.city||_xilePoliceFieldResponseV1.reportableStreetCity({room:'street',x:scene.x,y:scene.y})!==scene.city)return null;\n  const tile=q.map.at(scene.x,scene.y);\n  if(!tile||tile.lake||tile.water||tile.network?.tunnel||S.blocker('street',scene.x,scene.y,q.map,true)||S.pedestrianRoadPlace(tile,scene.x,scene.y)!==null)return null;\n  return S.createFormalLocalSceneRuntime().staticMotionReleaseRuntime.contextFence(q);\n }catch{return null}\n}\n\nconst __g10QaPolice1147=((address,column,row,WALKING_PRESENCE_MS)=>{"
  },
  {
    "before": "['owner-approved-qa-police-v1','owner-approved-qa-police-caller5-v1'].includes(o.WORLD63_QA_POLICE_ACTIVE)",
    "after": "['owner-approved-qa-police-v1','owner-approved-qa-police-caller5-v1','owner-approved-qa-police-caller6-once-v1'].includes(o.WORLD63_QA_POLICE_ACTIVE)"
  },
  {
    "before": "__g10QaOwnerGrant1147=await __g10QaPolice1147.gateQaPoliceWrite(r,o,A2);",
    "after": "__g10QaOwnerGrant1147=await __g10QaPolice1147.gateQaPoliceWrite(r,o,A2,Date.now,__g10Qa6PoliceStreetContext);"
  },
  {
    "before": "[__g10QaPolice1147.formalQaPoliceEntry]:__g10QaOwnerGrant1147?.proof,",
    "after": "[__g10QaPolice1147.formalQaPoliceEntry]:__g10QaOwnerGrant1147?.proof,[__g10QaPolice1147.formalQaPolicePresenceEntry]:__g10QaOwnerGrant1147?.presenceProof,"
  },
  {
    "before": "async function cc(e,t,n,r=Date.now(),o,i,xileFormalParking=false){if(n.leave===!0)",
    "after": "async function cc(e,t,n,r=Date.now(),o,i,xileFormalParking=false,xileQa6PolicePresence=null){if(xileQa6PolicePresence&&n.leave===!0)throw new d0('警务验收只允许原地同步');if(n.leave===!0)"
  },
  {
    "before": "let h=await e.prepare(`INSERT INTO society_presence VALUES(?,?,?,?,?,?,?)\n   ON CONFLICT(actor) DO UPDATE SET room=excluded.room,x=excluded.x,y=excluded.y,\n   vehicle=excluded.vehicle,seen=excluded.seen RETURNING alias`).bind(t,crypto.randomUUID(),s,a,A,Number(d),r).first();await e.prepare(`INSERT INTO society_outfits VALUES(?,?)\n   ON CONFLICT(actor) DO UPDATE SET detail=excluded.detail WHERE detail<>excluded.detail`).bind(t,JSON.stringify(m)).run();let g;",
    "after": "let h=xileQa6PolicePresence?await __g10QaPolice1147.refreshQa6PolicePresence(e,xileQa6PolicePresence,t,n,r):await e.prepare(`INSERT INTO society_presence VALUES(?,?,?,?,?,?,?)\n   ON CONFLICT(actor) DO UPDATE SET room=excluded.room,x=excluded.x,y=excluded.y,\n   vehicle=excluded.vehicle,seen=excluded.seen RETURNING alias`).bind(t,crypto.randomUUID(),s,a,A,Number(d),r).first();if(xileQa6PolicePresence&&!h)throw new d0('警务验收的原地同步条件已变化');if(!xileQa6PolicePresence)await e.prepare(`INSERT INTO society_outfits VALUES(?,?)\n   ON CONFLICT(actor) DO UPDATE SET detail=excluded.detail WHERE detail<>excluded.detail`).bind(t,JSON.stringify(m)).run();let g;"
  },
  {
    "before": "t[u2]===!0);return G0({...p,...u})}if(a?.type===\"camera\")",
    "after": "t[u2]===!0,t[__g10QaPolice1147.formalQaPolicePresenceEntry]);return G0({...p,...u})}if(a?.type===\"camera\")"
  }
];
const enc=new TextEncoder(),sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
function one(s,b,a){if(s.split(b).length!==2||b===a)throw Error('QA6 exact parent anchor missing or duplicated '+b.slice(0,80));return s.replace(b,a)}
export function patchQa6GateSource(s){let out=s;for(const p of qa6GateSteps)out=one(out,p.before,p.after);return out.replace('const formalQaPolicePresenceEntry=','export const formalQaPolicePresenceEntry=').replace('async function refreshQa6PolicePresence(','export async function refreshQa6PolicePresence(')}
export async function composeQa6PoliceOnce(main,expectedSha){
 if(typeof expectedSha!=='string'||await sha(main)!==expectedSha)throw Error('QA6 exact active main changed');
 const start=main.indexOf('const __g10QaPolice1147=((address,column,row,WALKING_PRESENCE_MS)=>{');
 const end=main.indexOf('})(e0,p2,V0,hh);',start)+ '})(e0,p2,V0,hh);'.length;
 if(start<0||end<=start||main.indexOf('const __g10QaPolice1147=((address,column,row,WALKING_PRESENCE_MS)=>{',start+1)>=0)throw Error('original QA gate not uniquely located');
 const prior=main.slice(start,end);let gate=prior;
 for(const p of qa6GateSteps)gate=one(gate,p.before,p.after);
 let out=one(main,prior,gate);
 for(const p of qa6PackedSteps)out=one(out,p.before,p.after);
 // Complete inverse, including only our exact successor source splice.
 let reversed=out;for(const p of [...qa6PackedSteps].reverse())reversed=one(reversed,p.after,p.before);
 let undoGate=gate;for(const p of [...qa6GateSteps].reverse())undoGate=one(undoGate,p.after,p.before);
 if(undoGate!==prior||one(reversed,gate,prior)!==main)throw Error('QA6 exact full inverse failed');
 return {main:out,priorSha:expectedSha,candidateSha:await sha(out),gateSha:await sha(gate),anchors:qa6GateSteps.length+qa6PackedSteps.length,inverse:true,bindingsChanged:0,staticAssetsChanged:0};
}

// Extract only the original named owner code and public phone asset needed for
// the isolated regression. No production records/credentials are returned.
export async function extractQa6PoliceFixture(main,expectedSha,patchedGateSource){
 if(await sha(main)!==expectedSha||typeof patchedGateSource!=='string'||!patchedGateSource.includes("CALLER6_FLAG='owner-approved-qa-police-caller6-once-v1'"))throw Error('QA6 fixture exact parent/source required');
 const start=main.indexOf('async function caseDesk(db,s,id'),owner=main.lastIndexOf('_xilePoliceFieldResponseV1=',start),end=main.indexOf('return {caseDesk,recordPoliceCall,handleReview',start);
 const a=main.indexOf('const identity=p=>',owner),b=main.indexOf('const finalDispatch=',a),c=main.indexOf('const reviewLocation=',owner),d=main.indexOf('function handleReview(',c);
 if(!(owner>=0&&a>owner&&b>a&&c>b&&d>c&&start>d&&end>start))throw Error('original own call source changed');
 const matches=[...main.matchAll(/"\/city2d-pocket\.js"\s*:\s*"([A-Za-z0-9+/=]+)"/g)];if(matches.length!==1)throw Error('public phone asset unavailable');
 const pocket=matches[0][1],plain=await new Response(new Blob([Uint8Array.from(atob(pocket),x=>x.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
 const fixture={gate:patchedGateSource,server:main.slice(start,end),identity:main.slice(a,b),review:main.slice(c,d),pocket,pocketSha:await sha(plain)};
 fixture.sourceHashes=Object.fromEntries(await Promise.all(['gate','server','identity','review'].map(async k=>[k,await sha(fixture[k])])));
 return fixture;
}
