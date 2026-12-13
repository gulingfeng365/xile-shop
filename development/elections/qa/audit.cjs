'use strict';
const {start,root,old,origin,sha,oldhash,now,tokens,uids}=require('./env.cjs');
const {randomUUID}=require('node:crypto'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const stage=path.resolve(process.argv[2]||root+'/elector40/stage');
const out=path.resolve(__dirname,process.argv[3]||'evidence');
assert.ok(out.startsWith(__dirname+'/'),'refuse output outside QA');
fs.mkdirSync(out,{recursive:true});
const read=p=>fs.readFileSync(p,'utf8');
const files=()=>Object.fromEntries(fs.readdirSync(stage,{recursive:true}).filter(f=>fs.lstatSync(path.join(stage,f)).isFile()).sort().map(f=>[f,sha(fs.readFileSync(path.join(stage,f)))]));
const report={time:now(),mode:'Independent local M39→candidate→M39→candidate. Synthetic accounts. No production access.',node:process.version,baseline:oldhash,files:files(),passes:[]};
const save=()=>fs.writeFileSync(path.join(out,'evidence.json'),JSON.stringify(report,null,2));
function pass(name,details={}){report.passes.push({name,...details});console.log(name,details);save()}
const persist=fs.mkdtempSync(__dirname+'/isolated-');
let h;
const pause=ms=>new Promise(ok=>setTimeout(ok,Math.max(0,ms)));
const switchTo=async (p,bound)=>{if(h)await h.close();h=await start(p,persist,bound)};
async function baseline(){
 const body={};
 for(const k of ['orders','bank','session','assembly','assembly?view=policies']){
  let {code,data}=await h.api(k,'a');assert.equal(code,200,k);
  body[k]=data;
 }
 assert.equal(body.session.user.balance,100);assert.equal(body.orders.inventory[0].id,'tea');
 assert.equal(body.assembly.seatCount,31);assert.equal(body.assembly.proposals.find(p=>p.id==='archive-bulletin').myVote,'yes');
 return Object.fromEntries(Object.entries(body).map(([k,v])=>[k,sha(JSON.stringify(v))]));
}
const choice=(who,poll='audit1',id='east',requestId=randomUUID())=>({electionId:poll,optionId:id,requestId,voterTag:tags[who]});
const tags={};
const vote=async(who,body,from)=>(await h.api('elections',who,body,from));
const count=async(table,poll)=>(await h.ev.prepare('SELECT count(*) AS n FROM '+table+' WHERE election_id=?').bind(poll).first()).n;
const receiptCount=poll=>count('civic_receipts',poll),ballotCount=poll=>count('civic_ballots',poll);
const poll=async (who,id)=>{
 const {data,code}=await h.api('elections',who);assert.equal(code,200);
 assert.equal(data.authenticated,!!who&&who!=='expired');
 if(data.authenticated){assert.match(data.voterTag,/^[a-f0-9]{64}$/);if(tags[who])assert.equal(data.voterTag,tags[who]);tags[who]=data.voterTag}
 else assert.equal(data.voterTag,null);
 const body=JSON.stringify(data);
 for(const x of [...Object.values(tokens),...Object.values(uids),'password_hash','fingerprint','nonce','user_id','receipt','requestId','offline-'])assert.ok(!body.includes(x),'unexpected election disclosure');
 for(const election of data.elections){
  if(election.stage!=='closed')for(const op of election.options)assert.equal(op.votes,null);
  if(!data.authenticated){assert.equal(election.eligible,false);assert.equal(election.hasVoted,false)}
 }
 return id?data.elections.find(x=>x.id===id):data;
};
async function seed(id,open,close,kind='election',publish=true){
 const ins=(part,...params)=>h.ev.prepare('INSERT INTO '+part).bind(...params);
 await h.ev.batch([
  ins('civic_elections(id,title,kind,opens_at,closes_at) VALUES(?,?,?,?,?)',id,'隔离测试 '+id,kind,open,close),
  ins('civic_options(election_id,id,label,position) VALUES(?,?,?,?)',id,'east','东岸',1),
  ins('civic_options(election_id,id,label,position) VALUES(?,?,?,?)',id,'west','西岸',2),
  ins('civic_roll(election_id,user_id) VALUES(?,?)',id,uids.a),
  ins('civic_roll(election_id,user_id) VALUES(?,?)',id,uids.b),
  ...(publish?[ins('civic_publications(election_id) VALUES(?)',id)]:[])
 ]);
}
const immutable=async(sql,...params)=>{await assert.rejects(h.ev.prepare(sql).bind(...params).run(),/D1_ERROR/)};
async function main(){
 const oldCode=read(old+'/_worker.js'),candidate=read(stage+'/_worker.js');
 assert.equal(sha(oldCode),oldhash);
 const extra=read(path.resolve(process.env.QA_MODULE||root+'/elector40/server/elections.js'))+'\n';
 const mount='  { routePath: "/api/elections", mountPath: "/api", method: "", middlewares: [], modules: [civicElectionEndpoint] },\n';
 assert.equal(sha(candidate.replace(extra,'').replace(mount,'')),oldhash,'legacy Worker differs beyond reviewed inserts');
 report.moduleHash=sha(extra.slice(0,-1));
 const lines=candidate.split('\n'),before=oldCode.split('\n');let j=0;
 for(const line of lines)if(line===before[j])j++;
 assert.equal(j,before.length,'legacy lines changed, inspect diff');
 pass('Legacy Worker source lines preserved in order',{oldLines:before.length,newLines:lines.length});
 await switchTo(old,false);report.baseSchema=await h.init();
 const captureDDL=async()=>sha(JSON.stringify(await h.rows("SELECT type,name,tbl_name,sql FROM sqlite_master ORDER BY type,name")));
 const oldTables=await h.snapshot(),signature=await baseline(),ddl=await captureDDL();
 const verifyOld=async()=>{assert.equal(await captureDDL(),ddl,'legacy DDL changed');assert.deepEqual(await h.snapshot(),oldTables,'legacy D1 changed');assert.deepEqual(await baseline(),signature,'legacy API changed')};
 pass('M39 local database, synthetic accounts, previous proposal ballot, bank, mail, orders, inventory, admin, ledger',{tables:Object.keys(oldTables).length,migrations:Object.keys(report.baseSchema).length});
 await switchTo(stage,false);
 const guest=await poll();assert.equal(guest.configured,false);assert.deepEqual(guest.elections,[]);
 await poll('a');assert.equal((await vote('a',choice('a'))).code,503);
 await verifyOld();pass('No election binding: empty read, reject write, legacy routes unchanged');
 if(!process.env.ONLY_API)await require('./ui.cjs')({h,mode:'unbound',pass,out});
 await switchTo(stage,true);
 assert.equal((await h.api('elections')).code,503,'unmigrated DB failed open');
 assert.equal((await vote('a',choice('a'))).code,503);
 pass('Bound but missing schema returns 503 for read/write, no invented result');
 const schema=path.resolve(process.env.QA_SCHEMA||root+'/elector40/server/schema.sql');
 const migrate=()=>h.migrate(schema,h.ev);
 report.electionSchema=await migrate();await migrate();
 const liveEmpty=await poll();assert.equal(liveEmpty.configured,true);assert.deepEqual(liveEmpty.elections,[]);
 await verifyOld();pass('Independent election database: apply schema twice, no election manufactured');
 if(!process.env.ONLY_API)await require('./ui.cjs')({h,mode:'empty',pass,out});
 await seed('private1',now(60000),now(120000),'election',false);
 assert.equal((await poll('a')).elections.length,0);
 const opens=now(3000),closes=now(11000);
 await seed('audit1',opens,closes);
 await seed('audit2',opens,now(3600000),'referendum');
 await seed('late1',opens,closes);
 await seed('future1',now(100000),now(120000));
 assert.equal((await poll('a','audit1')).stage,'upcoming');
 assert.equal((await vote('a',choice('a'))).code,409);
 assert.equal(await ballotCount('audit1'),0);
 await immutable("INSERT INTO civic_roll(election_id,user_id) VALUES('audit1',?)",uids.c);
 await immutable("UPDATE civic_options SET label='Changed' WHERE election_id='audit1' AND id='east'");
 await immutable("UPDATE civic_elections SET title='Changed' WHERE id='audit1'");
 pass('Unpublished hidden; pre-open blocked; published roll, options and title immutable');
 await pause(Date.parse(opens)-Date.now()+80);
 for(const who of [undefined,'expired','a','b','c']){
  const e=await poll(who,'audit1');
  assert.equal(e.registered,2);assert.equal(e.stage,'open');assert.equal(e.cast,0);
  assert.equal(e.eligible,['a','b'].includes(who));assert.equal(e.hasVoted,false);
 }
 for(const [who,v,code,from] of [
  [undefined,choice('a'),401],['expired',choice('a'),401],['c',choice('c'),403],
  ['a',choice('a'),403,'https://other.invalid'],['b',choice('a'),409],
  ['a',choice('a','audit1','not-registered'),400],['a',choice('a','audit1','east','not-uuid'),400]
 ]){
  const reply=await vote(who,v,from);assert.equal(reply.code,code,JSON.stringify(reply));
 }
 assert.equal(await ballotCount('audit1'),0);assert.equal(await receiptCount('audit1'),0);
 pass('Guest, expired session, unregistered owner, cross-origin, changed session, unknown option, malformed request rejected');
 const a=choice('a'),b=choice('b','audit1','west');
 const submit=(who,v)=>vote(who,v);
 const race=await Promise.all([submit('a',a),submit('a',a)]);
 assert.deepEqual(race.map(x=>x.code).sort(),[200,201]);
 for(const r of race)assert.deepEqual(r.data,{ok:true,replayed:r.code===200});
 for(const v of [{...a,optionId:'west'},choice('a'),choice('a','audit1','west')])assert.equal((await vote('a',v)).code,409);
 assert.equal(await ballotCount('audit1'),1);assert.equal(await receiptCount('audit1'),1);
 assert.equal((await poll('a','audit1')).hasVoted,true);assert.equal((await poll('b','audit1')).hasVoted,false);
 assert.equal((await poll(undefined,'audit1')).cast,1);
 const conflict=await Promise.all([submit('b',b),submit('b',choice('b'))]);
 assert.deepEqual(conflict.map(x=>x.code).sort(),[201,409]);
 const west=conflict[0].code===201?1:0;
 assert.equal(await ballotCount('audit1'),2);assert.equal(await receiptCount('audit1'),2);
 await immutable("UPDATE civic_ballots SET option_id='west' WHERE election_id='audit1'");
 await immutable("DELETE FROM civic_ballots WHERE election_id='audit1'");
 const columns=async table=>(await h.ev.prepare('PRAGMA table_info('+table+')').all()).results.map(r=>r.name);
 const ballotCols=await columns('civic_ballots'),receiptCols=await columns('civic_receipts');
 assert.ok(!ballotCols.includes('user_id')&&!receiptCols.includes('option_id'));
 assert.deepEqual(ballotCols.filter(x=>receiptCols.includes(x)),['election_id']);
 pass('Concurrent replay, changed vote and concurrent conflicting ballots: one receipt and ballot per voter; immutable split storage',{race:race.map(r=>r.code),conflict:conflict.map(r=>r.code),ballotCols,receiptCols});
 await pause(Date.parse(closes)-Date.now()+100);
 const result=await poll(undefined,'audit1');assert.equal(result.stage,'closed');
 assert.equal(result.cast,2);assert.equal(result.options.find(x=>x.id==='west').votes,west);
 assert.equal(result.options.find(x=>x.id==='east').votes,2-west);
 assert.equal((await vote('b',choice('b'))).code,409);
 assert.equal(await ballotCount('audit1'),2);
 assert.equal((await vote('a',choice('a','late1'))).code,409);
 assert.equal(await ballotCount('late1'),0);
 assert.equal((await vote('a',a)).code,200);
 assert.equal((await poll(undefined,'late1')).options.every(o=>o.votes===0),true);
 pass('Actual Worker clock reaches close; public tally independently recomputed; no post-close change',{cast:result.cast,west,east:2-west});
 await migrate();assert.equal(await ballotCount('audit1'),2);
 const after=await poll('a','audit1');await verifyOld();
 await switchTo(old,false);await verifyOld();
 await switchTo(stage,true);
 assert.deepEqual(await poll('a','audit1'),after);assert.equal(await receiptCount('audit1'),2);
 pass('Reapply migration, restart workerd with original Worker, restore candidate: old data and election receipts intact');
 if(!process.env.ONLY_API)await require('./ui.cjs')({h,mode:'published',pass,out,ballotCount,poll});
 for(let i=0;i<49;i++)await seed('filler'+i,now(3600000+i*60000),now(7200000+i*60000));
 const ceiling=await poll('b');
 assert.equal(ceiling.elections.length,48);assert.equal(ceiling.elections[0].id,'audit2');assert.equal(ceiling.elections[1].id,'future1');
 assert.equal(ceiling.elections.at(-1).id,'filler45');
 pass('Beyond display limit, live vote and nearest upcoming polls prioritized',{listed:48,published:53});
 await verifyOld();assert.deepEqual(files(),report.files);
 pass('All legacy tables, legacy API signatures and candidate files unchanged');
 report.result='passed';report.end=now();save();
}
main().catch(e=>{report.result='failed';report.reason=e.message;save();console.error(e);process.exitCode=1}).finally(async()=>{if(h)await h.close();fs.rmSync(persist,{recursive:true,force:true})})
