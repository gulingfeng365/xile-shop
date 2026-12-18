import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import test from 'node:test';

const source=process.env.XILE_TEST_REF?execFileSync('git',['show',process.env.XILE_TEST_REF+':site/city2d.js'],{encoding:'utf8'}):readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const action=source.slice(source.indexOf('const busCancel='),source.indexOf('const busLastWalk='));
function fixture(wait,automatic=false){
 const notices=[],ctx={busWait:wait,busHud:{hidden:false},button:(_title,fn)=>fn,x:12,y:34,tell:v=>notices.push(v),
  cancelAutoTrip:()=>{if(!automatic)return false;notices.push('已取消自动出行');ctx.busWait=null;ctx.busHud.hidden=true;return true}};
 const click=runInNewContext(action+'\nbusCancel',ctx);
 return {click,notices,state:()=>[ctx.busWait,ctx.busHud.hidden,ctx.x,ctx.y]};
}
test('explicit manual cancellation clears the target and identifies the station without moving',()=>{
 const f=fixture({from:'杏花北苑站'});f.click();
 assert.deepEqual(f.state(),[null,true,12,34]);
 assert.deepEqual(f.notices,['已取消在 杏花北苑站 的候车。你仍在原地。']);
 f.click();assert.equal(f.notices.length,1);
});
test('automatic cancellation keeps its own message and no target does not fabricate a notice',()=>{
 const a=fixture({from:'银杏路'},true);a.click();
 assert.deepEqual(a.notices,['已取消自动出行']);
 const absent=fixture(null);absent.click();
 assert.deepEqual(absent.notices,[]);assert.deepEqual(absent.state(),[null,false,12,34]);
});
