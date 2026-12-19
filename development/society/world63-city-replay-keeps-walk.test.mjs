// The existing passive city archive, not a new dialog or actual journey.
// Mock DOM/route geometry; execute the original map button, archive renderer,
// navigator controller and overlay gates from the supplied source.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const map=read('../../site/city2d.js'),guide=read('../../site/city2d-journey-guide.js'),
 archive=read('../../site/city2d-replay.js'),html=read('../../site/open-world.html');
function part(s,a,b){const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return s.slice(i,j)}
const short=(s,u)=>s.split('\n').find(l=>l.startsWith(u));
assert.match(html,/<button id="grow">城市回放<\/button>/);
assert.match(html,/<dialog id="growth">[\s\S]*?<form method="dialog"><button>回街上<\/button><\/form>/);
const controls=part(guide,'const walkingOverlayIds=', '// This controller may request').replace(/export\s+(?=const)/g,'');
const controller=part(guide,'export function journeyGuide(','// Long travel never').replace('export function','function');
const navigate=new Function(controls+controller+'\nreturn {journeyGuide,walkingOverlaySuspends,pocketModalOpen};')();
const pause=short(map,'const paused='),stop=short(map,'function stop(){');
const readArchive=part(map,"$('grow').onclick=()=>{",'if(worksDialog){');
const suspension=part(map,map.includes('let readingWalkMarker=null;')?'let readingWalkMarker=null;':'const walkingSheetOpen=','const transitGuide=');
const heldWhileReading=part(map,' suspended:',' atPlatform:');
const allowWalking=short(map,' canWalk:()=>!document.hidden&&!!world&&!footRoutePaused()').trim().slice('canWalk:'.length,-1);
const archiveRenderer=new Function('document',archive.replace('export function','function')+'\nreturn replay;');

function mount({mode='步行',publicTrip=false}={}){
 function node(tag,text=''){
  return {tag,textContent:text,children:[],attrs:{},
   replaceChildren(...x){this.children=x;},append(n){this.children.push(n);},
   setAttribute(name,value){this.attrs[name]=value}};
 }
 const nodes={society:{open:false,addEventListener(){}}},section=node('section');
 const growth={open:false,querySelector:s=>s==='section'?section:null,
  showModal(){this.open=true},close(){this.open=false}};
 const $=id=>id==='growth'?growth:(nodes[id]??={hidden:true,open:false});
 const feed=Object.freeze([Object.freeze([1700000000,9,1,21,2,1]),Object.freeze([1700020000,11,1,22,3,1])]);
 const state={archive:[feed],me:{},paused:false};
 const doc={hidden:false,createElement:tag=>node(tag)};
 const f={$,growth,document:doc,replay:archiveRenderer(doc),cityNames:['隔离城市'],
  society:{tradeSnapshot:()=>state},national:true,nearestSeat:()=>0,world:{},
  world63OwnerPlay:true,mapEntryPainted:true,indoor:()=>false,manualLakeFooting:()=>null,
  inDetention:()=>false,car:null,cab:null,cycleRide:null,passage:null,bridgeRide:null,silverRide:null,coastRide:null,
  roadTrip:null,talk:null,modal:{open:false},worksDialog:null,mode,publicTrip,...navigate};
 const app=new Function('f','with(f){let x=10,y=10,autoTrip=publicTrip?{}:null,waypoint,path=[],nav="",frameStatus,plans=0;'+
  'const refresh=()=>{};'+stop+'\n'+pause+'\n'+suspension+'\n'+readArchive+'\n'+
  'const guide=journeyGuide({'+heldWhileReading+'canWalk:'+allowWalking+
  ',currentPosition:()=>[x,y],atPlatform:()=>false,startWalk(){plans++;return path=[[18,10],[30,10]]},walkActive:q=>q===path&&q.length>0,'+
  'stopWalk:q=>{if(q===path)stop()},setMarker:q=>{waypoint=q},clearMarker:q=>{if(q===waypoint)waypoint=null},publish:r=>{frameStatus=r?.state}});'+
  'return {start:()=>guide.start({name:"原步行目的地"},mode,{x:30,y:10}),tick:()=>guide.tick(),cancel:()=>guide.cancel(),'+
  'path:()=>path,marker:()=>waypoint,state:()=>frameStatus,plans:()=>plans,paused:footRoutePaused};}')(f);
 app.start();
 const all=n=>[n,...n.children.flatMap(all)];
 return {app,growth,feed,readable:()=>all(section),open:()=>$('grow').onclick()};
}

test('the existing read-only city replay lets the same ordinary route wait and resume without replacing its destination',()=>{
 const u=mount(),path=u.app.path(),marker=u.app.marker();
 assert.equal(u.app.state(),'walking');assert.equal(path.length,2);
 const archiveBytes=JSON.stringify(u.feed);
 u.open();assert.equal(u.growth.open,true);assert.equal(u.app.paused(),true);
 assert.ok(u.readable().some(n=>n.textContent==='隔离城市 · 已记录的城市变化'));
 const before=u.readable().find(n=>n.tag==='strong').textContent;
 const previous=u.readable().find(n=>n.textContent==='上一条');assert.equal(previous.disabled,false);
 previous.onclick();
 assert.notEqual(u.readable().find(n=>n.tag==='strong').textContent,before);
 u.app.tick();assert.equal(u.app.state(),'walking');assert.equal(u.app.path(),path);assert.equal(u.app.marker(),marker);
 u.growth.close();u.app.tick();assert.equal(u.app.paused(),false);
 assert.equal(u.app.state(),'walking');assert.equal(u.app.path(),path);
 assert.equal(u.app.marker(),marker);assert.equal(u.app.plans(),1);
 assert.equal(JSON.stringify(u.feed),archiveBytes);
});

test('the archive does not retain a boarding approach, a public-trip walking leg, or resume a cancelled pure route',()=>{
 for(const mode of ['公交','步行']){
  const u=mount({mode,publicTrip:true});
  u.open();u.app.tick();
  assert.equal(u.app.state(),'directions');assert.equal(u.app.path().length,0);
 }
 const u=mount();u.open();u.app.cancel();u.growth.close();u.app.tick();
 assert.equal(u.app.path().length,0);assert.equal(u.app.marker(),null);
});
