import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const s=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8'),i=s.indexOf('function tileDestinationEntries('),j=s.indexOf('function destinationEntries(',i);
assert.ok(i>=0&&j>i);
const make=new Function('tile','alternate','stationMode','stationName',`
 const column=()=>1,row=()=>2,nearestSeat=()=>0,cityNames=['喜乐城'],destinationTile=()=>tile;
 const transportStops=new Map([[stationName,{name:stationName,mode:stationMode}]]);
 const transitPlatformPoint=()=>alternate;
 ${s.slice(i,j)}
 return tileDestinationEntries(tile)
`);
const baseline={terminal:{name:'喜乐西站'},key:241469164,x:7892640,y:8346320,stops:{
 'metro-241469164':[7893290,8346600,'喜乐西站','进入铁路候车厅'],
 'known-bus':[7893300,8346660,'独立公交站牌'],
 'other-door':[7893291,8346601,'其他真实入口']
}};
const intended={tile:baseline,id:'metro-241469164',x:7893290,y:8346600};
const read=(p=intended,mode='高铁',t=baseline)=>make(t,p,mode,t.terminal.name).map(q=>q.key);
test('only same registered Xile West exterior point is omitted from generated rows',()=>{
 assert.deepEqual(read(),['door:known-bus','door:other-door']);
});
test('missing, shifted, differently named or independently supplied map point is retained',()=>{
 for(const p of [null,{...intended,x:intended.x+1},{...intended,id:'other-door'},{...intended,tile:{...baseline}}])
  assert.ok(read(p).includes('door:metro-241469164'));
 assert.ok(read(intended,'公交').includes('door:metro-241469164'));
 const other={...baseline,terminal:{name:'松泽湖站'}};
 assert.ok(read({...intended,tile:other},'高铁',other).includes('door:metro-241469164'));
});
