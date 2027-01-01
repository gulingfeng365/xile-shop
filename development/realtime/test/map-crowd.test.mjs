import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {sharedBrowser,refresh} from '../fixtures/browser.mjs';
import {mapChannel,start,stop} from '../fixtures/map-channel.mjs';
import {Region} from '../src/region.mjs';
import {regionalView} from '../src/interest.mjs';
import {member} from '../fixtures/connection.mjs';

test('R849 canvas switches 1000 appearances between detail and density without adding interaction bodies',
 {skip:process.env.XLRT_REAL!=='1',timeout:90000},async t=>{
 let budget=24,projections=new Map();
 const adapter=mapChannel({create:options=>new Region({...options,...regionalView({
  bounds:options.bounds,visible:(_,q)=>q.allowed,priority:(_,q)=>q.alias==='r999',
  neighbours:()=>projections,budget:()=>({detailBudget:budget})
 })})});
 const rig=await sharedBrowser(adapter);
 t.after(()=>rig.close());
 const page=await rig.open(0);
 await refresh(page);await start(page);
 await page.waitForFunction(()=>window.__rt.client.state==='live'&&!!window.__rt.drawn);
 const {c,r}=adapter.channels.get(0);
 const {x,y}=c.actor;
 const rows=Array.from({length:1000},(_,i)=>member('r'+i,{x:x+(i%32-16)*10,y:y+(Math.floor(i/32)-15)*8}));
 const seen=[];
 for(const [n,limit] of [[1000,24],[300,48],[300,16],[300,48],[1000,24],[0,0]]){
  budget=limit;
  projections=new Map(rows.slice(0,n).map(row=>[row.alias,row]));
  projections.set('outside',member('outside',{x,y,room:'home:1'}));
  projections.set('denied',member('denied',{x,y,allowed:false}));
  assert.equal(r.snapshot(c),true);
  await page.waitForFunction(number=>window.__rt.client.number>=number,c.number);
  const stats=await page.evaluate(async()=>{
   await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
   const rt=window.__rt,groups=rt.crowds(),actors=rt.players(),aliases=new Set(actors.map(q=>q.alias));
   return {...rt.drawn,unique:aliases.size,players:actors.length,hidden:aliases.has('outside')||aliases.has('denied'),
    immediate:aliases.has('r999'),total:groups.reduce((n,t)=>n+t.count,actors.length),
    overlap:groups.some(g=>aliases.has(g.alias)),detail:window.__xlrt.count};
  });
  seen.push(stats);assert.equal(stats.total,n);assert.equal(stats.hidden,false);assert.equal(stats.original,0);
  assert.equal(stats.players,limit+Number(n===1000));assert.equal(stats.unique,stats.players);
  assert.equal(stats.immediate,n===1000);assert.equal(stats.overlap,false);
  assert.equal(stats.painted,n-stats.players);
  if(n)assert.ok(stats.detail>0);else assert.equal(stats.tiles,0);
 }
 await stop(page);
 await page.waitForFunction(()=>window.__rt.status().state==='off');
 assert.deepEqual(rig.faults,[]);
 const result={scope:'one Chromium canvas, synthetic authorised views, R849 loopback, no 1000-connection claim',
  observations:seen,transmission:adapter.counts};
 if(process.env.XLRT_RECORD==='1')writeFileSync(new URL('../evidence/s4-canvas.json',import.meta.url),JSON.stringify(result,null,2)+'\n');
 t.diagnostic(JSON.stringify(result));
});
