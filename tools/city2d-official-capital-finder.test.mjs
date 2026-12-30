import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {openMapSnapshot} from '../site/city2d-map-reader.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {combineRebuildDistricts,measuredTile} from '../site/city2d-rebuild-world.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetTop,streetRow,blockKey} from '../site/city2d-grid.js';
import {capitals,cityNames} from '../site/city2d-cities.js';
import {schools} from '../site/city2d-schools.js';
import {towns,industries,address} from '../site/city2d-jobs.js';
import {blocker} from '../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {civicDestination} from '../site/city2d-destination-search.js';
import {serverDoorSearch} from '../development/map-versioning/rebuild/official/search.mjs';
import {finderDoor} from '../site/city2d-rebuild-guide.js';

const root=process.env.XILE_ACTUAL_CIVIC_MAP,fixture=JSON.parse(readFileSync(new URL('./fixtures/YD-XL-XLC-YX-civic-door-moved.json',import.meta.url)));
const pin=fixture.pin,native=expand(region(simulate(0)),0,()=>{});
const view=root?await openMapSnapshot({pin,read:p=>readFileSync(join(root,p)),acceptCandidate:true}):null;
const retained=view?nativeProjection(view).streets(native):null;
const center=q=>({...q,landmark:q.name,name:cityNames[q.city]+'市中心',kind:'city-center'});
const door=q=>q.city===0?'district-0-0':'road-'+blockKey(q.i,q.j)*4;
const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const old=process.env.XILE_CAPITAL_CITY_OLD_UI?readFileSync(process.env.XILE_CAPITAL_CITY_OLD_UI,'utf8'):null;
const soc=readFileSync(new URL('../site/city2d-society.js',import.meta.url),'utf8');
const oldSoc=process.env.XILE_CAPITAL_SOCIETY_OLD_UI?readFileSync(process.env.XILE_CAPITAL_SOCIETY_OLD_UI,'utf8'):null;
async function mapFor(q,id=null){
 const ids=new Set([view.districtAt(q.i*840+420,streetTop(q.j)+280),id&&view.districtFor(id)].filter(Boolean));
 const area=combineRebuildDistricts(await Promise.all([...ids].map(d=>view.district(d)))),g=streetGround(area,retained);
 return Object.assign(Object.create(retained),{at(u,v){const i=Math.floor(u/840),j=streetRow(v),x=g.lookup(i,j);return x.changed?measuredTile(g,area,i,j):x.tile}})
}
function route(source=src,{measured=true,map=native,missing=false}={}){
 const a=source.indexOf('function openCivicRoute(target,driving=false){'),b=source.indexOf('// Only Finder display/search',a);assert.ok(a>0&&b>a);
 const calls=[],lookup=[];
 const run=Function('env',`
 const {world,rebuilt,schools,capitals,cityNames,originalCapitalBlockKey,blocker,pedestrianRoadPlace,civicDestination,streetTop,calls}=env;
 const width=840,originY=streetTop,walkable=(u,v)=>!blocker('street',u,v,world,true),publicAreaGround=()=>true;
 const tell=text=>calls.push({tell:text}),openDestinationFinder=(shortcut,term='',driving=false)=>calls.push({shortcut,term,driving});
 ${source.slice(a,b)}
 return openCivicRoute
 `)({world:Object.assign(Object.create(map),{at:(x,y)=>{lookup.push([x,y]);return map.at(x,y)}}),rebuilt:measured?{measuredKey:key=>!missing&&!!view.districtFor(key.slice(5))}:null,
 schools,capitals,cityNames,originalCapitalBlockKey:blockKey,blocker,pedestrianRoadPlace,civicDestination,streetTop,calls});
 return {run,calls,lookup}
}
test('national original 61 capital civic doors exactly match old native centers and current full signed directory; obsolete current center lookup is never treated as the moved original hall',{skip:!root||!old,timeout:120000},async()=>{
 assert.equal(capitals.length,63);let count=0,oldWrong=0;
 for(const q of capitals){
  if(q.city===1||q.city===2)continue;
  const id=door(q),t=center(q),actual=await view.locate(id,pin);
  assert.ok(actual);assert.equal(actual.spec.use,'civic');
  assert.notEqual(Math.floor(actual.point[0]/840)+','+streetRow(actual.point[1]),q.i+','+q.j);
  const legacy=route(src,{measured:false});assert.equal(legacy.run(t,true),true);assert.equal(legacy.calls[0].shortcut.selected.id,id,q.name);
  const map=await mapFor(q,id);const oldNow=route(old,{map});oldNow.run(t,false);
  assert.notEqual(oldNow.calls[0]?.shortcut?.selected?.id,id,'old lookup must not be mistaken for intended hall');
  if(oldNow.calls[0]?.shortcut)oldWrong++;
  const newNow=route(src,{map});assert.equal(newNow.run(t,true),true);assert.deepEqual(newNow.calls,[{shortcut:null,term:id,driving:true}]);assert.equal(newNow.lookup.length,0);
  const current=map.at(...actual.point);assert.deepEqual(current.stops[id].slice(0,2),actual.point);
  const search=serverDoorSearch({view,rows:new Map(),readDistrict:async d=>JSON.parse(readFileSync(join(root,'districts',d+'.json')))});
  const rows=await search.search(id,{point:actual.point,limit:12});assert.equal(rows.length,1);assert.equal(rows[0].id,id);assert.deepEqual(rows[0].point,actual.point);assert.equal(finderDoor(rows[0]).measured,id);
  count++;
 }
 assert.equal(count,61);assert.ok(oldWrong>0);
});
test('original two station centers keep their previous exact public navigation; missing signed hall never falls back to an unrelated old stop',{skip:!root||!old},async()=>{
 for(const i of [1,2]){
  const q=capitals[i],t=center(q),a=route(old,{measured:false}),b=route(src,{measured:false});
  assert.equal(a.run(t,false),true);assert.equal(b.run(t,false),true);assert.equal(a.calls[0].shortcut.selected.id,b.calls[0].shortcut.selected.id);
  assert.match(b.calls[0].shortcut.selected.id,/^stop/);
  const w=await mapFor(q),x=route(old,{map:w}),y=route(src,{map:w});
  assert.equal(x.run(t,false),y.run(t,false));assert.deepEqual(x.calls.map(v=>v.shortcut?.selected??v.tell),y.calls.map(v=>v.shortcut?.selected??v.tell))
 }
 const q=capitals[0],t=center(q),map=await mapFor(q,door(q)),missing=route(src,{map,missing:true});
 assert.equal(missing.run(t,false),false);assert.match(missing.calls[0].tell,/未核对到/);
 for(const bad of [{...t,city:3},{...t,landmark:'无关地址'},{...t,i:t.i+1},{...t,id:'road-1'}]){
  const h=route(src,{map});assert.equal(h.run(bad,false),false);assert.match(h.calls[0].tell,/原市中心选择已变化/)
 }
});
function overview(source= soc){
 const body={children:[],contains:n=>body.children.some(x=>x===n||x.children?.includes(n))};
 const notice={},routes=[],buttons=[];let select;
 const el=(host,tag,text='')=>{const node={tag,text,children:[],isConnected:true,setAttribute(){}};host.children.push(node);if(tag==='select')select=node;return node};
 const card=(title,text)=>{const n=el(body,'article',title);el(n,'p',text);return n};
 const button=(host,label,click)=>{const q=el(host,'button',label);q.click=click;buttons.push(q);return q};
 const a=source.indexOf('   const center=q=>'),b=source.indexOf('   const guide=card(',a);assert.ok(a>0&&b>a);
 const result=Function('env',`
 const {capitals,cityNames,towns,industries,address,body,notice,routes,el,button,card}=env;
 let city=0,tab=0,data={preview:false,visualReturnScope:'a'.repeat(64),me:{cid:'initial',generation:1}},confirmed=true;
 const world63OwnerPlay=true,visualReturnPending=false,sceneWakePending=false,sceneAsleep=false,dialog={open:true,close(){this.open=false}};
 const volunteerScope=()=>({scope:data.visualReturnScope,cid:data.me.cid,generation:data.me.generation});
 const cityShopRoleCurrent=t=>dialog.open&&confirmed&&t.scope===data.visualReturnScope&&t.cid===data.me.cid&&t.generation===data.me.generation;
 const travel=(...q)=>routes.push(q),visit=()=>{};
 const r=card('原市中心','');
 ${source.slice(a,b)}
 return {dialog,city:q=>city=q,changeRole:()=>data={...data,visualReturnScope:'b'.repeat(64),me:{cid:'new',generation:2}},unavailable:()=>confirmed=false};
 `)({capitals,cityNames,towns,industries,address,body,notice,routes,el,button,card});
 return {...result,body,notice,routes,buttons,choose:s=>{const b=buttons.find(q=>q.text===s);assert.ok(b);b.click()},select:q=>select.value=String(q)};
}
test('actual old connected overview button reads a different subsequently selected city; current captures original view and role and preserves explicit nationwide city and driving choice',{skip:!oldSoc},()=>{
 const old=overview(oldSoc);old.city(3);old.choose('规划到市中心');assert.equal(old.routes[0][0].city,3);
 for(const change of [p=>p.city(3),p=>p.changeRole(),p=>p.unavailable()]){
  const p=overview();change(p);p.choose('规划到市中心');assert.deepEqual(p.routes,[]);assert.match(p.notice.textContent,/已变化/);assert.equal(p.dialog.open,true)
 }
 const p=overview();p.choose('自驾导航');assert.deepEqual(p.routes,[[center(capitals[0]),true]]);
 const remote=overview();remote.select(12);remote.choose('到所选城市');assert.deepEqual(remote.routes,[[center(capitals[12]),false]]);
});
