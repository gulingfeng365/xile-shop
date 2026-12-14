// CI-only bounded test body. All mutations hit fresh, private namespaced tables
// inside a marker-verified Preview D1. Never compile this into production.
export async function runC38WorkerD1Chain({database,ddl,objects,build,api}){
 const need=(v,m)=>{if(!v)throw Error(m);};
 need(/^[a-f0-9]{40}$/.test(build)&&database&&typeof database.batch==='function','chain-context');
 const namespace='qachain_'+build.slice(0,14)+'_';
 const safe=name=>/^xile_(?:new_|ref_)[a-z0-9_]*$/.test(name);
 const sql=s=>s.replace(/\bxile_(?:new_|ref_)[a-z0-9_]*\b/g,n=>{need(safe(n),'namespace');return namespace+n;});
 const stats={attemptedStatements:0,successfulStatements:0,rejectedOperations:0,
   rowReadStatements:0,rowWriteStatements:0,sqlTimedStatements:0,rowsRead:0,rowsWritten:0,sqlDurationMs:0};
 let cleaning=false;
 async function measured(count,send){
  need(stats.attemptedStatements+count<=(cleaning?300:220),'statement-budget');
  stats.attemptedStatements+=count;
  let value;
  try{value=await send();}catch(error){stats.rejectedOperations++;throw error;}
  for(const result of Array.isArray(value)?value:[value]){
   if(result?.success!==true){stats.rejectedOperations++;continue;}
   stats.successfulStatements++;
   const m=result.meta??{};
   if(Number.isSafeInteger(m.rows_read)&&m.rows_read>=0){stats.rowsRead+=m.rows_read;stats.rowReadStatements++;}
   if(Number.isSafeInteger(m.rows_written)&&m.rows_written>=0){stats.rowsWritten+=m.rows_written;stats.rowWriteStatements++;}
   const duration=m.timings?.sql_duration_ms??m.duration;
   if(Number.isFinite(duration)&&duration>=0){stats.sqlDurationMs+=duration;stats.sqlTimedStatements++;}
  }
  return value;
 }
 function tracked(statement){
  const all=()=>measured(1,()=>statement.all());
  return {statement,bind:(...a)=>tracked(statement.bind(...a)),all,
   first:async(name)=>{const r=await all(),row=r.results[0]??null;return name===undefined?row:(row?.[name]??null);},
   run:()=>measured(1,()=>statement.run())};
 }
 const direct=(q,...args)=>tracked(database.prepare(q).bind(...args));
 const use=typeof database.withSession==='function'?database.withSession('first-primary'):database;
 const db={prepare:q=>tracked(use.prepare(sql(q))),batch:xs=>measured(xs.length,()=>use.batch(xs.map(x=>x.statement))),withSession:()=>db};
 const q=(s,...p)=>db.prepare(s).bind(...p);
 const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
 const H=x=>x.repeat(64),cid=n=>'PN'+String(n).padStart(9,'0');
 const v=1798103607942,anchorUtc=Date.now(),start=v+5000000,end=start+100;
 const id='c38-ref-worker-d1-qa',registry=H('a'),identityRoot=H('b');
 let owned=false,phase='marker',evidence=null,cleanup=null;
 try{
  const marker=await direct("SELECT binding FROM xile_preview_identity WHERE scope='isolated-preview-only'").first();
  need(marker?.binding==='XILE_ELECTION_DB','marker');
  const count=()=>direct("SELECT count(*) AS n FROM sqlite_schema WHERE substr(name,1,?)=?",namespace.length,namespace).first();
  need((await count())?.n===0,'namespace-in-use');
  owned=true;
  phase='test-schema';
  for(let i=0;i<ddl.length;i+=12)need((await db.batch(ddl.slice(i,i+12).map(x=>q(x)))).every(x=>x.success),'migration');
  // Check the actual attached trigger, not merely CREATE IF NOT EXISTS: the
  // test database already has an older unprefixed trigger with the same name.
  const guard=await direct(`SELECT tbl_name FROM sqlite_schema WHERE type='trigger' AND name=?`,namespace+'xile_new_progress_guard').first();
  need(guard?.tbl_name===namespace+'xile_new_referendum_progress','namespaced-close-guard-missing');
  phase='prepare';
  const keys={};for(const scope of ['player','political-npc','certifier']){
   const pair=await crypto.subtle.generateKey('Ed25519',false,['sign','verify']);
   keys[scope]={source:scope,keyId:'qa-'+scope,publicKey:hex(await crypto.subtle.exportKey('raw',pair.publicKey)),pair};
  }
  const receipts=[keys.player,keys['political-npc']],verifier=api.newReceiptVerifier(receipts);
  const cert=keys.certifier,certifierKeys=[cert],certify=api.newOfficialCertificateService({db,receiptVerifier:verifier,
   gameNow:()=>end+1,utcNow:()=>Date.now(),certifierKeys,certifier:{keyId:cert.keyId,publicKey:cert.publicKey,
    sign:async x=>hex(await crypto.subtle.sign('Ed25519',cert.pair.privateKey,x))}});
  const certReader=api.newOfficialCertificateReader({db,certifierKeys});
  const vault=api.newNpcV2PrivateBallotVault({keyId:'qa-candidate-vault',
   key:await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt'])});
  const ingest=api.newOfficialReceiptIngest({db,verifier,privateBallotVault:vault,requireNpcArchive:true,
   gameNow:()=>end+2,utcNow:()=>Date.now()});
  const preset={contestId:id,registry,snapshotRoot:H('d'),identityRoot,population:200000,frozenWorldMs:v,
   effects:[{axis:'housing',change:1,verified:true}],version:api.version,memoryRoot:H('e'),
   seed:H('8'),authorityPin:H('f'),proposalText:'仅隔离云端验收：虚构住房政策'};
  const {commitment}=await api.canonicalNpcV2Preset(preset),frozen={...preset,commitment};
  const eligible=ordinal=>ordinal%20!==0;
  const plan=Array.from({length:4},(_,part)=>({first:part*50000+1,count:50000,registered:47500}));
  const inserted=await db.batch([
   ...Object.values(keys).map(k=>q('INSERT INTO xile_ref_signer VALUES(?,?,?,?,?,?)',k.keyId,k.source,'Ed25519',k.publicKey,anchorUtc-10000,anchorUtc+600000)),
   q('INSERT INTO xile_ref_publication_approval VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',id,H('1'),'1',v,anchorUtc,start,end,registry,commitment,H('2'),H('3'),
    2,190000,200000,JSON.stringify(plan),'qa-private-vault'),
   q('INSERT INTO xile_ref_publication_seal VALUES(?,?,?,?)',id,H('1'),'1',v+1),
  ]);
  need(inserted.every(x=>x.success),'seed-acknowledgement');
  async function signed(body){
   const k=keys[body.source];
   return {format:'xile-referendum-receipt/1',keyId:k.keyId,body,signature:hex(await crypto.subtle.sign('Ed25519',k.pair.privateKey,api.referendumReceiptBytes(body,k.keyId)))};
  }
  const player=await signed({electionId:id,source:'player',part:0,registry,commitment,ballotRoot:H('4'),counts:{registered:2,yes:1,no:1,blank:0,invalid:0}});
  // Synthetic station boundaries are independent of internal processing units.
  // Only rows with a durable, matching signed proof can complete a station.
  const stationParts=[[0,1],[2,3],[]],stationIds=['north-station','south-station','small-station'];
  const stationPlan={verified:true,scope:'official-frozen-stations',electionId:id,registry,commitment,
   planRoot:H('5'),closesAt:end,stations:stationIds.map((id,i)=>({
    id,rollRoot:H('abc'[i]),registered:{player:i===2?2:0,politicalNpc:i===2?0:95000}
   }))};
  let attestSmall=false,firstStationMs=null;
  const progress=api.newOfficialStationProgress({
   readVerifiedPlan:async()=>stationPlan,
   readCertifiedStationReports:async context=>{
    const rows=(await q(`SELECT p.source,p.part,p.registered,p.yes,p.no,p.blank,p.invalid,r.ballot_root
      FROM xile_new_referendum_progress p JOIN xile_ref_receipt_proof r
      ON r.election_id=p.election_id AND r.source=p.source AND r.part=p.part
      AND r.progress_digest=p.digest WHERE p.election_id=?`,context.id).all()).results;
    return (await Promise.all(stationPlan.stations.map(async(station,i)=>{
     const expected=stationParts[i], matched=i===2?rows.filter(r=>r.source==='player'):
      rows.filter(r=>r.source==='political-npc'&&expected.includes(r.part));
     if(i===2?!attestSmall||matched.length!==1:matched.length!==expected.length)return null;
     const source=i===2?'player':'politicalNpc',other=i===2?'politicalNpc':'player';
     const sum=fields=>Object.fromEntries(fields.map(k=>[k,matched.reduce((n,r)=>n+r[k],0)]));
     const counted=sum(['registered','yes','no','blank','invalid']);
     const input=matched.map(r=>[r.source,r.part,r.ballot_root]).sort();
     const root=hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(input))));
     return {verified:true,reconciled:true,id:context.id,stationId:station.id,rollRoot:station.rollRoot,
      evidenceRoot:root,registry,commitment,planRoot:context.planRoot,verifiedAt:end+2,
      reconciledRegistered:{[source]:counted.registered,[other]:0},counts:{[source]:counted,[other]:{yes:0,no:0,blank:0,invalid:0}}};
    }))).filter(Boolean);
   }});
  async function stationView(phase){
   const v=await progress({id,phase,closedAt:end+1,asOfGameMs:end+2,playerRegistered:2,politicalNpcRegistered:190000});
   return api.publicStationProgress(v,phase);
  }
  const before=await stationView('open');
  need(before.completed===null&&before.results.length===0,'station-preclose-privacy');
  phase='preclose-proof-refusal';
  let refused=false;
  try{await ingest(player);}catch{refused=true;}
  need(refused,'before-close-write');
  phase='close-write';
  need((await certify.close(id)).state==='closed','closure');
  const countStarted=Date.now(), stationProgress=[];
  phase='first-player-proof';
  need((await ingest(player)).accepted===true,'player-first-receipt');
  phase='replayed-player-proof';
  need((await ingest(player)).accepted===false,'player-receipt-idempotence');
  function profiles({first,count,pin}){
   const affinity=Object.fromEntries(api.ISSUE_AXES.map(k=>[k,0]));
   function* rows(){
    for(let ordinal=first;ordinal<first+count;ordinal++){
     const c=cid(ordinal),active=eligible(ordinal),district=ordinal%8,i=ordinal%7;
     yield {ordinal,cid:c,district,eligible:active,profile:active?{scope:'fictional-npc-only',cid:c,
      snapshotRoot:pin.snapshotRoot,identityRoot:pin.identityRoot,
      age:18+ordinal%86,occupation:['制造','零售','物流','在校','退休','教育','研究'][i],incomeBand:ordinal%5,educationLevel:ordinal%6,
      participationBp:(ordinal*73)%10001,trustBp:(ordinal*29)%10001,serviceBp:(ordinal*67)%10001,
      party:{scope:'fictional-party',affinity,identificationBp:0},
      values:{scope:'fictional-values',danmeiAffinity:(ordinal*61)%10001,creativeFreedom:(ordinal*17)%10001,
       socialProgress:(ordinal*71)%10001,pluralism:(ordinal*23)%10001,heritageAttachment:(ordinal*53)%10001}}:null};
    }
   }
   return {verified:true,syntheticOnly:true,snapshotRoot:pin.snapshotRoot,identityRoot:pin.identityRoot,frozenWorldMs:v,rows:rows()};
  }
  const summaries=[];
  for(const [part,p] of plan.entries()){
   phase='npc-part-'+part;
   const roll=[];for(let i=p.first;i<p.first+p.count;i++)if(eligible(i))roll.push(cid(i));
   const rollRoot=await api.npcV2FrozenRollRoot({...frozen,part},roll);
   let archive;
   const body=await api.createNpcV2Receipt({frozen,shard:{...p,part,rollRoot},runMode:'isolated-preview-only',closesAt:end,closedAt:end+1,
    gameNow:()=>end+2,readVerifiedShard:async x=>profiles(x),
    readVerifiedMemory:async({root})=>({verified:true,root,lookup:()=>({})}),capturePrivateBallots:async x=>{archive=await vault.seal(x);}});
   const receipt=await signed(body);
   need((await ingest(receipt,archive)).accepted===true&&(await ingest(receipt,archive)).accepted===false,'npc-receipt-idempotence');
   summaries.push(body.counts);
   attestSmall=part===3;
   const visible=await stationView('counting'), expected=[0,1,1,3][part];
   need(visible.completed===expected&&visible.results.length===(part===3?2:expected),'station-publish-order');
   need(visible.results.every(row=>row.id!=='small-station'&&row.yesShareBp+row.noShareBp===10000&&row.turnoutBp<=10000),'station-privacy');
   if(firstStationMs===null&&visible.results.length)firstStationMs=Date.now()-countStarted;
   stationProgress.push(visible);
   if(part===0||part===plan.length-2)need((await certify.certify(id)).state==='awaiting-receipts','premature-certificate');
  }
  phase='certificate';
  need((await certify.certify(id)).state==='certified','certification');
  const final=await certReader.read(id);
  need(final?.state==='certified'&&final.politicalNpc.registered===190000&&final.player.valid===2
    &&final.combined.yes===1+summaries.reduce((a,x)=>a+x.yes,0)&&final.combined.no===1+summaries.reduce((a,x)=>a+x.no,0),'published-reconciliation');
  const stored=await q(`SELECT
     (SELECT count(*) FROM xile_ref_npc_private_ballots) archives,
     (SELECT count(*) FROM xile_ref_receipt_proof) proofs,
     (SELECT count(*) FROM xile_ref_certificate) certificates`).first();
  need(stored?.archives===4&&stored.proofs===5&&stored.certificates===1,'storage-counts');
  evidence={processedNpc:200000,eligibleNpc:190000,npcShards:4,proofs:5,encryptedNpcArchives:4,
   publishedCertificates:1,withheldUntilAllShards:true,duplicateReceiptsIgnored:true,
   combinedValid:final.combined.valid,outcome:final.outcome,
   stationWitness:{firstStationMs,stationSteps:stationProgress.map(x=>x.completed),
    stationResults:stationProgress.at(-1).results,belowThresholdHidden:true,precloseHidden:true}};
  need(evidence.stationWitness.stationResults.reduce((n,r)=>n+r.valid,0)+2===final.combined.valid,'station-national-reconciliation');
 }catch(error){
  const message=String(error);
  const known=['before-close-write','not-due-or-unfrozen','close-not-confirmed','close-not-stored',
    'player-first-receipt','player-receipt-idempotence','receipt persistence not confirmed','receipt key does not match',
    'active seal','closed referendum','frozen referendum rules','invalid database','FOREIGN KEY',
    'CERT','D1_ERROR','unverified receipt','SQL logic error','not a function'].find(x=>message.includes(x));
  return await finish(false,known?phase+'-'+known.replace(/[^a-zA-Z0-9]+/g,'-'):phase);
 }
 return await finish(true,phase);
 async function finish(ok,step){
  cleaning=true;
  if(owned)try{
   const leftovers=await direct("SELECT name,type FROM sqlite_schema WHERE substr(name,1,?)=?",namespace.length,namespace).all();
   const found=new Set(leftovers.results.map(x=>x.name));
   need(leftovers.results.every(x=>x.name.startsWith(namespace)&&safe(x.name.slice(namespace.length))), 'cleanup-namespace');
   const drop=['TRIGGER','TABLE'].flatMap(type=>[...objects].reverse().filter(o=>o[0]===type&&found.has(namespace+o[1]))
    .map(([,name])=>q('DROP '+type+' IF EXISTS '+name)));
   if(drop.length)need((await db.batch(drop)).every(x=>x.success),'cleanup');
   cleanup=(await direct("SELECT count(*) AS n FROM sqlite_schema WHERE substr(name,1,?)=?",namespace.length,namespace).first()).n;
  }catch{cleanup=-1;}
  return {scope:'isolated-preview-only',ok:ok&&cleanup===0,stage:step,cleanup,d1:{...stats,sqlDurationMs:Math.round(stats.sqlDurationMs*1000)/1000},...(evidence?{evidence}:{})};
 }
}
