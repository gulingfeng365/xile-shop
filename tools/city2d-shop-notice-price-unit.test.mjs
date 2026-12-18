import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const notice=source.match(/function showClosedShopNotice\(id\)\{[\s\S]+?(?=\nfunction showFreightPickupCounter)/)?.[0];
assert.ok(notice);
const text=notice.match(/meta\.textContent=[\s\S]+?(?=\n +action\.append)/)?.[0];
assert.ok(text);
const label=Function('other','destinationDistanceLabel','metresFor','const meta={};'+text+'\nreturn meta.textContent;');
test('正式同类店告示显示投影价格为联邦币，保留数量与距离',()=>{
 const other=Object.freeze({product:'营养餐',price:5,distance:440,stock:14});
 assert.equal(label(other,m=>m+' 米',()=>18),'直线 18 米 · 营养餐 5 联邦币 · 余 14 份');
 assert.equal(label({...other,price:0},m=>m+' 米',()=>18),'直线 18 米 · 营养餐 0 联邦币 · 余 14 份');
 assert.equal(other.price,5);
});
test('价格缺失时不补价格，告示仅指向步行、不触发交易',()=>{
 assert.equal(label({product:'营养餐',price:null,distance:440,stock:14},m=>m+' 米',()=>18),'直线 18 米 · 余 14 份');
 assert.match(source,/world63OwnerPlay&&showClosedShopNotice\(k\)/);
 assert.match(notice,/guideWalkingDestination\(fresh\.name,fresh\.x,fresh\.y\)/);
 assert.doesNotMatch(notice,/\b(fetch|compete|purchase|pay)\s*\(/);
});
