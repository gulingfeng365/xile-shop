import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {verifyBusContinuation} from '../site/city2d-traffic-clock.js';
import {metresFor} from '../site/city2d-grid.js';

const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const begin=source.indexOf("  if(continuation.kind==='hold'){");
const end=source.indexOf('  busHud.hidden=true;busLastWalk.hidden=true;',begin);
const showHold=Function('autoTrip','continuation','next','x','y','metresFor','busHud','busCancel','busBoard','busLastWalk','busCaption',source.slice(begin,end));
const stop={name:'大学路',x:7844220,y:8347165};
const target={name:'总统府',x:7890300,y:8343720};
const leg={from:'银杏路',to:stop.name,line:{route:'silver-bus:01',mode:'公交'}};
function stalled(trip,next){
 const continuation=verifyBusContinuation(trip,stop,{currentScope:'fixture-role',floorPoint:()=>null,walk:()=>null,
  serves:()=>false,verifiedLongWalking:()=>null});
 assert.equal(continuation.kind,'hold');
 const hud={},cancel={},board={},retry={},caption={};
 showHold(trip,continuation,next,stop.x,stop.y,metresFor,hud,cancel,board,retry,caption);
 assert.equal(trip.state,'paused-at-stop');
 assert.equal(hud.hidden,false);assert.equal(cancel.hidden,false);assert.equal(board.hidden,true);assert.equal(retry.hidden,false);
 return {retry:retry.textContent,notice:caption.textContent};
}
const make=legs=>({scope:'fixture-role',index:1,legs,partial:true,actualAlight:stop,destination:target});
test('a failed last walk identifies the actual alighting curb and keeps the original destination',()=>{
 const trip=make([leg]);
 const row=stalled(trip,null);
 assert.equal(row.retry,'查找剩余步行路线');
 assert.match(row.notice,/已在 大学路 下车，距 总统府 约 \d+ 米（直线）/);
 assert.match(row.notice,/未确认可走的步行路线。可重试，或打开「找地点」从当前位置重新规划/);
 assert.doesNotMatch(row.notice,/已到目的地|已上车|已换乘/);
 assert.equal(trip.destination,target);assert.equal(trip.actualAlight,stop);
});
test('an interline hold still identifies an unconfirmed transfer and not a final walk',()=>{
 const next={from:stop.name,to:'另一站',line:{route:'fixture',mode:'公交'}};
 const trip=make([leg,next]);
 assert.deepEqual(stalled(trip,next),{retry:'重新核对换乘路线',notice:'已在 大学路 下车，未确认可走的换乘路线。'});
});
