// Body of the generated connector function, not a deployable Worker.
// No user data, real elections, production endpoint, or production credentials.
// Two synthetic fault points. Durable operations reach Cloudflare D1 through
// REST; the JS model itself runs in the connector, not in Cloudflare Workers.
const path='/accounts/'+accountId+'/d1/database/0856325e-3d9f-41cf-aba9-ebecf9e2c6f0/query';
const assert=(v,w)=>{if(!v)throw Error('isolated D1 phase: '+w);};
const canonical=x=>Array.isArray(x)?x.map(canonical):(x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x);
const equal=(a,b,w)=>assert(JSON.stringify(canonical(a))===JSON.stringify(canonical(b)),w);
const marker=await cloudflare.request({method:'POST',path,body:{sql:"SELECT binding FROM xile_preview_identity WHERE scope='isolated-preview-only'",params:[]}});
equal(marker.result?.[0]?.results,[{binding:'XILE_ELECTION_DB'}],'marker mismatch');
const prep=(sql,...params)=>({sql:sql.replace(/\bxile_/g,prefix+'xile_'),params});
let calls=0;const cap=140;
const request=async body=>{
 assert(calls<cap,'request budget');
 calls++;
 const result=await cloudflare.request({method:'POST',path,body});
 assert(Array.isArray(result.result)&&result.result.every(r=>r.success===true),'D1 acknowledgement');
 return result.result;
};
const batch=async a=>typeof a[0]==='string'?request({batch:a.map(sql=>prep(sql))}):request({batch:a});
const row=async(sql,...params)=>(await request(prep(sql,...params)))[0].results[0]??null;
const write=async(sql,...params)=>(await request(prep(sql,...params)))[0];
const db=()=>({prepare(sql){return {bind(...params){return {...prep(sql,...params),first:()=>row(sql,...params),run:()=>write(sql,...params)};}};},
 async batch(stmts){return batch(stmts.map(({sql,params})=>({sql,params})));},withSession(){return this;}});
const parts=500,count=50000,population=parts*count;
const t=1798103607942,id='isolated-npc-v2-count',H=n=>String(n).repeat(64),cid=n=>'PN'+String(n).padStart(9,'0');
const conf={id,text:'批准增加住宅供给',worldMs:t,registry:H(1)};
const snapshot={authorityPin:H(7),snapshotRoot:H(3),identityRoot:H(4),population,memoryRoot:H(5),
 effects:[{axis:'housing',change:1,verified:true}]};
