import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {pedestrianVehicleBlocked} from '../site/city2d-traffic.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {national} from '../site/city2d-grid.js';
import {journeyGuide} from '../site/city2d-journey-guide.js';

test('personal walking stops at an actionable city hall gate without walking through a vehicle or boarding',{skip:!national},()=>{
 const world=expand(region(simulate(0)),0,()=>{});
 const x=7894120,y=8350068,local=()=>world.at(x,y).stops;
 const id=Object.keys(local()).find(k=>local()[k][0]===x&&local()[k][1]===y);
 assert.equal(local()[id][3],'进站乘地铁');
 const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const entry=source.slice(source.indexOf(' atPlatform:(station,mode)=>'),source.indexOf(' canWalk:()=>',source.indexOf(' atPlatform:(station,mode)=>')));
 const ctx={x:x+19,y,near:()=>id,local,path:[],indoor:()=>false,canPlanAtFeet:()=>true,
  $:()=>({disabled:false,dataset:{}}),roadBodies:[{kind:'car',x:x-53,y,c:1,s:0,halfLength:50,halfWidth:20}],
  pedestrianVehicleBlocked,arrivedAtTransitPlatform:()=>false};
 const {atPlatform}=runInNewContext('({'+entry+'})',ctx);
 const point={x,y,personalWalk:true},station={name:'喜乐市政厅',point};
 assert.ok(pedestrianVehicleBlocked(ctx.roadBodies,ctx.x,y,x,y));
 const states=[];
 const guide=journeyGuide({atPlatform,canWalk:()=>true,currentPosition:()=>[ctx.x,y],startWalk:()=>null,
  setMarker(){},clearMarker(){},stopWalk(){},publish:s=>states.push(s.state),blockedRetryDelay:6000});
 guide.start(station,'步行',point,{retryObstructions:true});
 assert.deepEqual(states,['arrived']);
 assert.equal(ctx.x,x+19);
 for(const overrides of [{personalWalk:false},{exactFootPoint:true},{exactBusPoint:true}])
  assert.equal(atPlatform({point:{...point,...overrides}},'步行'),false);
 assert.equal(atPlatform(station,'地铁'),false);
 for(const patch of [{path:[[x,y]]},{near:()=>'district-0-1'},{indoor:()=>true},{canPlanAtFeet:()=>false},
  {$:()=>({disabled:true})},{x:x+30}]){
  const probe=runInNewContext('({'+entry+'})',{...ctx,...patch});
  assert.equal(probe.atPlatform(station,'步行'),false);
 }
});

test('city hall gate and police station overlap selects the closest usable outdoor door',{skip:!national},()=>{
 const world=expand(region(simulate(0)),0,()=>{});
 const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const code=source.slice(source.indexOf('const near=()=>'),source.indexOf('function target(){'));
 const stops=world.at(7894120,8350068).stops;
 const where=(x,y,local=stops)=>runInNewContext(code+';near()',{
  x,y,officialHomeBuild:null,world63OwnerPlay:true,indoor:()=>false,local:()=>local,pois:()=>local
 });
 for(const entries of [stops,Object.fromEntries(Object.entries(stops).reverse())]){
  assert.equal(entries[where(7894120,8350054,entries)][3],'进站乘地铁');
  assert.equal(entries[where(7894110,8350042,entries)][3],'进入喜乐城警察局');
 }
 assert.equal(where(7894149,8350068),undefined);
 assert.equal(where(0,0,{first:[0,2],second:[2,0]}),'first');
});
