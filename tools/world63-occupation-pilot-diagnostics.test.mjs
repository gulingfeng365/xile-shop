import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {patchOccupationPilotDiagnostics} from './world63-occupation-pilot-diagnostics-patch.mjs';
test('explicit URL only logs coarse stage, never response/private details; 404 remains hidden',async()=>{
 const old=globalThis.location,original=console.warn,logs=[];
 try{
  globalThis.location={search:'?pop-pilot=1'};
  console.warn=(...x)=>logs.push(x);
  const m=await import('../site/city2d-occupation-pilot.js?diag');
  const r=m.createOccupationPilotClient(async()=>new Response(JSON.stringify({pilot:{ok:false,private:'do-not-print'}}),{status:200}));
  assert.equal(await r.read(),null);assert.deepEqual(r.lastRead(),{status:200,authorized:true,issue:'runtime-not-ok'});
  assert.deepEqual(logs,[['[POP pilot]','GET HTTP',200],['[POP pilot]','GET rejected','runtime-not-ok']]);
  logs.length=0;
  const blocked=m.createOccupationPilotClient(async()=>new Response('private blocked body',{status:404}));
  assert.equal(await blocked.read(),null);assert.deepEqual(blocked.lastRead(),{status:404,authorized:false,issue:null});
  assert.deepEqual(logs,[['[POP pilot]','GET HTTP',404]]);
  logs.length=0;
  const broken=m.createOccupationPilotClient(async()=>new Response('not-json-private',{status:200}));
  assert.equal(await broken.read(),null);assert.equal(broken.lastRead().issue,'json-parse');
  assert.ok(!JSON.stringify(logs).includes('private'));
  globalThis.location={search:''};
  const normal=await import('../site/city2d-occupation-pilot.js?ordinary-diag');
  logs.length=0;await normal.createOccupationPilotClient(async()=>new Response('{}',{status:404})).read();
  assert.deepEqual(logs,[]);
 }finally{console.warn=original;if(old===undefined)delete globalThis.location;else globalThis.location=old}
});
if(process.env.XILE_POP_PILOT_UI_V2)test('only explicit pilot mount block changed; existing routes unchanged',()=>{
 const before=readFileSync(process.env.XILE_POP_PILOT_UI_V2,'utf8'),after=patchOccupationPilotDiagnostics(before);
 assert.deepEqual(before.match(/^const endpoint=.*$/gm),after.match(/^const endpoint=.*$/gm));
 assert.deepEqual(before.split('\n').filter(x=>x.includes('X-Xile-Map-Mode')),after.split('\n').filter(x=>x.includes('X-Xile-Map-Mode')));
 assert.match(after,/console\.warn\('\[POP pilot\]','module-or-mount','failed'\)/);
 assert.throws(()=>patchOccupationPilotDiagnostics(after),/anchor/);
});
