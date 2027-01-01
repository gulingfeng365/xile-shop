import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const testFile=pathToFileURL(process.cwd()+'/world63-npc-bakery-commute-workerd.test.mjs');
const root=new URL('.',testFile).href;
let src=readFileSync(testFile,'utf8')
  .replaceAll('import.meta.url',JSON.stringify(testFile.href))
  .replaceAll(/from\s*'(\.\.?\/[^']+)'/g,(_,rel)=>'from '+JSON.stringify(new URL(rel,testFile).href))
  .replace("const{Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_PACKAGE).href),mf=new Miniflare({",
    "const{Miniflare,convertV4MiniflareOptions}=await import(pathToFileURL(process.env.MINIFLARE_PACKAGE).href),mf=new Miniflare(convertV4MiniflareOptions({")
  .replace("'npc-bakery-workflow-fixture'}});","'npc-bakery-workflow-fixture'}}));")
  .replace(" const fields=[epochId",`
 await run("INSERT INTO society_pop_authority_proofs VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",epochId,epochAt,'fixture-proof','admit',q.ordinal,cid,1,0,30,'1'.repeat(64),'formal-generated-admission','admit:fixture-member');
 await run("INSERT INTO society_pop_authority_proofs VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",epochId,epochAt,'appointment-proof','event',q.ordinal,cid,1,1,30,'2'.repeat(64),'formal-employment','event:fixture-appoint');
 await run('UPDATE society_pop_events SET payload_json=? WHERE request_id=?',C({type:'appointment',data:occupation}),'fixture-appoint');
 const {readStatisticsEvents,statisticsHeadSQL}=await import('${root}world63-statistics-events.mjs');
 const {readStatisticsEconomy}=await import('${root}world63-statistics-economy.mjs');
 async function census(label,travel,onDuty) {
    const head=await db.prepare(statisticsHeadSQL).first();
    const e=await readStatisticsEvents(db,{...head,windows:[[46,46,base.baselineDistrict]]},'day');
    console.log(label,JSON.stringify(e));
    assert.equal(e.commuted,travel);assert.equal(e.travelled,travel);assert.equal(e.onDuty,onDuty);
 }
 const fields=[epochId`)
  .replace("'fixture-range',30,now,'402'","'fixture-range',30,now-1,'402'")
  .replace(" assert.equal((await commute.attendance(task,'on-duty')).ok,false);"," await census('anchored',0,0);assert.equal((await commute.attendance(task,'on-duty')).ok,false);")
  .replace(" const street=await commute.readPresence", " await census('street',1,0);const street=await commute.readPresence")
  .replace(" // The D1 task guard also rejects"," await census('on-duty',1,1);\n // The D1 task guard also rejects")
  .replace(" const completed=await workflow.complete", " await census('off-duty',1,0);const completed=await workflow.complete")
  .replace(" assert.equal((await readFormalNpcPrincipal(db,q,E)).deposit,12);",`
 const wageHead=await db.prepare(statisticsHeadSQL).first();
 console.log('world',wageHead,await db.prepare(\"select json_type(body,'$.now') clockStorage,json_type(body,'$.tick') tickStorage from society_world\").first());
 const logged={prepare:db.prepare.bind(db),async batch(stmts){
    try{return await db.batch(stmts)}catch(e){console.log("batch-failed",e.message);
     for(let it=0;it<stmts.length;it++)try{await stmts[it].all()}catch(err){console.log("statement",it,err.message)}
     throw e;} }};
 const after=await readStatisticsEconomy(logged,wageHead);
 if(!after.ok)console.log("problem",after);
 console.log('wage',JSON.stringify(after.income));
 assert.equal(after.income.total,12);
 assert.equal((await readFormalNpcPrincipal(db,q,E)).deposit,12);`);
await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));

