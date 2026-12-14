import {MAP_VERSION_V3,SCOPE_V3,directoryRootV3} from './official-national-station-v3.mjs';
const ID=/^c38-ref-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const H=/^[a-f0-9]{64}$/,SIG=/^[a-f0-9]{128}$/,K=/^[A-Za-z0-9_-]{1,64}$/;
const roles=['directory','roll-witness'],MODE='xile-station-v3-owner-extension/1',CLOCK=50;
const MAX=253402271999999,enc=new TextEncoder(),F=Object.freeze;
const is=(s,r)=>typeof s==='string'&&r.test(s);
const n=(x,l,h)=>Number.isSafeInteger(x)&&l<=x&&x<=h;
const t=x=>n(x,0,MAX);
const need=(x,e)=>{if(!x)throw Error('c38-v3-release-source:'+e);};
const eq=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]);
const hex=a=>Array.from(new Uint8Array(a),x=>x.toString(16).padStart(2,'0')).join('');
const bytes=x=>Uint8Array.from(x.match(/../g),s=>parseInt(s,16));
const digest=async x=>hex(await crypto.subtle.digest('SHA-256',enc.encode(JSON.stringify(x))));
const valueFields=['id','registry','commitment','planDigest','npcManifest','authorityPin','snapshotRoot','playerRollRoot',
 'frozenWorldMs','clockRevision','opensAtUtcMs','closesAtUtcMs','npcRegistered','playerRegistered','partCount',
 'directoryRoot','crosswalkRoot'];
const pick=(x,keys)=>Object.fromEntries(keys.map(k=>[k,x?.[k]]));
const publicKeyFields=['role','keyId','custodianId','publicKey','notBeforeUtcMs','notAfterUtcMs','revokedAtUtcMs'];

export async function validateV3RoleScope(existingStationPins,exactV3Roles){
 need(Array.isArray(existingStationPins)&&existingStationPins.length===2&&Array.isArray(exactV3Roles)&&exactV3Roles.length===2,
   'dedicated-v3-role-scopes-required');
 const pins=roles.map(role=>{
  const old=existingStationPins.find(k=>k?.role===role),p=exactV3Roles.find(k=>k?.role===role);
  need(old&&p&&Object.keys(p).length===publicKeyFields.length&&eq(old,p,['role','keyId','publicKey'])&&
   is(p.keyId,K)&&is(p.custodianId,K)&&is(p.publicKey,H)&&t(p.notBeforeUtcMs)&&n(p.notAfterUtcMs,p.notBeforeUtcMs+1,MAX)&&
   (p.revokedAtUtcMs===null||n(p.revokedAtUtcMs,p.notBeforeUtcMs,MAX)),'explicit-role-scope-pin');
  return F(pick(p,publicKeyFields));
 });
 for(const k of ['keyId','publicKey','custodianId'])need(pins[0][k]!==pins[1][k],'independent-v3-role-custody');
 const value=F(pins);
 return F({pins:value,roleScopeDigest:await digest([MODE,'custody-pins',MAP_VERSION_V3,SCOPE_V3,value])});
}

