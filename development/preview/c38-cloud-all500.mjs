// Explicitly triggered CI-only synthetic rehearsal, over one isolated D1 ballot box.
// The same proposal, seed commitment, roster and receipt keys survive all invocations.
export async function runC38CloudAll500({database,ddl,objects,build,api,vaultKeys,step,batchIndex}){
 const need=(ok,e)=>{if(!ok)throw Error(e);};
 need(/^[a-f0-9]{40}$/.test(build)&&['init','batch','finish','cleanup'].includes(step),'bad-job');
 const prefix='qaall_'+build.slice(0,14)+'_',safe=n=>/^xile_(?:new_|ref_)[a-z0-9_]+$/.test(n);
 const scope='isolated-preview-only',npcs=25_000_000,total=500,width=4,t=1798103607942,open=t+5000000,close=open+100;
 const encoder=new TextEncoder(),hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
 const H=x=>x.repeat(64),cid=i=>'PN'+String(i).padStart(9,'0');
 const sql=x=>x.replace(/\bxile_(?:new_|ref_)[a-z0-9_]+\b/g,n=>prefix+n);
 const direct=(s,...a)=>database.prepare(s).bind(...a);
 const use=typeof database.withSession==='function'?database.withSession('first-primary'):database;

 const check=(await direct("SELECT binding FROM xile_preview_identity WHERE scope='isolated-preview-only'").first());
 need(check?.binding==='XILE_ELECTION_DB','test-database-scope');
 const sha=async x=>hex(await crypto.subtle.digest('SHA-256',encoder.encode(JSON.stringify(x))));
 const count=async()=>Number((await direct('SELECT count(*) AS n FROM sqlite_schema WHERE substr(name,1,?)=?',prefix.length,prefix).first()).n);
 const claims='xile_ref_qa_batch_claims';
 let phase=step;
 const meta={read:0,written:0,statements:0,measured:0};
 let attempted=0;
 const add=result=>{for(const x of Array.isArray(result)?result:[result]){
   if(x?.success===true){meta.statements++;meta.read+=x.meta?.rows_read??0;meta.written+=x.meta?.rows_written??0;
    if(Number.isSafeInteger(x.meta?.rows_read)&&Number.isSafeInteger(x.meta?.rows_written))meta.measured++;}
 }return result;};
 async function metered(count,f){
  attempted+=count;need(attempted<=180,'per-invocation-statement-limit');return add(await f());
 }
 function wrap(stmt){
  const all=()=>metered(1,()=>stmt.all());
  return {stmt,bind:(...a)=>wrap(stmt.bind(...a)),all,first:async()=>{const r=await all();return r.results[0]??null;},
   run:()=>metered(1,()=>stmt.run())};
 }
 const db={prepare:s=>wrap(use.prepare(sql(s))),batch:x=>metered(x.length,()=>use.batch(x.map(z=>z.stmt))),withSession:()=>db};
 const q=(s,...a)=>db.prepare(s).bind(...a),run=async(s,...a)=>q(s,...a).run(),apply=async(xs)=>db.batch(xs);
 async function cleanup(){
  const r=await direct('SELECT name,type FROM sqlite_schema WHERE substr(name,1,?)=?',prefix.length,prefix).all();
  need(r.success&&r.results.every(x=>x.name.startsWith(prefix)&&safe(x.name.slice(prefix.length))),'cleanup-scope');
  const found=new Set(r.results.map(x=>x.name));
  const closing=[...objects,['TABLE',claims]].reverse();
  const ops=['TRIGGER','TABLE'].flatMap(kind=>closing.filter(([c,name])=>c===kind&&found.has(prefix+name)).map(([,name])=>q('DROP '+kind+' IF EXISTS '+name)));
  if(ops.length)need((await apply(ops)).every(x=>x.success),'cleanup-transaction');
  const left=await count();need(left===0,'test-data-remained');
  return {scope,ok:true,step,cleanup:left,d1:meta};
 }
 if(step==='cleanup'){try{return await cleanup();}catch{return {scope,ok:false,step,stage:'cleanup-failed'};}}
 try{
  need(vaultKeys&&vaultKeys.aes&&Array.isArray(vaultKeys.signers)&&vaultKeys.signers.length===3,'test-keys-missing');
  const signers={};
  for(const row of vaultKeys.signers){
   const key=await crypto.subtle.importKey('jwk',row.privateJwk,'Ed25519',false,['sign']);
   signers[row.source]={source:row.source,keyId:row.keyId,publicKey:row.publicKey,key};
  }
  const [registry,snapshotRoot,identityRoot,memoryRoot,authorityPin,seed]=await Promise.all(
   ['registry','snapshot','identity','memory','authority','replay-fixture-only'].map(x=>sha(['xile-npc-v2-local-synthetic-bench/1',x])));
  const preset={contestId:'bench-synthetic-v2-500',registry,snapshotRoot,identityRoot,population:npcs,frozenWorldMs:t,
   version:api.version,memoryRoot,authorityPin,proposalText:'离线测试：16 轴合成政策，不是正式公投。',seed,
   effects:api.ISSUE_AXES.map((axis,i)=>({axis,change:[1,-2,-1,2][i%4],verified:true}))};
  // Fixed synthetic identity is required to compare all proofs with the earlier
  // local benchmark; the physical namespace isolates it from every real poll.
  const electionId=preset.contestId,{commitment}=await api.canonicalNpcV2Preset(preset),frozen={...preset,commitment};
  const receiptKeys=[signers.player,signers['political-npc']],verifier=api.newReceiptVerifier(receiptKeys),certifier=signers.certifier;
  const certifierKeys=[certifier],cert=api.newOfficialCertificateService({db,receiptVerifier:verifier,
   gameNow:()=>close+3,utcNow:()=>Date.now(),certifierKeys,certifier:{keyId:certifier.keyId,publicKey:certifier.publicKey,
   sign:async data=>hex(await crypto.subtle.sign('Ed25519',certifier.key,data))}});
  const aes=await crypto.subtle.importKey('jwk',vaultKeys.aes,{name:'AES-GCM'},false,['encrypt','decrypt']);
  const ballotVault=api.newNpcV2PrivateBallotVault({key:aes,keyId:'qa-all500-vault'});
  const ingest=api.newOfficialReceiptIngest({db,verifier,privateBallotVault:ballotVault,requireNpcArchive:true,
    gameNow:()=>close+4,utcNow:()=>Date.now()});
  async function signed(body){
   const k=signers[body.source];
   return {format:'xile-referendum-receipt/1',keyId:k.keyId,body,
    signature:hex(await crypto.subtle.sign('Ed25519',k.key,api.referendumReceiptBytes(body,k.keyId)))};
  }
  const mix=x=>{x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);return(x^(x>>>16))>>>0;};
  if(step==='init'){
   phase='init-schema';
   need(await count()===0,'namespace-busy');
   const unrelaxed=ddl.map(x=>x.replace('political_population BETWEEN 200000 AND','political_population BETWEEN 25000000 AND'));
   for(let i=0;i<unrelaxed.length;i+=12)need((await apply(unrelaxed.slice(i,i+12).map(x=>q(x)))).every(x=>x.success),'schema-failed');
   await run('CREATE TABLE '+claims+' (part INTEGER PRIMARY KEY CHECK(part BETWEEN 0 AND 499),digest TEXT,status TEXT NOT NULL) STRICT');
   phase='init-plan';
   const plan=[];
   for(let part=0;part<total;part++){
    const first=part*50000+1;let registered=0;
    for(let i=first;i<first+50000;i++)registered+=Number(mix(i)%20!==0);
    plan.push({first,count:50000,registered});
   }
   const expected=plan.reduce((a,x)=>a+x.registered,0);need(expected===23750697,'synthetic-plan-drift');
   const utc=Date.now();
   need((await apply([
    ...Object.values(signers).map(k=>q('INSERT INTO xile_ref_signer VALUES(?,?,?,?,?,?)',k.keyId,k.source,'Ed25519',k.publicKey,utc-1000,utc+3600000)),
    q('INSERT INTO xile_ref_publication_approval VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',electionId,H('1'),'1',t,utc,open,close,registry,commitment,H('2'),H('3'),2,expected,npcs,JSON.stringify(plan),'qa-all500-vault'),
    q('INSERT INTO xile_ref_publication_seal VALUES(?,?,?,?)',electionId,H('1'),'1',t+1)
   ])).every(x=>x.success),'seal-init');
   need((await cert.close(electionId)).state==='closed','close-init');
   const player=await signed({electionId,source:'player',part:0,registry,commitment,ballotRoot:H('4'),
    counts:{registered:2,yes:1,no:1,blank:0,invalid:0}});
   need((await ingest(player)).accepted===true,'player-init');
   return {scope,ok:true,step,planned:total,population:npcs,d1:meta};
  }
  if(step==='batch'){
   need(Number.isInteger(batchIndex)&&batchIndex>=0&&batchIndex<125,'bad-batch');
   phase='claim-batch';
   const jobs=['制造','教育','公共交通','临床','研究','零售','建筑','软件','退休','农业','法律','物流'];
   const axes=api.ISSUE_AXES;
   const parties=Array.from({length:17},(_,i)=>({scope:'fictional-party',identificationBp:(i*617)%10001,
    affinity:Object.fromEntries(axes.map((key,j)=>[key,(mix(i*73+j)%18001)-9000]))}));
   const vals=Array.from({length:97},(_,i)=>({scope:'fictional-values',danmeiAffinity:mix(i+201)%10001,
    creativeFreedom:mix(i+402)%10001,socialProgress:mix(i+603)%10001,pluralism:mix(i+804)%10001,heritageAttachment:mix(i+1005)%10001}));
   const mem=Array.from({length:128},(_,i)=>({[axes[i%16]]:(mix(i+91)%5201)-2600}));
   const parts=[];
   for(let part=batchIndex*width;part<batchIndex*width+width;part++){
    phase='claim-part';
    const claim=await run('INSERT INTO '+claims+'(part,status) VALUES(?,?) ON CONFLICT(part) DO NOTHING',part,'running');
    if(claim.meta?.changes!==1){
     const previous=await q('SELECT status,digest FROM '+claims+' WHERE part=?',part).first();
     need(previous?.status==='done'&&previous.digest,'ambiguous-part');
     parts.push([part,previous.digest]);continue;
    }
    const first=part*50000+1,count=50000,ids=[];
    for(let i=first;i<first+count;i++)if(mix(i)%20!==0)ids.push(cid(i));
    const rollRoot=await api.npcV2FrozenRollRoot({...frozen,part},ids);
    let archive;
    function* rows(pin){
     for(let ordinal=first;ordinal<first+count;ordinal++){
      const u=mix(ordinal),c=cid(ordinal),eligible=u%20!==0,district=u%128;
      yield {ordinal,cid:c,eligible,district,profile:eligible?{cid:c,scope:'fictional-npc-only',
       snapshotRoot:pin.snapshotRoot,identityRoot:pin.identityRoot,age:18+(u%103),occupation:jobs[(u>>>4)%jobs.length],
       incomeBand:(u>>>9)%5,educationLevel:(u>>>11)%6,serviceBp:mix(ordinal+34)%10001,trustBp:mix(ordinal+69)%10001,
       participationBp:mix(ordinal+104)%10001,party:parties[(u>>>13)%parties.length],values:vals[(u>>>21)%vals.length]}:null};
     }
    }
    phase='count-part';
    const body=await api.createNpcV2Receipt({frozen,shard:{part,first,count,registered:ids.length,rollRoot},
     closesAt:close,closedAt:close+3,gameNow:()=>close+4,runMode:scope,
     readVerifiedShard:async({pin})=>({verified:true,syntheticOnly:true,snapshotRoot:pin.snapshotRoot,identityRoot:pin.identityRoot,frozenWorldMs:t,rows:rows(pin)}),
     readVerifiedMemory:async({root})=>({verified:true,root,lookup:(_cid,district)=>mem[district]}),
     capturePrivateBallots:async x=>{archive=await ballotVault.seal(x);}});
    phase='commit-part';
    need((await ingest(await signed(body),archive)).accepted===true,'part-not-accepted');
    const digest=await sha([part,count,body.ballotRoot,body.counts]);
    need((await run('UPDATE '+claims+" SET status='done',digest=? WHERE part=? AND status='running'",digest,part)).meta?.changes===1,'checkpoint');
    parts.push([part,digest]);
   }
   return {scope,ok:true,step,batchIndex,parts,d1:meta};
  }
  phase='certify-all500';
  const got=await q('SELECT part,digest FROM '+claims+" WHERE status='done' ORDER BY part").all();
  need(got.success&&got.results.length===500&&got.results.every((x,i)=>x.part===i&&x.digest),'not-all-parts-durable');
  const orderedRoot=await sha(got.results.map(x=>[x.part,x.digest]));
  need(orderedRoot==='4a44f5e65d439b5ef48517d60c75e1379c17b4f7b9963580301ec3ea76abd209','certification-vote-drift');
  const result=await cert.certify(electionId);
  const verified=await api.newOfficialCertificateReader({db,certifierKeys}).read(electionId);
  const sizes=await q('SELECT count(*) AS n,sum(length(ciphertext)/2) AS bytes FROM xile_ref_npc_private_ballots').first();
  need(verified?.state==='certified'&&result.digest===verified.digest&&verified.politicalNpc.registered===23750697
   &&verified.politicalNpc.yes===7300996&&verified.politicalNpc.no===7334281&&sizes?.n===500&&sizes.bytes===6258000,'result-or-archives-mismatch');
  return {scope,ok:true,step,population:npcs,parts:total,orderedRoot,archives:sizes.n,ciphertextBytes:sizes.bytes,
   yes:verified.politicalNpc.yes,no:verified.politicalNpc.no,abstain:verified.politicalNpc.abstain,outcome:verified.outcome,d1:meta};
 }catch(error){
  const notes=['checkpoint','namespace-busy','not-all-parts-durable','ambiguous-part','certification-vote-drift','part-not-accepted','schema-failed','seal-init','close-init','player-init','result-or-archives-mismatch','D1_ERROR'];
  const safeNote=notes.find(x=>String(error).includes(x));
  return {scope,ok:false,step,stage:safeNote?phase+'-'+safeNote:phase,d1:meta};
 }
}
