import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {busFinderIdentity,searchDestinations} from '../site/city2d-destination-search.js';

test('Finder marks exact remote bus stops distinctly without changing a local route label',()=>{
 const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const start=source.indexOf(' const locallyListed=silverService.services();');
 const end=source.indexOf(' return rows\n}\nlet refreshFinderBusLookup',start);
 assert.ok(start>=0&&end>start,'uses the actual render catalogue rows');
 const pair=(from,to,name,route)=>[{from,to,line:{name,route,mode:'公交'}},{from:to,to:from,line:{name,route,mode:'公交'}}];
 const local=pair('学林路站','市政厅东站','学林 3 路','xuelin');
 const remote=pair('鹿鸣湖畔','鹿鸣湖畔东站','鹿鸣湖畔 5 路','regional');
 const cities=['喜乐城','','松泽市'];
 const stops=new Map([[local[0].from,{city:0}], [local[0].to,{city:0}], [remote[0].from,{city:2}], [remote[0].to,{city:2}]]);
 const scenario=(localServices,remoteServices)=>vm.runInNewContext(source.slice(start,end)+'\n;rows',{
  world:{},rows:[],cityNames:cities,transportStops:stops,busFinderIdentity,
  silverService:{services:()=>localServices},regionalBus:{finderServices:()=>remoteServices},
  transitPlatformPoint:()=>({x:1,y:2}),
 });
 const entries=scenario(local,remote);
 const remoteEntries=searchDestinations(entries,'松泽市 鹿鸣湖畔5路',[1,2]);
 assert.equal(remoteEntries.length,2);
 assert.ok(remoteEntries.every(r=>r.detail==='松泽市 · 鹿鸣湖畔 5 路 · 运营中 · 可查站，不代表可跨城乘坐'));
 const localEntries=searchDestinations(entries,'喜乐城 学林3路',[1,2]);
 assert.equal(localEntries.length,2);
 assert.ok(localEntries.every(r=>r.detail==='喜乐城 · 学林 3 路 · 运营中'));
 const nowLocal=searchDestinations(scenario(remote,remote),'松泽市 鹿鸣湖畔5路',[1,2]);
 assert.equal(nowLocal.length,2);
 assert.ok(nowLocal.every(r=>!r.detail.includes('不代表')));
});