export function v3OwnerExtensionBytes({ownerPin,release,ownerReleaseDigest,roleScopeDigest,issuePolicyDigest,approvedAtUtcMs,expiresAtUtcMs}={}){
 need(ownerPin?.role==='referendum-owner'&&is(ownerPin.keyId,K)&&is(ownerPin.officialId,K)&&is(ownerPin.publicKey,H)&&
  is(release?.id,ID)&&[ownerReleaseDigest,roleScopeDigest,issuePolicyDigest,
   ...valueFields.filter(k=>!['id','frozenWorldMs','clockRevision','opensAtUtcMs','closesAtUtcMs','npcRegistered','playerRegistered','partCount'].includes(k)).map(k=>release[k])].every(x=>is(x,H))&&
  t(release.frozenWorldMs)&&n(release.clockRevision,1,2147483647)&&t(release.opensAtUtcMs)&&n(release.closesAtUtcMs,release.opensAtUtcMs+1,MAX)&&
  n(release.playerRegistered,0,1000)&&n(release.npcRegistered,0,100000000)&&n(release.partCount,500,2000)&&
  n(approvedAtUtcMs,0,release.opensAtUtcMs-1)&&n(expiresAtUtcMs,release.closesAtUtcMs+1,MAX),'owner-extension-scope');
 return enc.encode(JSON.stringify([MODE,'confirm-v3','production',SCOPE_V3,MAP_VERSION_V3,'wall',ownerPin.officialId,ownerPin.keyId,
  pick(release,valueFields),ownerReleaseDigest,roleScopeDigest,issuePolicyDigest,approvedAtUtcMs,expiresAtUtcMs]));
}
export async function v3PrivateIssuePolicyDigest({id,planDigest,npcManifest,authorityPin,optionIds,privateSeed,policyJson}={}){
 need(is(id,ID)&&[planDigest,npcManifest,authorityPin,privateSeed].every(x=>is(x,H))&&Array.isArray(optionIds)&&
  n(optionIds.length,2,20)&&new Set(optionIds).size===optionIds.length&&optionIds.every(x=>is(x,K))&&
  typeof policyJson==='string'&&enc.encode(policyJson).length<=64000&&JSON.parse(policyJson).options===optionIds.length,
  'private-issue-policy-shape');
 return digest([MODE,'private-issue-policy',id,planDigest,npcManifest,authorityPin,optionIds,privateSeed,policyJson]);
}


const axes=['education','transport','health','tax','green','privacy','housing','labor','governance','justice','redistribution','business','cultureAccess','expression','equalRights','heritage'];
const patterns=[
 /学校|教育|学费|奖学金|大学|课程/,/交通|铁路|公交|地铁|道路|车费|出行/,/医院|医保|医疗|卫生|诊疗|药/,/税|征收|财政|联邦预算|国库/,/环保|污染|气候|能源|生态/,/私隐|隐私|监控|个人资料|个人数据/,/住房|房价|房租|住居|房产/,/工人|工资|工时|劳动|雇佣|就业/,/政府|议会|选举|公投|行政|审批|规则|制度/,/法院|司法|公平|审判|罚|犯罪/,/补贴|福利|免单|免费|餐费|救助|贫|养老金/,/企业|商家|餐厅|商业|银行|投资|市场/,/文化|原耽|美术|创作|图书|艺术/,/表达|审查|言论|出版|创作自由/,/平等|反歧视|同性|性少数|性别|权利/,/传统|文物|遗产|历史|古迹/
];
const clean=(v)=>{const seen=new Set();return (Array.isArray(v)?v:[]).filter(x=>axes.includes(x?.axis)&&[-2,-1,1,2].includes(x.change)&&!seen.has(x.axis)&&seen.add(x.axis)).map(x=>({axis:x.axis,change:x.change}));};
function effects(text){const clauses=text.normalize('NFKC').split(/[，,。；;、]/u);const map=new Map();for(const part of clauses){const lastDown=/取消|禁止|削减|压缩|减少|降低|限制|禁止|下调|关闭|废除|减免/u.test(part);const lastUp=/增加|提高|扩大|加强|支持|开放|设立|支付|保障|补贴|免费|上调|恢复/u.test(part);for(let i=0;i<axes.length;i++)if(patterns[i].test(part)){let d=lastDown&&!lastUp?-1:1;if(axes[i]==='tax'&&/由.{0,9}(预算|国库)|政府.{0,6}(买单|支付)/.test(part))d=1;map.set(axes[i],d);}}return [...map].map(([axis,change])=>({axis,change}));}
function policyFor(title,options,m){
 const yes=/^(赞成|同意|支持|通过|是|同意该议案)$/,no=/^(反对|不赞成|不同意|不支持|否决|否|维持现状)$/;
 const set=(title===m.text?clean(m.effects):[]);
 const base=set.length?set:effects(title);
 const positive=options.findIndex(x=>yes.test(x)),negative=options.findIndex(x=>no.test(x));
 const binary=options.length===2&&positive>=0&&negative>=0;
 const alternatives=options.map((o,i)=>{if(yes.test(o)&&base.length)return base;if(no.test(o)&&base.length)return base.map(x=>({...x,change:-x.change}));const x=effects(o);if(x.length)return x;return [];});
 return {timing:'poll-window-arrival-v1',options:options.length,mode:binary?'binary':'choices',yesIndex:positive<0?0:positive,effects:base,alternatives,labels:options,topic:title};
}

