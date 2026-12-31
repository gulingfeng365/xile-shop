import {homeLeaseTiming} from '../site/city2d-world-calendar.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
process.env.CITY_NATIONAL='1';
const {apartment,wards}=await import('../site/city2d-atlas.js');
const {activeHousing:verifiedHousing,matchesHomeAddress,homeReturnFeet}=await import('../site/city2d-housing-return.js');
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const slice=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)+1));
const code=slice('function officialHomeBinding(){','function officialRentalExit(){')+
 slice('function sameOfficialHome(binding){','function clearOfficialHomeBuild(){')+
 slice('function applyOfficialHome(','function enterFloor(').replace(/\bimport\((['"][^'"]*city2d-home-interior\.js[^'"]*['"])\)/,'loadAsset($1)')+
 '\n({loadOfficialHomeBuild,resumeOfficialHomeRead,editOfficialHome});';
const wait=()=>new Promise(resolve=>setImmediate(resolve));
const {id,city}=apartment(0);
function scene(){
 let scope='a'.repeat(64),styleReady;
 const requests=[],opens=[],messages=[];
 const ordinary={exit:[420,490,'出口','回门口']},ordinaryArt={visual:'existing'};
 const adapter={
  fetchHomeInterior(binding){assert.equal(binding.unit,id+':1');return new Promise(resolve=>requests.push(resolve))},
  homeInterior(snapshot){return {snapshot,stops:{...ordinary,'home-build-edit':[470,490,'住宅装修','调整']},art:{visual:snapshot.revision},canWalk:()=>true}},
  prepareHomeEditorStyle:()=>new Promise(resolve=>{styleReady=resolve}),
  openHomeEditor(snapshot,binding,_ordinary,_title,active){assert.ok(active());opens.push([snapshot.revision,binding.unit])}
 };
 const ctx={x:420,y:490,room:ordinary,roomArt:ordinaryArt,lastPaint:'',officialHomeBuild:null,officialHomeRead:null,
  world63OwnerPlay:true,indoor:()=>true,floor:1,inStore:()=>false,inMetro:()=>false,inDetention:()=>false,
  society:{live:()=>true,sessionRejected:()=>false,tradeSnapshot:()=>({tick:19,paused:false,trafficClock:{worldMs:19*14400000,paused:false},me:{lease:{unit:0,city,until:300}}}),visualReturnScope:()=>scope},
  verifiedHousing,matchesHomeAddress,homeReturnFeet,stick:{},down:new Set(),streetMovementInput:()=>[0,0],
  apartment,wards,homeLeaseTiming,here:()=>id,roomKey:()=>id+':1',document:{hidden:false},path:[],nav:'',
  paused:()=>false,loadAsset:async()=>adapter,near:()=>'home-build-edit',clearInput(){},locNames:{},guideLines:{},
  destinations(){},refresh(){},tell:text=>messages.push(text)
 };
 const {loadOfficialHomeBuild,resumeOfficialHomeRead,editOfficialHome}=runInNewContext(code,ctx);
 return {ctx,opens,messages,requests,start:()=>loadOfficialHomeBuild({name:'杏花苑',use:'residential'},1,ordinary,ordinaryArt),
  retry:resumeOfficialHomeRead,edit:editOfficialHome,styles:()=>styleReady(true),switchCharacter:()=>{scope='b'.repeat(64)}}
}
test('R111 combined: interrupted unit0 read reloads newer room before cold editor opens; role change suppresses pending open',async()=>{
 for(const switchRole of [false,true]){
  const v=scene(),load=v.start();await wait();
  v.ctx.path.push([470,490]);v.requests[0]({revision:1});assert.equal(await load,false);
  assert.equal(v.ctx.roomArt.visual,'existing');assert.equal(v.ctx.officialHomeBuild,null);
  v.ctx.path.length=0;const retry=v.retry();await wait();
  v.requests[1]({revision:2});assert.equal(await retry,true);
  assert.equal(v.ctx.roomArt.visual,2);
  v.edit();assert.equal(v.opens.length,0);
  if(switchRole)v.switchCharacter();
  v.styles();await wait();
  assert.deepEqual(v.opens,switchRole?[]:[[2,id+':1']]);assert.equal(v.requests.length,2);
 }
});
