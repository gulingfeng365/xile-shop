import test from 'node:test';
import assert from 'node:assert/strict';
import {destinationAccess,destinationSurveyCells,civicDestination,searchDestinations,nearbyDestinations,usableDestination,unboardedTripCaption,unreachableDestinationCaption,resolveSafeDestination,partialTripCaption} from '../site/city2d-destination-search.js';
import {blocker,southFronts,streetStops} from '../site/city2d-geometry.js';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {capitals} from '../site/city2d-cities.js';
import {stops, lines} from '../site/city2d-transit.js';
import {silverBusStops,walkingConnectionDistance} from '../site/city2d-traffic-clock.js';

test('search ranks official names and aliases, dedups stable doors and cannot invent mall or station names',()=>{
 const bank=southFronts.find(q=>q.plotId==='bank'),near=streetStops.bank;
 const records=[{key:'door:bank',name:bank.name,near,aliases:['银行']},
  {key:'door:central-bank',name:'中央银行',near:[near[0]+200,near[1]]},
  {key:'door:bank',name:bank.name,near},
  ...Array.from({length:40},(_,i)=>({key:'city:'+i,name:'测试市'+i}))];
 assert.deepEqual(searchDestinations(records,'原 耽 银 行',near).map(p=>p.key),['door:bank']);
 assert.deepEqual(searchDestinations(records,'银行',near).map(p=>p.key),['door:bank','door:central-bank']);
 assert.deepEqual(searchDestinations(records,'原耽商场',near),[]);
 assert.equal(stops.has('原耽商场'),false);
 assert.equal(lines.some(l=>l.path.includes('原耽商场')),false);
 assert.equal(searchDestinations(records,'测试市',near).length,12);
});

test('bank search resolves the original physical doorway; nearby live stops have actual measured walking distances',{skip:process.env.CITY_NATIONAL!=='1'},()=>{
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
 const open=(x,y)=>!blocker('street',x,y,w,true),bank=usableDestination(streetStops.bank,open);
 assert.deepEqual(bank,[7843720,8347480]);assert.notEqual(bank,streetStops.bank);
 assert.equal(usableDestination(streetStops.bank[4],open),null);
 const egress=silverBusStops.map(name=>{
  const q=stops.get(name),t=w.at(q.i*width,originY(q.j)),[x,y]=t.stops[t.key?'stop'+t.key:'bus'];
  return [name,walkingConnectionDistance({x,y},{x:bank[0],y:bank[1]},{width:w.w,walkable:open})];
 });
 // Current surveyed University Road access includes a ten-unit turn.
 assert.deepEqual(egress,[['银杏路',700],['大学路',821]]);
});

test('civic shortcuts keep the exact physical door, never generic station aliases',()=>{
 const tile={key:17,lots:[{plotId:'district-2-0',name:'本市市政厅',use:'civic'}],
  stops:{stop17:[14,2],'district-2-0':[10,20],'school-7':[25,25]}};
 const opts={lookup:(i,j)=>i===3&&j===5?tile:null,walkable:(x,y)=>x>0&&y>0};
 const target={name:'本市中心',kind:'city-center',city:2,i:3,j:5};
 assert.deepEqual(civicDestination(target,opts),{id:'district-2-0',name:'本市中心',city:2,point:[10,20]});
 assert.deepEqual(civicDestination({...target,name:'学校',id:'school-7'},opts).point,[25,25]);
 assert.equal(civicDestination({...target,id:'missing-vacant'},opts),null);
 assert.equal(civicDestination({...target,j:4},opts),null);
 assert.equal(civicDestination(target,{...opts,walkable:(x)=>x!==10}),null);
 assert.deepEqual(civicDestination({...target,kind:'ward'},opts).point,[14,2]);
});
test('capital city life and recruitment select the mapped city hall rather than a generic bus stop',async()=>{
 process.env.CITY_NATIONAL='1';
 const [{simulate,region},{expand},{capitals},{address},{streetTop},{blocker}]=await Promise.all([
  import('../site/city2d-region.js'),import('../site/city2d-roam.js'),import('../site/city2d-cities.js'),
  import('../site/city2d-jobs.js'),import('../site/city2d-grid.js'),import('../site/city2d-geometry.js')]);
 const world=expand(region(simulate(12)),12,()=>{});
 const context={lookup:(i,j)=>world.at(i*840,streetTop(j)),walkable:(x,y)=>!blocker('street',x,y,world,true)};
 const city=capitals[0],recruit=address(0,0);
 assert.equal(city.name,'喜乐市政厅');
 const civic=civicDestination({...city,kind:'city-center',landmark:city.name},context);
 assert.equal(civic?.id,recruit.id);
 assert.deepEqual(civic.point,civicDestination(recruit,context).point);
 assert.notDeepEqual(civic.point,context.lookup(city.i,city.j).stops['stop'+context.lookup(city.i,city.j).key].slice(0,2));
 const out=capitals.map(c=>civicDestination({...c,kind:'city-center',landmark:c.name},context));
 assert.equal(out.length,63);
 assert.ok(out.filter(Boolean).length>=61,'city centers should resolve real destinations');
 assert.equal(new Set(out.filter(Boolean).map(r=>r.point.join(','))).size,out.filter(Boolean).length);
});

