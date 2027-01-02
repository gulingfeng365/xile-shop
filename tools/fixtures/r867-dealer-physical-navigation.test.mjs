import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {dealershipSite,dealershipSiteForDoor} from '../../site/city2d-dealership-sites.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {civicDestination} from '../../site/city2d-destination-search.js';
import {address} from '../../site/city2d-jobs.js';
const f=JSON.parse(readFileSync(new URL('./r867-dealer-physical-navigation-release.json',import.meta.url),'utf8'));
const src=Object.fromEntries(Object.entries(f.assets).map(([k,v])=>{const s=gunzipSync(Buffer.from(v.gzip,'base64')).toString();assert.equal(createHash('sha256').update(s).digest('hex'),v.sha);return [k,s]}));
const mainFunction=src.main.slice(src.main.indexOf('function openCivicRoute('),src.main.indexOf('// Only Finder display/search'));
const visitFunctions=src.society.slice(src.society.indexOf('function visit(c,k){'),src.society.indexOf(' // The action guard'));
const interaction=src.main.slice(src.main.indexOf("  if(!indoor()&&world63OwnerPlay){\n   const dealer=dealershipSiteForDoor"),src.main.indexOf("  if(inDetention()){",src.main.indexOf("  if(!indoor()&&world63OwnerPlay){\n   const dealer=dealershipSiteForDoor")));
const map=expand(region(simulate(0)),0,()=>{});
test('actual mapped independent dealer site original visit and Finder preserve actual delivery separately',()=>{
 const opened=[],travels=[],notes=[];
 const open=new Function('world','dealershipSite','civicDestination','width','originY','walkable','pedestrianRoadPlace','publicAreaGround','tell','openDestinationFinder',mainFunction+'\nreturn openCivicRoute')(
  map,dealershipSite,civicDestination,width,originY,(u,v)=>!blocker('street',u,v,map,true),pedestrianRoadPlace,()=>true,m=>notes.push(m),p=>opened.push(p));
 for(let city=0;city<63;city++){
  const site=dealershipSite(map,city);assert.ok(site,'mapped dealer '+city);const dialog={open:true,close(){this.open=false}};
  const v=new Function('dialog','travel','address','resolvePhysicalDealer',visitFunctions+'\nreturn {visit,visitPhysicalDealer}')(
   dialog,p=>{travels.push(p);open(p)},address,c=>dealershipSite(map,c));
  assert.equal(v.visitPhysicalDealer(city),true);assert.equal(dialog.open,false);assert.equal(travels.at(-1).id,site.id);assert.notEqual(travels.at(-1).id,address(city,8).id);
  const route=opened.at(-1);assert.equal(route.selected.id,site.id);assert.equal(route.selected.name,site.name);assert.deepEqual(route.selected.point,site.approach);assert.equal(route.selected.approximate,false);
  assert.deepEqual(route.resolve().point,site.approach);
 }
 const s=dealershipSite(map,0),tile=map.at(s.x,s.y),lot=tile.lots[s.slot],prior=lot.name;
 const before=opened.length;lot.name='occupied different business';
 open({...s,kind:'verified-dealership'});assert.equal(opened.length,before);assert.match(notes.at(-1),/未核对/);lot.name=prior;
 const dialog={open:true,close(){this.open=false}},blocked=new Function('dialog','travel','address','resolvePhysicalDealer',visitFunctions+'\nreturn {visit,visitPhysicalDealer}')(
 dialog,p=>travels.push(p),address,c=>null);
 assert.equal(blocked.visitPhysicalDealer(0),false);assert.equal(dialog.open,true);
 blocked.visit(0,8);assert.equal(travels.at(-1).id,address(0,8).id);assert.equal(travels.at(-1).name,'喜乐城货运站');
});
test('original actual near-door interaction opens existing dealer tab only for independently verified showroom',()=>{
 const s=dealershipSite(map,0),calls=[],society={live:()=>true,sessionRejected:()=>false,open:(...a)=>calls.push(a)};
 const exec=new Function('world','world63OwnerPlay','dealershipSiteForDoor','indoor','society','clearInput','showFreightPickupCounter','tell','k',interaction);
 exec(map,true,dealershipSiteForDoor,()=>false,society,()=>{},id=>{calls.push(['freight',id]);return id===address(0,8).id},()=>{},s.id);
 assert.deepEqual(calls,[[0,8,undefined,9]]);
 exec(map,true,dealershipSiteForDoor,()=>false,society,()=>{},id=>{calls.push(['freight',id]);return id===address(0,8).id},()=>{},address(0,8).id);
 assert.deepEqual(calls.at(-1),['freight',address(0,8).id]);
});
