import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {serveIsolatedShorePractice,isolatedShorePracticePolicy} from './world63-lake-shore-practice.mjs';

export async function checkShorePracticeUI({mobility,html,practiceHtml}){
 // HTML/interface assertions are not a browser click test. The rest of this
 // check exercises those exact, same-origin routes over real loopback HTTP.
 assert.match(html,/<button id="practiceEntry" hidden disabled>湖边练习<\/button>/);
 assert.match(html,/id="drawer" aria-label="可选隔离练习" hidden/);
 assert.match(html,/id="practiceFrame" title="泳资练习"/);
 assert.match(html,/\$\('practiceEntry'\)\.addEventListener\('click',\(\)=>command\('open'\)\)/);
 assert.match(html,/\$\('practiceEntry'\)\.hidden=!s\.mayOpen/);
 assert.match(html,/s\.open&&!\$\('practiceFrame'\)\.getAttribute\('src'\)/);
 assert.match(html,/min-height:44px/);

 const server=await serveIsolatedShorePractice({policy:isolatedShorePracticePolicy,mobility,html,practiceHtml});
 const origin=new URL(server.url).origin;
 try{
  const first=await fetch(server.url);
  assert.equal(first.status,200);assert.match((await first.text()),/data-isolated-lake-shore/);
  const cookie=first.headers.get('set-cookie')?.split(';')[0];assert.match(cookie,/^practice_role=/);
  const route=suffix=>suffix.startsWith('/practice')?origin+suffix:server.url+suffix;
  const get=async(path,withCookie=true)=>fetch(route(path),withCookie?{headers:{cookie}}:{});
  const post=(path,body,from=origin)=>fetch(route(path),{method:'POST',
   headers:{origin:from,cookie,'content-type':'application/json'},body:JSON.stringify(body)});
  const read=async()=>{const r=await get('/state');assert.equal(r.status,200);return r.json()};
  const initial=await read();
  assert.equal(initial.venue,'isolated-shore');assert.equal(initial.mode,'observed-dry');
  assert.equal(initial.mayOpen,false);assert.equal(initial.open,false);assert.equal(initial.qualification,'unknown');
  assert.equal((await get('/state',false)).status,401);
  assert.equal((await get('/practice')).status,403);
  assert.equal((await post('/practice/action',{action:'start'})).status,403);
  assert.equal((await post('/action',{action:'open'})).status,409);
  assert.equal((await post('/action',{action:'open',x:0,y:0})).status,400);
  assert.equal((await post('/action',{action:'open'},'http://other.invalid')).status,403);
  let shore,approach=0;
  for(let i=0;i<19;i++){
   const r=await post('/action',{action:initial.toward});assert.equal(r.status,200);shore=(await r.json()).state;approach++;
   if(shore.mayOpen)break;
  }
  assert.equal(shore.mode,'observed-shallows');assert.equal(shore.mayOpen,true);
  assert.equal(shore.open,false,'optional practice remains closed on reaching shallow shore');
  assert.equal(shore.qualification,'unknown');assert.equal(shore.receipt,null);
  const interaction=await post('/action',{action:'open'});assert.equal(interaction.status,200);
  const entered=(await interaction.json()).state;assert.equal(entered.open,true);assert.equal(entered.receipt,null);
  const practice=await get('/practice');assert.equal(practice.status,200);
  assert.match(await practice.text(),/data-isolated-swim-practice/);
  const before=(await (await get('/practice/scene-condition')).json()).me;
  assert.equal(before.cid,'practice-CID-A');assert.equal(before.generation,1);assert.equal(before.sceneCondition.swimTrained,false);
  assert.equal((await post('/action',{action:initial.toward})).status,409,'the world actor does not move while the exercise is open');
  let completed;
  for(const action of ['start','right','up','right','right','down','down','right','up']){
   const r=await post('/practice/action',{action});assert.equal(r.status,200);completed=(await r.json()).state;
   if(!completed.receipt)assert.equal(completed.qualification,'unknown');
  }
  assert.equal(completed.receiptCount,1);assert.equal(completed.receipt.outcome,'passed');
  const certified=(await (await get('/practice/scene-condition')).json()).me;
  assert.equal(certified.cid,before.cid);assert.equal(certified.generation,before.generation);
  assert.equal(certified.sceneCondition.swimTrained,true);
  const closed=await post('/action',{action:'close'});assert.equal(closed.status,200);
  const returned=(await closed.json()).state;
  assert.equal(returned.open,false);assert.equal(returned.mode,'observed-shallows');assert.equal(returned.qualification,'trained');
  assert.equal(returned.receipt.id,completed.receipt.id);assert.equal(returned.receiptCount,1);
  assert.equal(returned.marker.x,shore.marker.x);assert.equal(returned.marker.y,shore.marker.y);
  assert.equal(returned.health.value,initial.health.value);assert.equal(returned.shield.value,initial.shield.value);
  assert.equal((await get('/practice')).status,403);
  let inLake=returned;
  for(let i=approach;i<19;i++){
   const r=await post('/action',{action:initial.toward});assert.equal(r.status,200);inLake=(await r.json()).state;
  }
  assert.equal(inLake.mode,'observed-deep');assert.equal(inLake.mayOpen,false);
  assert.equal((await post('/action',{action:'open'})).status,409);
  assert.equal(inLake.health.value,initial.health.value);assert.equal(inLake.shield.value,initial.shield.value);
  assert.equal((await post('/purchase',{action:'open'})).status,404);
  return {formalHTMLWiring:true,loopbackHTTP:true,shallowOnly:true,approachSteps:approach,optional:true,
   sameRoleReceipt:true,receiptCount:1,returnedToSameShore:true,deepDenied:true,health:initial.health.value,shield:initial.shield.value,
   mobileBrowserClick:false};
 }finally{await server.close()}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const path=process.argv[2];if(!path)throw Error('supply the reviewed c9125fd Mobility worktree');
 const from=name=>import(pathToFileURL(resolve(path,'development/society',name)).href);
 const mobility={...await from('world63-lake-observation-preview.mjs'),...await from('world63-lake-committed-path-producer.mjs')};
 const html=await readFile(new URL('./world63-lake-shore-practice.html',import.meta.url),'utf8');
 const practiceHtml=await readFile(new URL('./world63-swim-practice.html',import.meta.url),'utf8');
 console.log(JSON.stringify(await checkShorePracticeUI({mobility,html,practiceHtml})));
}
