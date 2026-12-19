import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld63SwimPractice,createWorld63SwimPracticeHandler,isolatedSwimPracticePolicy} from './world63-swim-practice.mjs';

const dummy=()=>createWorld63SwimPractice(isolatedSwimPracticePolicy);
const route=['right','up','right','right','down','down','right','up'];
async function moves(g,steps){let latest;for(const k of steps)latest=(await g.perform(k)).state;return latest}

test('practice requires ordered checkpoints and departure tile; virtual water retains both meters',async()=>{
 const g=dummy(),fresh=g.read();assert.equal(fresh.venue,'practice');
 await g.perform('start');
 let s=await moves(g,['right']);assert.equal(s.grid[s.position.y][s.position.x].symbol,'~');
 assert.equal(s.health,fresh.health);assert.equal(s.shield,fresh.shield);assert.equal(s.qualification,'unknown');
 s=await moves(g,route.slice(1,-1));
 assert.equal(s.checkpoints,2);assert.equal(s.phase,'active');assert.equal(s.receipt,null);
 s=await moves(g,route.slice(-1));assert.equal(s.phase,'passed');assert.equal(s.qualification,'trained');
 assert.equal(s.fixtureCharacter,fresh.fixtureCharacter);
 assert.equal(s.health,fresh.health);assert.equal(s.shield,fresh.shield);assert.equal(s.receipt.outcome,'passed');
 assert.equal(s.receiptCount,1);assert.deepEqual(g.read().receipt,s.receipt);
});

test('B before A and reaching exit too soon do not qualify, a wall does not move the practice actor',async()=>{
 const g=dummy();await g.perform('start');
 const water=await moves(g,['right']);const wall=await moves(g,['right']);
 assert.deepEqual(wall.position,water.position);
 const exit=await moves(g,['down','right','right','right','up']);
 assert.equal(exit.grid[exit.position.y][exit.position.x].symbol,'E');assert.equal(exit.checkpoints,0);
 assert.equal(exit.phase,'active');assert.equal(exit.receipt,null);assert.equal(exit.qualification,'unknown');
});

test('leaving early gives only an incomplete receipt; retries preserve that receipt and later passes are distinct',async()=>{
 const g=dummy();await g.perform('start');await moves(g,['right','up']);
 const early=await moves(g,['leave']);assert.equal(early.phase,'incomplete');assert.equal(early.qualification,'unknown');
 assert.equal(early.receipt.outcome,'incomplete');assert.equal(early.receiptCount,1);
 await g.perform('leave');assert.deepEqual(g.read().receipt,early.receipt);assert.equal(g.read().receiptCount,1);
 await g.perform('start');const finished=await moves(g,route);
 assert.equal(finished.qualification,'trained');assert.notEqual(finished.receipt.id,early.receipt.id);
 assert.equal(finished.receiptCount,2);
});

test('a second practice server has no certification and one complete run is not applied again by rapid repeated input',async()=>{
 const g=dummy();await g.perform('start');await moves(g,route.slice(0,-1));
 await Promise.all([g.perform('up'),g.perform('up'),g.perform('up')]);
 assert.equal(g.read().receiptCount,1);assert.equal(g.read().phase,'passed');
 assert.equal(dummy().read().qualification,'unknown');
 assert.throws(()=>createWorld63SwimPractice({mode:'official'}),/isolated game practice only/);
});

const origin='http://127.0.0.1:4321';
const page='<!doctype html><html data-isolated-swim-practice>Practice</html>';
const get=path=>new Request(origin+path);
const post=(payload,from=origin)=>new Request(origin+'/practice/action',{method:'POST',
 headers:{origin:from,'content-type':'application/json'},body:JSON.stringify(payload)});
test('request layer accepts only practice controls and server projection survives opening the page again',async()=>{
 const handle=createWorld63SwimPracticeHandler({html:page});
 assert.equal((await handle(get('/practice'))).status,200);
 assert.equal((await handle(get('/city2d'))).status,404);
 assert.equal((await handle(post({action:'complete'}))).status,400);
 assert.equal((await handle(post({action:'start',certified:true}))).status,400);
 assert.equal((await handle(post({action:'start'},'http://other.invalid'))).status,403);
 assert.equal((await handle(post({action:'start'}))).status,200);
 let final;for(const action of route)final=await (await handle(post({action}))).json();
 assert.equal(final.state.qualification,'trained');assert.equal(final.state.receiptCount,1);
 assert.equal((await handle(get('/practice'))).status,200);
 const back=await (await handle(get('/practice/state'))).json();
 assert.equal(back.qualification,'trained');assert.deepEqual(back.receipt,final.state.receipt);
});
