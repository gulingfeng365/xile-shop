import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import before from './patched.mjs';
import after from './retired.mjs';
const era=JSON.parse(readFileSync('./calendar.json','utf8'));
const now=era.anchorWorldMs,server=1797289604017;
let sql=[];
const clockRow={world_ms:now,server_ms:server,rate:50,paused:1,revision:1,anchor_world_ms:now,anchor_server_ms:server,day_index:20863,floor_day_index:20863};
const env={WORLD:{prepare(q){sql.push(q);assert.equal(q,'SELECT * FROM xile_world_now');return {first:()=>clockRow}}},GAME_CALENDAR_ERA:JSON.stringify(era)};
const base='https://xn--fjqs1p.shop';
const req=(path,method='GET')=>new Request(base+path,{method});
for(const p of ['/transit','/transit/','/transit?old=1']){
 for(const m of ['GET','HEAD']){
  const result=await after.fetch(req(p,m),env);
  assert.equal(result.status,302);assert.equal(result.headers.get('Location'),'/map');assert.equal(await result.text(),'');
 }
 assert.equal((await after.fetch(req(p,'POST'),env)).status,405);
}
assert.equal(sql.length,0);
assert.deepEqual(await(await after.fetch(req('/api/world/clock'),env)).json(),await(await before.fetch(req('/api/world/clock'),env)).json());
assert.equal(sql.length,2);
let upstream;globalThis.fetch=async(u,o)=>{upstream=[u.href,o];return new Response('unchanged-origin')};
assert.equal(await(await after.fetch(req('/api/world/transit?from=bus'),env)).text(),'unchanged-origin');
assert.deepEqual(upstream,['https://xile-shop.pages.dev/api/world/transit?from=bus',{method:'GET',redirect:'manual'}]);
console.log('GET/HEAD retire only transit page, no DB reads on redirect, clock and ticket fallback identical');
