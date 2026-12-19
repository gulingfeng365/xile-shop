// Existing ordinary borrowed game tool only. Canvas is counted with a
// fixed dummy value; no real image, file, real sensor, account, or network.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {create,act} from './model.mjs';
import {guest,sandbox} from './preview.mjs';
import {readState,writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {cabinetTool} from '../../site/city2d-jobs.js';

const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const pocket=read('../../site/city2d-pocket.js'),shared=read('../../site/city2d-society.js');
const map=read('../../site/city2d.js');
function part(s,a,b){
 const i=s.indexOf(a),j=s.indexOf(b,i+a.length);
 assert.ok(i>=0&&j>i,a+' -> '+b);
 return s.slice(i,j)
}
const controls=part(pocket,pocket.includes(' function cameraReady(')?' function cameraReady(':' function use(){',' function scatter(');
const paint=part(pocket,' function paint(',' return {paint,release,syncOwnerEquipment');
const reconcilePlusPose=part(pocket,'reconcile:q=>{',',enable:');
const requestFinish=part(shared,'   if(res.status===401){sessionRejected=true;', '   if(!command&&result.me&&typeof result.visualReturnScope');
const failedRead=part(shared,'  }catch(e){\n   if(world63OwnerPlay)showCommunications(false);','  }finally{');
const live=shared.match(/live:(\(\)=>!world63ReadOnly&&!!data&&!data\.paused),day:/)?.[1];
const allow=map.match(/gear=pocket\(canvas,([^\n]+),tell,clearInput,\{/i)?.[1];
assert.ok(live&&allow);

const time=1700000000000,origin='https://local-ordinary-camera.invalid',api='/api/world/world63/society';
async function fixture(t){
 const env=sandbox(),{db,XILE_DB}=env;t.after(()=>db.close());
 const main=await guest(db),second=await guest(db),state=create(time);
 for(const [i,u] of [main,second].entries()){
  act(state,u.id,{type:'stride',run:false});Object.assign(state.people[u.id],{cid:'virtual-borrower-'+i,generation:2});
 }
 let failed=false;
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>{
   if(failed)throw Error('fixture world clock temporarily unavailable');
   return Response.json({worldMs:time,motionMs:1900,rate:1.5,paused:false,protocol:'world63-dual-phase-v1',revision:3})
  }}});
 await XILE_DB.batch([XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(
  '','national-initial-world.formal.v1','initial-national-world',0,1,time-60_000),...writeState(XILE_DB,state,1)]);
 const app=world63OwnerEntry({});
 const send=(u=main,suffix='',command)=>app.fetch(new Request(origin+api+suffix,{
  headers:{Origin:origin,Cookie:'__Host-xile_session='+u.token,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json'},
  ...(command?{method:'POST',body:JSON.stringify(command)}:{})
 }),env);
 assert.equal((await send(main,'/presence',{room:'district-0-11:1',x:166,y:236})).status,200);
 const borrowed=await send(main,'',{type:'counter',choice:'borrowTool',firm:11,tool:'camera',request:'scope-test-borrow-camera'});
 assert.equal(borrowed.status,200);assert.equal((await borrowed.json()).me.carried.tool,'camera');
 async function get(u=main){const r=await send(u);assert.equal(r.status,200);return r.json()}
 return {main,second,get,send,setFail:on=>{failed=on},head:()=>readState(XILE_DB)};
}
function accessory(snapshot,official=true){
 const pad={hidden:true,firstElementChild:{style:{}}},snap={opened:0,showModal(){this.opened++},
  nodes:{img:{},a:{}},querySelector(tag){return this.nodes[tag]}};
 const handlers={},photos=[],drawn=[],messages=[];
 const ctx={pad,snap,official,world63OwnerPlay:official,world63ReadOnly:false,localEnabled:true,document:{hidden:false},window:{},
  score:{},notebook:{current:()=>false},notebookKey:'owned-notebook',sparks:[],
  canvas:{dataset:{},toDataURL(type){photos.push(type);return 'data:application/x-game-fixture,'}},
  clear(){},free:()=>true,paper:()=>drawn.push('camera body'),oval(){},tell:m=>messages.push(m),cabinetTool,
  performance:{now:()=>250},addEventListener:(k,cb)=>{handlers[k]=cb},setTimeout:cb=>cb(),
  armory:{held:()=>false},cab:null,car:null,bridgeRide:null,paused:()=>false,inDetention:()=>false,
  showCommunications(){},boardingIssue:'',departureIssue:()=>'',npcAgeOrigin:null,notice:{},status:{},ownerEquipmentLastRead:0,
  incident:{error(){}},ownerLease:{epoch:()=>0,suspend(){}},ambientRoadClock:{observe(){}},body:{querySelector:()=>null},
  data:snapshot,visualReturnScope:snapshot.visualReturnScope};
 // Both gates come from the real map/society; in particular live stays true
 // for cached data during a real non-401 response.
 ctx.cab={active:()=>false,error(){}}; // catch-only cab surface in its actual sync closure
 const errorHandler=new Function('f','with(f){return async res=>{const command=undefined,issuedGearEpoch=0;let admissionReceived=false;try{\n'+requestFinish+
  '\n'+failedRead+'\n}}}')(ctx);
 ctx.cab=null;
 ctx.society={live:new Function('f','with(f){return '+live+'}')(ctx)};
 ctx.allowed=new Function('f','with(f){return '+allow+'}')(ctx);
 ctx.officialIdentity=()=>ctx.visualReturnScope;
 ctx.state=()=>ctx.data;
 const rig=new Function('f','with(f){let key=official?"":"camera",held=false,pointer=null,aim=null,last=0,elapsed=0,emitted=0,shown=false,cutUntil=0;'+
  'const reset=()=>{held=false;pointer=null;aim=null};'+controls+paint+'return {paint,'+reconcilePlusPose+'}}')(ctx);
 if(official)rig.reconcile(snapshot.me.carried);
 const brush={save(){},restore(){},translate(){},scale(){}};
 return {ctx,pad,snap,photos,drawn,messages,live:ctx.society.live,pose:rig.pose,
  frame:t=>rig.paint(brush,t,42,38,true),
  press:()=>handlers.keydown({code:'KeyJ',repeat:false}),
  tap:()=>pad.onclick({detail:0}),
  failed:async res=>{ctx.cab={active:()=>false,error(){}};try{return await errorHandler(res)}finally{ctx.cab=null}},
  update:(s)=>{ctx.visualReturnScope=s.visualReturnScope;ctx.data=s;rig.reconcile(s.me.carried)}
 }
}

test('the real non-401 world refresh failure cannot leave the old ordinary camera operable or visibly active',async t=>{
 const f=await fixture(t),cached=await f.get(),before=await f.head(),ui=accessory(cached);
 ui.frame(16);assert.equal(ui.pad.hidden,false);assert.equal(ui.pose().item,'camera');
 f.setFail(true);const r=await f.send();assert.equal(r.status,503);
 await ui.failed(r);
 assert.equal(ui.ctx.visualReturnScope,null);assert.equal(ui.ctx.data,cached);assert.equal(ui.live(),true);
 ui.press();assert.equal(ui.photos.length,0,'old real keyboard handler opens a picture despite revoked proof');
 assert.equal(ui.snap.opened,0);assert.equal(ui.pad.hidden,true);
 assert.match(ui.messages.at(-1),/无法确认手持拍立得/);
 ui.tap();ui.drawn.length=0;ui.frame(160);
 assert.equal(ui.photos.length,0);assert.deepEqual(ui.drawn,[]);assert.equal(ui.pose().item,'');
 assert.deepEqual(await f.head(),before)
});

test('same borrower’s existing successful formal read immediately restores both original local operation paths',async t=>{
 const f=await fixture(t),cached=await f.get(),before=await f.head(),ui=accessory(cached);
 f.setFail(true);await ui.failed(await f.send());
 ui.frame(16);assert.equal(ui.pad.hidden,true);
 f.setFail(false);const confirmed=await f.get();assert.equal(confirmed.me.carried.ticket,cached.me.carried.ticket);
 assert.equal(confirmed.visualReturnScope,cached.visualReturnScope);
 ui.update(confirmed);ui.frame(48);assert.equal(ui.pad.hidden,false);assert.equal(ui.pose().item,'camera');
 ui.press();ui.tap();assert.deepEqual(ui.photos,['image/png','image/png']);assert.equal(ui.snap.opened,2);
 const other=await f.get(f.second);ui.update(other);ui.frame(90);ui.press();
 assert.equal(ui.pad.hidden,true);assert.equal(ui.pose().item,'');assert.equal(ui.photos.length,2);
 assert.deepEqual(await f.head(),before)
});

test('background or a cached malformed formal ticket hides the ordinary shortcut; standalone demo stays independent',async t=>{
 const f=await fixture(t),frame=await f.get();
 const hidden=accessory(frame);hidden.ctx.document.hidden=true;hidden.press();hidden.frame(12);
 assert.equal(hidden.photos.length,0);assert.equal(hidden.pad.hidden,true);assert.equal(hidden.pose().item,'');
 const malformed=accessory({...frame,me:{...frame.me,carried:{...frame.me.carried,ticket:0}}});
 assert.equal(malformed.pad.hidden,true,'reconciling unknown ticket cannot reveal a shortcut before paint');
 malformed.tap();malformed.frame(14);assert.equal(malformed.photos.length,0);assert.equal(malformed.pose().item,'');
 const old=accessory({...frame,visualReturnScope:null},false);
 old.press();assert.equal(old.photos.length,1,'standalone game toy is not placed behind production scope')
});
