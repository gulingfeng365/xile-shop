// Actual game elevator and normal borrowed paper lantern. Canvas is a
// geometry counter only; no other tools, player actions or external effects.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {create,act} from './model.mjs';
import {guest,sandbox} from './preview.mjs';
import {readState,writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {region,simulate,width as tileWidth} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetTop,placeBlock} from '../../site/city2d-grid.js';
import {cabinetTool,counters} from '../../site/city2d-jobs.js';

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const map=read('../../site/city2d.js'),pocket=read('../../site/city2d-pocket.js');
function part(s,a,b){
 const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return s.slice(i,j)
}
const lift=part(map,'function elevator(lot){','// Only the actual first-floor address');
const enter=part(map,'function enterFloor(lot,n){','\nfunction ledger(');
const key=map.split('\n').find(l=>l.startsWith('const roomKey=()=>'));
const render=map.split('\n').find(l=>l.includes('gear?.paint(ctx,t,u,v,!inDetention()'));
assert.ok(key&&render);
const motifs=part(pocket,'function oval(','function canopy(')+part(pocket,'function lantern(c,t){','function tone(');
const input=part(pocket,' function use(){',' function drag('),draw=part(pocket,' function paint(',' return {paint,release,syncOwnerEquipment');
const world=expand(region(simulate(12)),12,()=>{});
// National skyline building records are materialized as their ordinary city
// blocks load. Use the actual urban centers surveyed by skyline().
for(const [city,ix,jx] of [[0,63,4],[0,81,2],[0,100,-11],[0,112,15],[1,422,172],[1,391,156],[1,375,141],[2,210,78],[2,195,68]]){
 const [i,j]=placeBlock(city,ix,jx);
 for(let u=i-1;u<=i+1;u++)for(let v=j-1;v<=j+1;v++)world.at(u*tileWidth+300,streetTop(v)+200)
}
const siteList=[...world.venues.values()];
const tower=siteList.find(l=>l.tower?.floors>=3&&l.schoolIndex==null&&l.sector!==5&&l.plotId!=='school');
assert.ok(tower,'fixture must use an existing building with an elevator');

function gameUI(frame){
 const nodes={title:{},body:{},visit:{},rides:{children:[],
  replaceChildren(){this.children=[]},append(b){this.children.push(b)}}};
 const modal={open:false,showModal(){this.open=true},close(){this.open=false}};
 const pane={dataset:{},shadow:[]};
 const tracks={sparks:[],glows:0},ctx={save(){},restore(){},translate(){},scale(){},rotate(){},beginPath(){},stroke(){},fill(){},lineTo(){},moveTo(){},roundRect(){},
  createRadialGradient:()=>({addColorStop(){}}),
  ellipse(x,y,rx,ry){if(rx===3&&ry===3&&this.fillStyle==='#ffed82')tracks.sparks.push([x,y]);if(rx===105)tracks.glows++}
 };
 const f={ctx,canvas:pane,$:id=>nodes[id],modal,button:(textContent,onclick)=>({textContent,onclick}),
  localEnabled:true,state:()=>frame,official:true,world63OwnerPlay:true,allowed:()=>true,free:()=>true,notebookKey:'owned-notebook',
  pad:{hidden:false,firstElementChild:{style:{}}},score:{},notebook:{current:()=>false},
  lot:tower,floorLabel:(lot,floor)=>lot.name+' '+floor,furniture:Array(8).fill([0,0,0,0]),
  store:{exit:[0,0,0,0,[0,0,0,0]]},landmarks:[],sunnyMallFloor:()=>false,stacks:[],marketStands:[],counters,
  society:{live:()=>true,visualReturnScope:()=>frame.visualReturnScope},near:()=>null,locNames:{},guideLines:{},inDetention:()=>false,
  destinations(){},lobby:()=>({}),upperRoom:()=>({}),loadOfficialHomeBuild(){},tell(){}};
 const app=new Function('f','with(f){let locationId=lot.plotId,floor=1,x=420,y=490,room,roomArt,lastPaint="",officialHomeBuild=null,rentalEntryFoot=null;'+
  'let key="lantern",held=false,pointer=null,aim=null,last=0,elapsed=0,emitted=0,shown=false,sequence=0,lanternRoom=null;const sparks=[];'+
  'const indoor=()=>locationId!=="street",inStore=()=>locationId==="shop";\n'+key+'\n'+
  'function clearInput(){gear.release()}\n'+motifs+input+draw+lift+enter+
  '\nconst gear={paint,release};function frame(t){const u=x,v=y,place=roomKey();\n'+render+'\n}\n'+
  'function setup(){enterFloor(lot,2)};return {frame,setup,roomKey,use,elevator,point:()=>[x,y]}; }')(f);
 app.setup();
 return {app,tracks,modal,chooseFloor:n=>{
  const b=nodes.rides.children.find(v=>v.textContent.startsWith(n+'F'));assert.ok(b&&!b.disabled);b.onclick();
 }};
}

