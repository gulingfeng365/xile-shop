import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {busFinderIdentity} from '../site/city2d-destination-search.js';

const app=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const begin=app.indexOf(' const operating=[...silverService.services(),...regionalBus.finderServices(world)];');
const end=app.indexOf(' return rows',begin);
assert.ok(begin>=0&&end>begin);
const entries=new Function('busFinderIdentity','live',`
 const world={},rows=[],one='学林路站',other='市政厅东站';
 const line={name:'学林 3 路',mode:'公交',route:'xuelin-civic:03'};
 const verified=[{from:one,to:other,line},{from:other,to:one,line}];
 const silverService={services:()=>verified},regionalBus={finderServices:()=>[]};
 const points=[[7900000,8350000],[7899900,8349000]];
 const transportStops=new Map([[one,{city:0,point:points[0]}],[other,{city:0,point:points[1]}]]);
 const cityNames=['喜乐城'],transitPlatformPoint=q=>q?{x:q.point[0],y:q.point[1]}:null;
 const society={live:()=>live,trafficTime:()=>live?1000:null,boardingIssue:()=>live?'':'正式时钟不可用'};
 ${app.slice(begin,end)}
 return {rows,points,issue:society.boardingIssue()};
 `);
test('certified Xuelin stop entries do not claim ongoing running without a live clock',()=>{
 const {rows,points,issue}=entries(busFinderIdentity,false);
 assert.equal(issue,'正式时钟不可用');
 assert.deepEqual(rows.map(row=>row.name),['学林路站牌','市政厅东站牌']);
 assert.ok(rows.every(row=>row.detail.includes('学林 3 路')));
 assert.ok(rows.every(row=>row.detail.includes('线路已核验')&&row.detail.includes('发车看现场')));
 assert.ok(rows.every(row=>!row.detail.includes('运营中')));
 assert.deepEqual(rows.map(row=>row.point()),points);
});
test('finder entry stays a factual directory even with a working clock; unknown lines stay unavailable',()=>{
 const running=entries(busFinderIdentity,true),paused=entries(busFinderIdentity,false);
 assert.deepEqual(running.rows.map(row=>row.detail),paused.rows.map(row=>row.detail));
 assert.equal(busFinderIdentity('学林路站','喜乐城',[]),null);
});
