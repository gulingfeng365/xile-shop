import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {create,view} from '../../society/model.mjs';
import {newBlankPlayer} from '../../society/player-shape.mjs';
import {address} from '../../../site/city2d-jobs.js';
import {national} from '../../../site/city2d-grid.js';
import {region,simulate,width,originY} from '../../../site/city2d-region.js';
import {expand} from '../../../site/city2d-roam.js';
const source=readFileSync(new URL('../../../site/city2d.js',import.meta.url),'utf8');
const a="  if(world63OwnerPlay&&floor===1&&lot.plotId==='district-0-11'",b="  if(room.produce0)";
assert.equal(source.split(a).length,2);
assert.match(source,/else if\(k==='service'\)desk\(\);/);
const read=new Function('ctx','with(ctx){'+source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)))+'}');
(national?test:test.skip)('the original public press service desk reuses local published notices without any contribution or purchase',()=>{
 const map=expand(region(simulate(0)),0,()=>{},true),place=address(0,11),id=place.id;
 const tile=map.at(place.i*width,originY(place.j)),lot=map.venues.get(id);
 assert.equal(id,'district-0-11');assert.equal(tile.stops[id][2],'喜乐城报社');
 assert.equal(lot.sector,11);
 const now=21600000,s=create(now),actor='isolated-ordinary-reader';
 s.people[actor]=newBlankPlayer();
 s.communityBulletins={
  0:[{project:7,name:'周末街市',success:true,publishedAt:now-1000,summary:'原登记活动已完成。'}],
  1:[{project:8,name:'其他城市',success:false,publishedAt:now-1000,summary:'不得展示。'}]
 };
 const actual=view(s,actor,[0,1]);
 const els={title:{},body:{},visit:{},rides:{children:[],replaceChildren(...v){this.children=v}}};
 const choices=[],button=(text,click)=>({text,click});
 let back=0,scope='isolated-press',spot='service',data=actual;
 const ctx={lot,floor:1,world63OwnerPlay:true,near:()=>spot,document:{hidden:false},modal:{open:true},
  here:()=>id,desk:()=>back++,$:key=>els[key],button,add:(...args)=>choices.push(button(...args)),
  society:{live:()=>true,sessionRejected:()=>false,visualReturnScope:()=>scope,tradeSnapshot:()=>data,
   compete:()=>assert.fail('read-only; no ordering or volunteering') }};
 read(ctx);assert.deepEqual(choices.map(x=>x.text),['阅览本市社区公告']);
 const notice=choices[0];notice.click();
 assert.match(els.title.textContent,/喜乐城报社 · 社区公告/);
 assert.match(els.body.textContent,/周末街市 · 已完成：原登记活动已完成/);
 assert.doesNotMatch(els.body.textContent,/其他城市|不得展示/);
 assert.deepEqual(els.rides.children.map(x=>x.text),['返回服务台']);
 els.rides.children[0].click();assert.equal(back,1);
 data={...actual,communityBulletins:{0:[{...s.communityBulletins[0][0],publishedAt:now+1}]}};
 notice.click();assert.match(els.body.textContent,/目前没有可展示/);
 data={...actual,communityBulletins:undefined};notice.click();assert.match(els.body.textContent,/目前没有可展示/);
 data=actual;scope='changed';notice.click();assert.deepEqual(els.rides.children,[]);
 ctx.lot={...lot,plotId:'same-named-unregistered-venue'};choices.length=0;read(ctx);assert.equal(choices.length,0);
 assert.equal(s.communityBulletins[0].length,1);
});