const stages=[];
const clean=async()=>{
 const objects=(await request({sql:"SELECT name,type FROM sqlite_schema WHERE substr(name,1,?)=?",params:[prefix.length,prefix]}))[0].results;
 for(const {name,type} of objects)assert(new RegExp('^'+prefix+'xile_[a-z0-9_]+$').test(name)&&['index','trigger','table'].includes(type),'refuse cleanup');
 const order=ddl.map(s=>s.match(/^CREATE (TABLE|TRIGGER) IF NOT EXISTS ([a-z0-9_]+)/m)).filter(Boolean).reverse();
 const actual=new Set(objects.map(o=>o.name));
 const drops=['TRIGGER','TABLE'].flatMap(type=>order.filter(x=>x[1]===type&&actual.has(prefix+x[2])).map(x=>'DROP '+type+' IF EXISTS '+x[2]));
 if(drops.length)await batch(drops);
 const after=(await request({sql:"SELECT count(*) AS n FROM sqlite_schema WHERE substr(name,1,?)=?",params:[prefix.length,prefix]}))[0].results[0].n;
 return after;
};
let ok=false,cleanup=null,last=null,owned=false;
try{
 const before=(await request({sql:"SELECT count(*) AS n FROM sqlite_schema WHERE substr(name,1,?)=?",params:[prefix.length,prefix]}))[0].results[0].n;
 assert(before===0,'namespace already in use');
 owned=true;
 await batch(ddl);
 const keypair=await crypto.subtle.generateKey('Ed25519',false,['sign','verify']);
 const key={keyId:'qa-npc',source:'political-npc',publicKey:Array.from(new Uint8Array(await crypto.subtle.exportKey('raw',keypair.publicKey)),x=>x.toString(16).padStart(2,'0')).join('')};
 const player=await crypto.subtle.generateKey('Ed25519',false,['sign','verify']);
 const playerKey={keyId:'qa-player',source:'player',publicKey:Array.from(new Uint8Array(await crypto.subtle.exportKey('raw',player.publicKey)),x=>x.toString(16).padStart(2,'0')).join('')};
 const aes=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 const signer=newNpcV2ReceiptSigner(key.keyId,keypair.privateKey);
 const makeModel=()=>createNpcV2EntropyModel({readApprovedPreset:async()=>({...conf,...snapshot,verified:true})});
 const makeEntropy=(p,model)=>newReferendumEntropy({db:p,model,vault:newReferendumEntropyVault(aes),readCertified:async()=>null});
 const {lock}=await makeEntropy(db(),makeModel()).reserve(conf);
 const plan=Array.from({length:parts},(_,i)=>({first:i*count+1,count,registered:1}));
 await batch([
  prep('INSERT INTO xile_ref_signer VALUES(?,?,?,?,?,?)',key.keyId,key.source,'Ed25519',key.publicKey,1,253402271999999),
  prep('INSERT INTO xile_ref_signer VALUES(?,?,?,?,?,?)',playerKey.keyId,playerKey.source,'Ed25519',playerKey.publicKey,1,253402271999999),
  prep('INSERT INTO xile_ref_publication_approval VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',id,H(8),'world:1',t,Date.now(),t+100000,t+110000,conf.registry,lock.commitment,H(6),H(9),1,parts,population,JSON.stringify(plan),'fixture-vault'),
  prep('INSERT INTO xile_ref_publication_seal VALUES(?,?,?,?)',id,H(8),'world:1',t+1),
  prep('UPDATE xile_new_referendum SET closed_by_ms=? WHERE id=?',t+110001,id)
 ]);
 stages.push('seeded-isolated');
 let wall=1785000000000,world=t+110002;
 const step=async(ingestAction)=>{
   const p=db(),model=makeModel(),entropy=makeEntropy(p,model);
   const realIngest=newOfficialReceiptIngest({db:p,verifier:newReceiptVerifier([key,playerKey]),gameNow:()=>world,utcNow:()=>wall});
   const neutral=Object.fromEntries(ISSUE_AXES.map(k=>[k,0]));
   return newNpcV2CountRunner({store:newNpcV2RunnerStore(p),model,entropy,signer,
    readClock:async()=>({worldMs:world,serverMs:wall,revision:1,rate:50}),leaseMs:1000,
    readBudget:async({serverMs})=>({enabled:true,units:count,maxUnits:250000,utcDay:Math.floor(serverMs/86400000),validUntil:serverMs+10000}),
    readFrozenRoll:async k=>({...k,verified:true,rollRoot:await npcV2FrozenRollRoot({contestId:id,...k},[cid(k.first)])}),
    readVerifiedShard:async({first,count:n})=>{
      function* rows(){
        for(let i=0;i<n;i++){
         const ordinal=first+i,c=cid(ordinal),eligible=i===0;
         yield {ordinal,cid:c,eligible,profile:eligible?{cid:c,snapshotRoot:snapshot.snapshotRoot,identityRoot:snapshot.identityRoot,scope:'fictional-npc-only',
          age:31,occupation:'制造',incomeBand:3,educationLevel:3,serviceBp:4100,trustBp:4400,participationBp:9000,
          party:{scope:'fictional-party',affinity:neutral,identificationBp:0},
          values:{scope:'fictional-values',danmeiAffinity:5000,creativeFreedom:5000,socialProgress:5000,pluralism:5000,heritageAttachment:5000}}:null};
        }
      }
      return {...snapshot,frozenWorldMs:t,verified:true,rows:rows()};
    },readVerifiedMemory:async()=>({verified:true,root:snapshot.memoryRoot,lookup:()=>({})}),
    ingest:envelope=>ingestAction?ingestAction(envelope,realIngest):realIngest(envelope)
   })(id);
 };
 let e0,e1;
 const inspect=async()=>row(`SELECT
   (SELECT next_part FROM xile_npc_v2_count_cursor WHERE contest_id=?) AS cursor,
   (SELECT count(*) FROM xile_ref_receipt_proof WHERE election_id=?) AS proofs,
   (SELECT count(*) FROM xile_new_referendum_progress WHERE election_id=?) AS receipts,
   (SELECT coalesce(sum(reserved_units),0) FROM xile_npc_v2_count_budget) AS budget,
   (SELECT count(*) FROM xile_ref_receipt_proof p JOIN xile_new_referendum_progress r
    USING(election_id, source, part) WHERE p.election_id=? AND p.progress_digest=r.digest) AS matching`,id,id,id,id);
 equal(await step(async(e,persist)=>{e0=e;await persist(e);throw Error('modeled response loss');}),{status:'retry-pending',part:0},'after-commit interruption');
 equal(await inspect(),{cursor:0,proofs:1,receipts:1,budget:50000,matching:1},'durability before checkpoint');
 equal(await step(),{status:'deferred'},'live lease must block');
 wall+=1001;world+=50050;
 equal(await step(async(e,persist)=>{equal(e,e0,'exact postcommit retry');return persist(e);}),{status:'checkpointed',part:0,replayed:true},'postcommit recovery');
 stages.push('post-commit-recovered');
 equal(await step(async e=>{e1=e;throw Error('modeled outage before ingest');}),{status:'retry-pending',part:1},'precommit interruption');
 equal(await inspect(),{cursor:1,proofs:1,receipts:1,budget:150000,matching:1},'precommit cannot write');
 wall+=1001;world+=50050;
 equal(await step(async(e,persist)=>{equal(e,e1,'exact precommit retry');return persist(e);}),{status:'checkpointed',part:1,replayed:false},'precommit recovery');
 stages.push('pre-commit-recovered');
 equal(await step(),{status:'checkpointed',part:2,replayed:false},'following shard');
 equal(await step(),{status:'deferred'},'daily limit');
 last=await inspect();
 equal(last,{cursor:3,proofs:3,receipts:3,budget:250000,matching:3},'three unique receipts');
 stages.push('three-shards-verified');
 ok=true;
}catch(e){
 stages.push(String(e).split('\n')[0].slice(0,270));
}finally{
 try{if(owned)cleanup=await clean();}catch(e){cleanup=String(e).split('\n')[0].slice(0,270);}
}
return {ok:ok&&cleanup===0,scope:'isolated-preview-only',stages,cleanup,last,calls};