export async function signNativeV3Issue({env,id,verifiedOwnerRelease,pins,vetted,ownerKey,issued}){
 const v=vetted.proposal,m=vetted.authorityManifest;
 need(verifiedOwnerRelease?.confirmed===true&&verifiedOwnerRelease.id===id&&verifiedOwnerRelease.npcAuthorityDigest===v.authorityPin&&
  verifiedOwnerRelease.ownerUid===pins.owner.officialId&&verifiedOwnerRelease.environment==='production'&&verifiedOwnerRelease.preview===false&&
  v.id===id&&hashish(vetted.privateSeed)&&Array.isArray(vetted.options)&&vetted.optionIds?.length===vetted.options.length,'native signed release required');
 const db=env.XILE_ELECTION_DB,primary=typeof db.withSession==='function'?db.withSession('first-primary'):db,q=(s,...v)=>primary.prepare(s).bind(...v);
 const row=await q(`SELECT a.*,g.approved_at,i.request_digest,i.private_seed FROM xile_ref_publication_approval a
   JOIN xile_ref_owner_custody g ON g.election_id=a.election_id JOIN xile_c38_v3_owner_form_intent i ON i.election_id=a.election_id WHERE a.election_id=?`,id).first();
 need(row?.election_id===id&&row.plan_digest===verifiedOwnerRelease.planDigest&&row.npc_manifest===v.npcManifest&&row.private_seed===vetted.privateSeed&&
  row.request_digest===vetted.requestDigest&&row.commitment===v.commitment&&t(row.approved_at)&&issued===true,'exact owner form intent changed');
 const scope=await validateV3RoleScope(JSON.parse(env.XILE_C38_STATION_PINS),JSON.parse(env.XILE_C38_V3_STATION_ROLE_SCOPE));
 const toUTC=ms=>row.utc_at_anchor+(ms-row.world_at_anchor)/50;
 const release={id,registry:v.registry,commitment:v.commitment,planDigest:row.plan_digest,npcManifest:v.npcManifest,authorityPin:v.authorityPin,
  snapshotRoot:v.snapshotRoot,playerRollRoot:v.playerRollRoot,frozenWorldMs:v.frozenWorldMs,clockRevision:v.clockRevision,
  opensAtUtcMs:toUTC(row.opens_at_game_ms),closesAtUtcMs:toUTC(row.closes_at_game_ms),npcRegistered:row.npc_registered,playerRegistered:row.player_registered,
  partCount:vetted.rosters.politicalNpc.parts.length,directoryRoot:await directoryRootV3()};
 const keys=['id','registry','commitment','npcManifest','frozenWorldMs','snapshotRoot','authorityPin'];
 release.crosswalkRoot=await digest(['xile-frozen-c38-station-partitions/3','crosswalk',pick(release,keys),MAP_VERSION_V3,release.directoryRoot]);
 const policyJson=JSON.stringify(policyFor(v.proposalText,vetted.options,m));
 const issue={id,planDigest:release.planDigest,npcManifest:v.npcManifest,authorityPin:v.authorityPin,optionIds:vetted.optionIds,privateSeed:vetted.privateSeed,policyJson};
 const issuePolicyDigest=await v3PrivateIssuePolicyDigest(issue);
 const approvedAtUtcMs=row.approved_at,expiresAtUtcMs=vetted.expiresAtUtcMs,ownerReleaseDigest=verifiedOwnerRelease.releaseDigest,roleScopeDigest=scope.roleScopeDigest;
 const msg=v3OwnerExtensionBytes({ownerPin:pins.owner,release,ownerReleaseDigest,roleScopeDigest,issuePolicyDigest,approvedAtUtcMs,expiresAtUtcMs});
 const signature=hex(await crypto.subtle.sign('Ed25519',ownerKey,msg));
 const publicKey=await crypto.subtle.importKey('raw',bytes(pins.owner.publicKey),'Ed25519',false,['verify']);
 need(await crypto.subtle.verify('Ed25519',publicKey,bytes(signature),msg),'inconsistent V3 signing key');
 const args=[id,release.planDigest,v.npcManifest,v.authorityPin,issuePolicyDigest,JSON.stringify(vetted.optionIds),vetted.privateSeed,policyJson];
 const meta=[id,release.planDigest,pins.owner.keyId,ownerReleaseDigest,roleScopeDigest,issuePolicyDigest,approvedAtUtcMs,expiresAtUtcMs,signature];
 const readSaved=()=>q('SELECT e.signature,p.issue_digest FROM xile_ref_station_v3_owner_extension e JOIN xile_ref_station_v3_issue_policy p USING(election_id) WHERE e.election_id=?',id).first();
 const exact=r=>r?.issue_digest===issuePolicyDigest&&r.signature===signature;
 const prior=await readSaved();
 if(prior)need(exact(prior),'signed native V3 issue receipt drift');
 else{
  try{
   const out=await db.batch([q('INSERT INTO xile_ref_station_v3_issue_policy VALUES(?,?,?,?,?,?,?,?)',...args),
     q('INSERT INTO xile_ref_station_v3_owner_extension VALUES(?,?,?,?,?,?,?,?,?)',...meta)]);
   need(out.every(x=>x.success),'native V3 issuance not committed');
  }catch(e){if(!exact(await readSaved()))throw e;}
  need(exact(await readSaved()),'signed native V3 issue receipt drift');
 }
 if(env.XILE_V3_ONLINE_RELEASE_MODE==='verified-online-first/1'){
  // This is a genuine publication, not a draft flag. The transaction pins the
  // exact verified owner/issue signatures before the official seal materializes
  // the player ballot box. Both rows roll back if the window is no longer valid.
  const saved=()=>q(`SELECT s.plan_digest,s.clock_revision,o.issue_digest,
    s.published_at_game_ms FROM xile_ref_station_v3_online_release o
    JOIN xile_ref_publication_seal s ON s.election_id=o.election_id AND s.plan_digest=o.plan_digest
    JOIN xile_c38_v3_owner_form_intent i ON i.election_id=o.election_id
    WHERE o.election_id=?
     AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked WHERE election_id IN(o.election_id,i.roster_id))
     AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked WHERE contest_id IN(o.election_id,i.roster_id))`,id).first();
  const equals=r=>r?.plan_digest===release.planDigest&&String(r.clock_revision)===String(release.clockRevision)&&r.issue_digest===issuePolicyDigest;
  if(!equals(await saved())){
   const write=await db.batch([
    q(`INSERT INTO xile_ref_station_v3_online_release VALUES(?,?,?)
       ON CONFLICT(election_id) DO NOTHING`,id,release.planDigest,issuePolicyDigest),
    q(`INSERT INTO xile_ref_publication_seal
       SELECT a.election_id,a.plan_digest,a.clock_revision,
        a.world_at_anchor+(CAST(unixepoch('subsec')*1000 AS INTEGER)-a.utc_at_anchor)*50
       FROM xile_ref_publication_approval a
       JOIN xile_ref_station_v3_online_release o ON o.election_id=a.election_id AND o.plan_digest=a.plan_digest
       WHERE a.election_id=? AND a.plan_digest=? AND o.issue_digest=?`,id,release.planDigest,issuePolicyDigest)
   ]);
   need(write.every(x=>x.success)&&equals(await saved()),'online-player-release-not-committed');
  }
  return {id,planDigest:release.planDigest,countModel:MAP_VERSION_V3,authorized:true,published:true,npcPreparing:true};
 }
 return {id,planDigest:release.planDigest,countModel:MAP_VERSION_V3,authorized:true,published:false};
}
const hashish=x=>typeof x==='string'&&H.test(x);