const at=1700000000000,origin='https://test-lantern-room.invalid',api='/api/world/world63/society';
async function authorizeOrdinaryLantern(t){
 const env=sandbox(),{db,XILE_DB}=env;t.after(()=>db.close());
 const user=await guest(db),s=create(at);
 act(s,user.id,{type:'stride',run:false});Object.assign(s.people[user.id],{cid:'ordinary-game-room-light',generation:2});
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:at,motionMs:2200,rate:1.5,paused:false,protocol:'world63-dual-phase-v1',revision:3})}});
 await XILE_DB.batch([XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(
  '','national-initial-world.formal.v1','initial-national-world',0,1,at-60_000),...writeState(XILE_DB,s,1)]);
 async function send(cmd,suffix=''){
  const r=await world63OwnerEntry({}).fetch(new Request(origin+api+suffix,{
   headers:{Origin:origin,Cookie:'__Host-xile_session='+user.token,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json'},
   ...(cmd?{method:'POST',body:JSON.stringify(cmd)}:{})
  }),env);
  const reply=await r.json();assert.equal(r.status,200,reply.error);return reply
 }
 await send({room:'district-0-0:1',x:166,y:236},'/presence');
 const issued=await send({type:'counter',choice:'borrowTool',firm:0,tool:'lantern',request:'lantern-room-effect-original'});
 const verified=await send();
 assert.equal(cabinetTool(verified.me.carried.tool,verified.me.carried.firm%12)?.id,'lantern');
 assert.equal(issued.me.carried.ticket,verified.me.carried.ticket);
 return {verified,head:()=>readState(XILE_DB)};
}

test('the original existing elevator changes real room identity: keep the legal lantern but not its other-floor fireflies',async t=>{
 const home=await authorizeOrdinaryLantern(t),before=await home.head(),u=gameUI(home.verified);
 const from=u.app.roomKey(),pos=u.app.point();assert.equal(from,tower.plotId+':2');
 u.app.use();u.app.frame(16);
 assert.equal(u.tracks.glows,1);assert.equal(u.tracks.sparks.length,1);
 u.app.elevator(tower);assert.equal(u.modal.open,true);u.chooseFloor(3);
 assert.equal(u.modal.open,false);assert.equal(u.app.roomKey(),tower.plotId+':3');
 assert.deepEqual(u.app.point(),pos,'different real rooms deliberately share local floor art coordinates');
 u.tracks.sparks.length=0;u.app.frame(96);
 assert.equal(u.tracks.glows,2,'ordinary borrowed lantern stays in the hand');
 assert.deepEqual(u.tracks.sparks,[],'old spatial particles must not draw in another floor');
 u.app.use();u.app.frame(114);
 assert.equal(u.tracks.sparks.length,1,'a deliberate new effect in this room works normally');
 assert.deepEqual(await home.head(),before);
});

test('opening then closing the native elevator without changing rooms leaves the original short local effect intact',async t=>{
 const home=await authorizeOrdinaryLantern(t),u=gameUI(home.verified);
 u.app.use();u.app.frame(16);
 u.app.elevator(tower);u.modal.close();
 assert.equal(u.app.roomKey(),tower.plotId+':2');
 u.tracks.sparks.length=0;u.app.frame(54);
 assert.equal(u.tracks.sparks.length,1);assert.equal(u.tracks.glows,2);
});
