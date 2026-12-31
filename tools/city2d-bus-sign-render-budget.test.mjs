import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {streetTop,streetInset} from '../site/city2d-grid.js';
// Test the actual host source and old exact R838 source block, not a duplicate
// production implementation. The fixture does not load or alter map tiles.
const city=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const start=city.indexOf('let signCache=null;\nfunction drawBusSigns(');
assert(start>=0);
const h=city.indexOf(' const now=performance.now(),revision=world.busGroundRevision?.();',start),e=city.indexOf(' const {stops,lines}=signCache;',h);
assert(h>start&&e>h);
const next=city.slice(h,e);
const old=" const now=performance.now(),revision=world.busGroundRevision?.();\n if(!signCache||signCache.world!==world||signCache.rev!==revision||now>=signCache.until||\n    Math.hypot(x-signCache.x,y-signCache.y)>400){\n  const stops=new Map(),lines=new Map();\n  for(const {from,line} of silverService.services()){\n   lines.set(line.route,busNumber(line));\n   if(stops.has(from))continue;\n   const station=routeStop(from);\n   if(station&&(Math.abs(station.i-column(x))>12||Math.abs(station.j-row(y))>12))continue;\n   const p=transitPlatformPoint(station,'公交');\n   if(p)stops.set(from,{x:p.x,y:p.y});\n  }\n  signCache={world,rev:revision,x,y,until:now+500,stops,lines};\n }\n";
const crossSrc=readFileSync(new URL('../site/city2d-crosstown.js',import.meta.url),'utf8');
const point=runInNewContext(crossSrc.split('\n').filter(l=>l.startsWith('const localY=')||l.startsWith('function point(')).join('\n')+'\npoint',{streetTop,streetInset});
const factory=src=>runInNewContext('env=>{let signCache=null;return view=>{const {world,x,y,now:clock,routeStop,transitPlatformPoint,cross,silverService,busNumber,column,row}=env;const performance={now:()=>clock()};'+src+'return signCache}}');
test('500ms sign cache: exact visible markers and route names, far crosstown ground probes avoidable',()=>{
 const stations=new Map(),services=[];
 for(let j=97;j<=103;j++)for(let i=97;i<=103;i++)for(const d of [-1,1]){
  const name=i+':'+j+':'+d;stations.set(name,{name,i,j,d,crosstown:true});
  for(let n=0;n<3;n++)services.push({from:name,line:{route:'r'+n+'-'+j,name:'line'+n}});
 }
 const special={name:'existing-other',i:100,j:100,d:1,crosstown:false};stations.set(special.name,special);
 services.push({from:special.name,line:{route:'special',name:'special'}});
 for(let n=0;n<6;n++)services.push({from:'missing',line:{route:'m'+n,name:'missing'}});
 let now=0,rev=1,x=84000+420,y=72000+280,blocked=false;
 function env(){
  const cnt={ground:0,stop:0,services:0};
  return {cnt,world:{busGroundRevision:()=>rev},x,y,now:()=>now,routeStop:n=>{cnt.stop++;return stations.get(n)},
   transitPlatformPoint:s=>{cnt.ground++;return !s||blocked&&s.name==='100:100:1'?null:point(s)},
   cross:{point},silverService:{services(){cnt.services++;return services}},busNumber:l=>l.name,column:x=>Math.floor(x/840),row:y=>Math.floor(y/720)};
 }
 const a=env(),b=env(),f=factory(old)(a),g=factory(next)(b);
 const view=(cx=x,cy=y,r=450)=>({left:cx-r,right:cx+r,top:cy-r,bottom:cy+r});
 const visible=(c,v)=>Array.from(c.stops).filter(([n,p])=>p.x>=v.left-100&&p.x<=v.right+100&&p.y>=v.top-100&&p.y<=v.bottom+220).map(([n,p])=>n+':'+p.x+':'+p.y).sort();
 const result=[];
 for(const [label,t,v,newRev] of [['initial',0,view(),1],['stable',499,view(),1],['500ms',500,view(),1],['zoom',550,view(x,y,1000),1],['pan',570,view(x+1800,y),1],['return',580,view(),1],['changed world',600,view(),2],['dynamic close',1100,view(),2]]){
  now=t;rev=newRev;if(label==='dynamic close')blocked=true;
  const oldCount=a.cnt.ground,newCount=b.cnt.ground,o=f(v),n=g(v);
  assert.deepEqual(visible(o,v),visible(n,v),label);
  assert.equal(JSON.stringify([...o.lines]),JSON.stringify([...n.lines]),label);
  result.push({label,oldGround:a.cnt.ground-oldCount,newGround:b.cnt.ground-newCount,visible:visible(n,v).length});
 }
 assert.equal(result[0].oldGround,105);assert.equal(result[0].newGround,14);
 assert.equal(result[1].oldGround,0);assert.equal(result[1].newGround,0);
 assert.equal(result[2].oldGround,105);assert.equal(result[2].newGround,14);
 assert(result[3].newGround>0&&result[3].visible>result[2].visible);
 assert(result[4].newGround>0&&result[4].visible>0);
 assert.equal(result[5].visible,result[2].visible);
 assert.equal(result[6].oldGround,105);assert.equal(result[6].newGround,14);
 assert.equal(result[7].visible,result[6].visible-1);
 console.log(JSON.stringify(result));
});
