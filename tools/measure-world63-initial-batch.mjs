// Read-only build check. Usage: CITY_NATIONAL=1 node tools/measure-world63-initial-batch.mjs <sampled authoritative worldMs>
// Never connects to a DB, uses no device clock, and emits measurements, not seed data.
// Cloudflare limits: https://developers.cloudflare.com/d1/platform/limits/
import assert from 'node:assert/strict';
import {create} from '../development/society/model.mjs';
import {writeState} from '../development/society/storage.mjs';
import {national} from '../site/city2d-grid.js';
if(!national)throw Error('National mode is required');
const arg=process.argv[2];
if(!/^\d{1,15}$/.test(arg??''))throw Error('Supply the previously sampled authoritative worldMs');
const worldMs=Number(arg);
assert.ok(Number.isSafeInteger(worldMs)&&worldMs>=0&&worldMs<253402270000000);
const state=create(worldMs);
const mock={prepare(sql){return {bind(...params){return {sql,params}}}}};
const statements=writeState(mock,state,1);
assert.equal(state.firms.length,63*12);
assert.equal(Object.keys(state.people).length,0);
const textBytes=s=>Buffer.byteLength(s);
const ns=statements.map(({sql,params})=>({
 sql:textBytes(sql),args:params.length,values:params.filter(p=>typeof p==='string').map(textBytes)
}));
const stats={simulatedFirms:state.firms.length,detailedNpcRows:state.npcs.length,initialPlayerCount:Object.keys(state.people).length,
 statementsIncludingCas:statements.length+1,largestSqlBytes:Math.max(...ns.map(x=>x.sql)),
 maxBoundArgs:Math.max(...ns.map(x=>x.args)),largestStringBytes:Math.max(...ns.flatMap(x=>x.values)),
 packedBodyBytes:JSON.stringify(statements).length};
assert.ok(stats.largestSqlBytes<100000&&stats.maxBoundArgs<=100&&stats.largestStringBytes<2000000);
console.log(JSON.stringify(stats));
