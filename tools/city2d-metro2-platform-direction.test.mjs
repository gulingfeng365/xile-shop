import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import test from 'node:test';

const source=process.env.XILE_TEST_REF?execFileSync('git',['show',process.env.XILE_TEST_REF+':site/city2d.js'],{encoding:'utf8'}):readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const main=source.slice(source.indexOf('function updateMetro2(){'),source.indexOf('function openTransportDesk(){'));
const metro2Name='喜乐 2 号线',metro2Stops=['银杏路','喜乐市政厅'];
function view(station,service,{live=true,issue='',near='service'}={}){
 const metro2Board={};
 runInNewContext(main+';updateMetro2()',{
  society:{live:()=>live,boardingIssue:()=>issue,trafficTime:()=>0,tradeSnapshot:()=>null},
  world63OwnerPlay:true,openTransit:{legacyRailChoice:()=>null},legacyRailClose:{},
  passage:false,coastRide:false,cab:false,car:false,cycleRide:false,silverRide:false,inDetention:()=>false,
  document:{hidden:false},metro2Busy:false,inMetro:()=>true,near:()=>near,metro:{name:station},
  metro2SampleAtMotion:()=>service,metro2Board,metro2Name,metro2Stops
 });
 return metro2Board
}
test('both confirmed platforms list their own next direction before doors open',()=>{
 for(const [from,to] of [metro2Stops,[...metro2Stops].reverse()]){
  for(const service of [null,{from,to,doors:.3},{from:to,to:from,doors:1}]){
   const b=view(from,service);
   assert.equal(b.textContent,metro2Name+' · 开往 '+to+' · 候车');
   assert.equal(b.disabled,true);
  }
 }
});
test('station direction hint changes neither boarding conditions nor non-platform controls',()=>{
 const [from,to]=metro2Stops,service={from,to,doors:1};
 assert.deepEqual(view(from,service),{hidden:false,disabled:false,textContent:'乘上此班地铁 → '+to});
 assert.equal(view(from,service,{issue:'世界时钟异常'}).disabled,true);
 assert.equal(view(from,service,{live:false}).disabled,true);
 assert.deepEqual(view(from,service,{near:'exit'}),{hidden:true});
});
