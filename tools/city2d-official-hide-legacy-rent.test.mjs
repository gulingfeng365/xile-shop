import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

test('formal residence desk does not offer the local 20-credit pseudo lease; old mode and authoritative lease are unaffected',()=>{
 const code=name=>readFileSync(new URL('../site/'+name,import.meta.url),'utf8');
 const src=code('city2d.js'),begin=src.indexOf("  if(lot.use==='residential'){\n    if(society?.hour()==null");
 const end=src.indexOf('\n}\n\nlet race=',begin);
 assert.ok(begin>=0&&end>begin);
 const actual=src.slice(begin,end);
 function desk(world63OwnerPlay){
  const clicks=new Map(),book={credit:45},notes=[];
  runInNewContext(actual,{world63OwnerPlay,book,
   lot:{use:'residential',plotId:'road-fixture-original',name:'旧版测试住宅'},
   society:{hour:()=>11},street:{'road-fixture-original':[10,20]},
   add:(label,fn)=>clicks.set(label,fn),changeCredit:d=>{book.credit+=d},note:s=>notes.push(s)});
  return {clicks,book,notes};
 }
 const owner=desk(true),legacy=desk(false);
 assert.deepEqual([...owner.clicks.keys()],['上楼帮忙']);
 assert.deepEqual(owner.book,{credit:45});
 assert.ok(legacy.clicks.has('租住 · 20 联邦币'));
 legacy.clicks.get('租住 · 20 联邦币')();
 assert.equal(legacy.book.credit,25);
 assert.equal(legacy.book.home.id,'road-fixture-original');
 const authoritative=code('city2d-society.js');
 assert.match(authoritative,/button\(lease,'回公寓',.*kind:'rented-apartment'/);
 assert.match(authoritative,/button\(rent,'租住七天',\(\)=>sync\(\{type:'lease',unit:Number\(list\.value\)\}\)\)/);
});