test('map picks may approach within eighteen metres, but missing anchors never create new locations',()=>{
 assert.deepEqual(destinationAccess([10,20],()=>true,{approximate:true}),{point:[10,20],approximate:false});
 const admissible=(x,y)=>x===106&&y===20;
 assert.equal(destinationAccess([10,20],admissible),null);
 assert.equal(destinationAccess([10,20],admissible,{approximate:true,maxRadius:48}),null);
 assert.deepEqual(destinationAccess([10,20],admissible,{approximate:true}),{point:[106,20],approximate:true});
 assert.equal(destinationAccess(null,()=>true,{approximate:true}),null);
 assert.equal(destinationAccess([10,20],()=>false,{approximate:true}),null);
 const betweenRays=(x,y)=>x===34&&y===44;
 assert.equal(destinationAccess([10,20],betweenRays,{approximate:true,maxRadius:24}),null);
 assert.deepEqual(destinationAccess([10,20],betweenRays,{approximate:true}),{point:[34,44],approximate:true});
 assert.equal(resolveSafeDestination('空白',null,()=>true),null);
 assert.match(unreachableDestinationCaption('湖心','blank'),/不会生成新地点/);
 assert.match(partialTripCaption('总统府',{to:'大学路',remaining:49632,walkable:false}),/最后一站是 大学路/);
});
test('local name search gives matched district priority but bounds generated geometry visits',()=>{
 const known=[{i:563,j:920},{i:563,j:920},{i:564,j:920},{i:1200,j:4400}];
 const local={i:8,j:2};
 const cells=[...destinationSurveyCells(local,known,30)];
 assert.deepEqual(cells[0],[563,920]);
 assert.equal(cells.length,30);
 assert.ok(cells.some(([i,j])=>i===local.i&&j===local.j));
 assert.equal(new Set(cells.map(s=>s.join(','))).size,cells.length);
 assert.ok(cells.every(([i,j])=>i<1000&&j<1000));
});


test('walking copy does not report a public transit outage when the bus mode is unchecked',()=>{
 assert.match(unboardedTripCaption('总统府','walk',false),/未选择公交，按已核验的步行路线/);
 assert.match(unboardedTripCaption('总统府','unavailable',false),/未选择公交，也暂未核验/);
 assert.match(unboardedTripCaption('总统府','unavailable',true),/没找到能接到「总统府」的公交路线/);
 assert.doesNotMatch(unboardedTripCaption('总统府','walk',false),/没有.*公交|公共交通路线/);
});


test('empty Finder in real second city shows current area entrances, while explicit capital search still works',{skip:process.env.CITY_NATIONAL!=='1'},()=>{
 const map=region(simulate(0));map.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(map,0,()=>{});
 const {i,j}=capitals[1],here=map.at(i*width,originY(j));
 const from=[here.x+420,here.y+360];
 const open=(x,y)=>!blocker('street',x,y,map,true),check=q=>usableDestination(q.point(),open);
 const survey=Array.from(destinationSurveyCells({i,j},[],25)).flatMap(([u,v])=>{
  const tile=map.at(u*width,originY(v));
  return tile.lots.filter(l=>!l.site&&tile.stops[l.plotId]).map(l=>({
   key:'door:'+l.plotId,name:l.name,near:tile.stops[l.plotId],point:()=>tile.stops[l.plotId]
  }));
 });
 const capital=['home','school','shop','bus','bank'].map(id=>({key:id,name:id==='bank'?'原耽银行':streetStops[id][2],near:streetStops[id],point:()=>streetStops[id]}));
 const choices=nearbyDestinations([...capital,...survey],from,{resolve:check});
 assert.ok(choices.length>=6&&choices.length<=12);
 assert.ok(choices.every(({entry,point,distance})=>!capital.includes(entry)&&open(...point)&&distance<=2880));
 assert.equal(searchDestinations([...capital,...survey],'原耽银行',from)[0].key,'bank');
 assert.ok(Math.hypot(streetStops.home[0]-from[0],streetStops.home[1]-from[1])>960000);
});
test('nearby requires live door, caps actual distance, deduplicates and ranks independently of saved entries',()=>{
 const item=(key,near,point=near)=>({key,name:key,near,point:()=>point});
 const rows=[item('far saved',[999999,0]),item('wrong anchor',[30,0],[3000,0]),item('unusable',[70,0],null),
  item('Shop',[22,3]),item('Same door',[22,3]),item('Clinic',[130,0])];
 assert.deepEqual(nearbyDestinations(rows,[0,0],{resolve:q=>q.point()}).map(q=>q.entry.key),['Shop','Clinic']);
});
