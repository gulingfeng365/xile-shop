import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {linksFixture} from './fixture.mjs';
import {linkStep} from './host.mjs';
import {linkGround} from './net.mjs';
import {linkApproachGround} from '../../../../site/city2d-rebuild-link-ground.js';
import {silverGroup} from './bus.mjs';
import {createLinkGame} from '../../../../site/city2d-rebuild-link-game.js';
import {matchesNativeResume} from '../../../../site/city2d-rebuild-link-resume.js';
import {railSites,railOptions,railLeg} from '../../../../site/city2d-rebuild-link-rail.js';
import {tramSites,tramOptions,tramLeg} from '../../../../site/city2d-rebuild-link-tram.js';
import {busOptions,busLeg} from '../../../../site/city2d-rebuild-link-bus.js';
import {linkCall} from '../../../../site/city2d-rebuild-link-visit.js';
import {railAction} from '../../../society/rail-life.mjs';
import {createPoseHost} from '../pose-host.mjs';

const fixture=await linksFixture(),{pin,view,original}=fixture;
const groundAt=linkGround(fixture);
const rail=railLeg(original,railOptions(railSites[0].siteId)[0]);
const tram=await tramLeg(original,tramOptions(tramSites[0].siteId)[0],groundAt);
const silver=await silverGroup(original,groundAt);
const bus=busLeg(silver,busOptions(silver,silver.stations[0].siteId)[0]);
let createCanvas;
try{({createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas'))}catch{}
class Element{
  constructor(doc){this.ownerDocument=doc;this.children=[];this.dataset={};this.style={}}
  setAttribute(k,v){this[k]=v}
  append(...children){this.children.push(...children)}
  replaceChildren(...children){this.children=children}
}
class Page extends EventTarget{
  constructor(){
    super();this.hidden=false;this.defaultView=new EventTarget();
  }
  createElement(){return new Element(this)}
  visibility(hidden){this.hidden=hidden;this.dispatchEvent(new Event('visibilitychange'))}
}
function client(l,{price=(l===bus?0:1),stall=false,legacy=false,previous,at,recoveredAck=false,deferredAck=false}={}){
  const subject={epochId:'local',epochAt:0,cid:'sample',generation:1},scope='f'.repeat(64);
  const run=linkCall(l,1_500_000);
  let time=run.openMs-2500-l.origin.access.durationMs,record=null,latest=null,paused=false;
  let point=at?.point??l.origin.street,walking=false,walkToken=null,heldLanding=null;
  const tramDelayUntil=[];
  const ground={pin,point,seq:52,motionMs:time,district:view.districtAt(...point),scene:'street'};
  const session={pin,scope,scene:()=>'street',street:()=>heldLanding?.before.point??landed.at(-1)??point,locked:()=>!!heldLanding,
    saved:()=>heldLanding?heldLanding.before:{...ground,point:[...(landed.at(-1)??ground.point)]},metro:()=>null};
  const doc=new Page(),controls=doc.createElement(),readout=doc.createElement(),canvas=doc.createElement();
  controls.offsetHeight=95;
  const notices=[],requests=[],grants=[],landed=[],pending=new Set(),walks=[],resumes=[];
  const stored=new Map(),storage={getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,v),removeItem:k=>stored.delete(k)};
  const person={cid:subject.cid,generation:subject.generation},settlements=[];
  const clockAt=()=>({motionMs:time,worldMs:time*50,revision:1,rate:50,paused,protocol:'world63-dual-phase-v1'});
  const check=(v,m)=>assert.ok(v,m);
  if(legacy){
    const [x,y]=l.origin.local;
    railAction({now:time*50},person,{op:'board',request:'old-service-command',
      line:l.service,from:l.from,to:l.to},check,{room:l.origin.room,x,y},clockAt());
    Object.assign(person.railJourney,{cid:subject.cid,worldScope:scope});
  }
  const oldArrival=person.railJourney?.arriveMotion;
  const tickets={
    quote:()=>({payable:true,currency:'联邦币',free:price===0,amount:price}),
    authorize(q){
      grants.push({...q,price});
      return {ok:true,amount:price,free:price===0,receipt:{...q,id:'qa/'+q.runId,amount:price}};
    }
  };
  const context={canvas,point:()=>session.street(),walking:()=>walking,appearance:()=>({shirt:'#1568ad'}),tell:t=>notices.push(t)};
  if(previous||at){
    session.world=at?.world??{ground:()=>previous.ground,at:()=>{}};
    session.guide=()=>null;
    context.follow=q=>{
      walks.push(q);
      if(at?.tracking){walking=true;const token=walkToken={};return ()=>walkToken===token}
    };
  }
  let release;
  const gate=new Promise(resolve=>{release=resolve});
  async function dispatch(fields){
    requests.push(fields);
    if(heldLanding)return null;
    if(stall)await gate;
    const oldLatest=latest,before={...ground,point:[...ground.point]};
    const clock=clockAt();
    const q=await linkStep({...fixture,clock,nowMs:time,tick:1,subject,scope,ground,record,tickets,
      legacy:legacy?{active:!!person.railJourney,railJourney:person.railJourney,railHistory:person.railHistory?.[0]}:null,
      rights:{vehicle:false,tramDelayUntil},journeyBusy:false,body:fields?{...fields,seq:record?.seq??0}:null});
    if(q.ok&&fields?.id==='inspect'&&at?.alterStation)q.reply.station.options=at.alterStation(q.reply.station.options);
    if(q.ok)latest=q.reply;
    if(q.changed)record=JSON.parse(JSON.stringify(q.state));
    if(q.land){landed.push(q.land);ground.point=[...q.land];ground.seq++}
    if(q.land&&recoveredAck&&fields?.id==='ack'){
      const current=await linkStep({...fixture,clock,nowMs:time,tick:1,subject,scope,ground,record,tickets,
        rights:{vehicle:false,tramDelayUntil},journeyBusy:false,body:null});
      assert.ok(current.ok);assert.equal(current.reply.settled,undefined);assert.equal(current.reply.pose,null);
      // Browser session's exact same-owner dual-CAS validation is independently
      // exercised in official/link-landing-recovery.test.mjs.
      const confirmed={...current.reply,recoveredLanding:true};
      if(deferredAck){heldLanding={before,confirmed};latest={...oldLatest,held:true};return null}
      return latest=confirmed;
    }
    return q.reply;
  }
  function act(fields){
    const task=dispatch(fields);
    pending.add(task);
    task.finally(()=>pending.delete(task));
    return task;
  }
  async function settle(){
    for(let i=0;i<4||pending.size;i++){
      if(pending.size)await Promise.all([...pending]);
      else await Promise.resolve();
    }
  }
  const setup={context,session,act,controls,readout,read:()=>latest,now:()=>time,
    nativeResumeStorage:()=>storage,resumeNative:(destination,arrival)=>resumes.push({destination,arrival}),
    readLegacyIntent:previous&&(()=>previous.intent),
    settleLegacy:async()=>{
      const cmd=latest.legacyCommand;
      settlements.push(cmd);
      railAction({now:time*50},person,cmd,check,null,clockAt());
      return true;
    }};
  let game=createLinkGame(setup);
  const find=id=>controls.children[0]?.children.find(e=>e.dataset.mapAction==='link-'+id);
  async function click(id){
    const b=find(id);
    assert.ok(b,'missing '+id+' in '+canvas.dataset.linkStage);
    assert.ok(!b.disabled,'disabled '+id);
    b.onclick();
    await settle();
  }
  async function step(t=time){
    time=t;
    game.step(time);await settle();
    game.step(time);await settle();
  }
  async function start(){
    assert.equal(await game.open(l.siteId),true);
    assert.equal(canvas.dataset.linkStage,'station');
    await click('plan');
    assert.equal(canvas.dataset.linkStage,'plan');
    await click('wait');
    assert.equal(game.close(),false);
    await step(run.openMs-2500);
    assert.equal(canvas.dataset.linkStage,'wait');
    assert.equal(latest.pose.run.runId,run.runId);
  }
  return {start,click,step,doc,controls,readout,canvas,find,run,notices,requests,grants,landed,release,settle,
    walks,oldArrival,settlements,sync:()=>act(null),tramDelayUntil,session,stored,resumes,
    arriveLocally:p=>{point=[...p];walking=false},
    confirmFoot:(p,proof)=>{if(proof)Object.assign(ground,proof);else{ground.point=[...p];ground.district=view.districtAt(...p);ground.seq++;ground.motionMs=time}},
    time:()=>time,setTime:t=>{time=t},ownerAction:fields=>act(fields),
    newRoute:()=>{walkToken={};walking=false},
    releaseLanding:()=>{assert.ok(heldLanding);latest=heldLanding.confirmed;heldLanding=null},
    get game(){return game},state:()=>record,reply:()=>latest,setPrice:p=>{price=p},pause:p=>{paused=p},
    reload:()=>{game.dispose();game=createLinkGame(setup)}};
}
test('a same-tab bus hint only guides a physical walk after checking the two current stops',async()=>{
  const ground=await groundAt(bus.origin.street);
  const intent={service:bus.service,from:bus.from,to:bus.to};
  const c=client(bus,{previous:{ground,intent}});
  assert.equal(await c.game.open(),true);
  assert.equal(c.canvas.dataset.linkStage,'list');
  assert.equal(c.requests.length,1);
  await c.click('oldWalk');
  assert.equal(c.canvas.dataset.linkStage,'oldWalk',c.readout.textContent);
  assert.deepEqual(c.requests,[{id:'nearby'},{id:'inspect',siteId:bus.siteId}]);
  assert.equal(c.walks.length,0);
  await c.click('oldGuide');
  assert.equal(c.walks.length,1);
  const path=c.walks[0].points;
  assert.deepEqual(path[0],bus.origin.street);
  assert.deepEqual(path.at(-1),bus.destination.street);
  assert.ok(path.every((q,i)=>!i||ground.clear(path[i-1],q)));
  assert.equal(c.grants.length,0);assert.equal(c.landed.length,0);assert.equal(c.state(),null);
  assert.equal(c.game.active(),false);
  c.game.dispose();
});
test('selection closes cleanly while an old lookup is still in flight',async()=>{
  const c=client(rail,{stall:true}),pending=c.game.open();
  assert.ok(c.game.active());
  assert.ok(c.game.close());
  c.release();
  assert.equal(await pending,false);
  assert.equal(c.game.active(),false);
  assert.equal(c.state(),null);
  assert.equal(c.controls.children.length,0);
});
test('an old railway ticket needs a user gesture and the original receipt before egress',async()=>{
  const c=client(rail,{legacy:true});
  await c.sync();
  await c.step();
  assert.ok(c.find('resume'));
  assert.equal(c.find('board'),undefined);
  await c.click('resume');
  assert.equal(c.canvas.dataset.linkStage,'ride');
  c.reload();
  await c.step(c.oldArrival+2);
  assert.equal(c.settlements.length,0);
  assert.equal(c.find('exit'),undefined);
  assert.ok(c.find('settleLegacy'));
  if(createCanvas){
    const ctx=createCanvas(375,620).getContext('2d');
    c.game.draw(ctx,{width:375,height:620});
  }
  await c.click('settleLegacy');
  assert.deepEqual(c.settlements,[{type:'railLife',op:'arrive',line:rail.service,journey:'old-service-command'}]);
  assert.equal(c.find('settleLegacy'),undefined);
  assert.equal(c.landed.length,0);
  await c.click('exit');
  await c.step(c.reply().pose.stageEndsMs);
  assert.deepEqual(c.landed,[rail.destination.street]);
  assert.equal(c.grants.length,0);
  assert.equal(c.requests.some(a=>a?.id==='board'||a?.id==='settleLegacy'),false);
});

test('mobile door confirmation waits for one live vehicle, can be revoked and cannot survive a hidden tab',async()=>{
  const c=client(tram);
  await c.start();
  await c.click('board');
  assert.ok(c.find('disarm'));
  assert.equal(c.grants.length,0);
  await c.click('disarm');
  assert.ok(c.find('board'));
  await c.click('board');
  c.doc.visibility(true);
  c.doc.visibility(false);
  await c.settle();
  await c.step(c.run.openMs+20);
  assert.equal(c.grants.length,0);
  assert.ok(c.find('board'));
  await c.click('board');
  assert.equal(c.grants.length,1);
  assert.equal(c.grants[0].runId,c.run.runId);
  assert.equal(c.canvas.dataset.linkStage,'board');
  await c.step(c.run.alightMs);
  assert.ok(c.find('alight'));
  await c.click('alight');
  await c.step(c.run.clearMs);
  assert.equal(c.canvas.dataset.linkStage,'platform');
  await c.click('exit');
  await c.step(c.reply().pose.stageEndsMs+5);
  assert.deepEqual(c.landed,[tram.destination.street]);
  assert.equal(c.game.active(),false);
  assert.equal(c.canvas.dataset.linkStage,undefined);
});

test('no automatic next run, charge or duplicate confirmation after a missed tram or changed fare',async()=>{
  const c=client(tram);
  await c.start();await c.click('board');
  await c.step(c.run.boardUntilMs+20);
  assert.equal(c.grants.length,0);
  assert.ok(!c.find('disarm'));
  await c.step(c.run.openMs+6400);
  assert.equal(c.grants.length,0);
  assert.equal(c.requests.some(a=>a?.id==='board'),false);
  const b=client(tram,{price:0});
  await b.start();await b.click('board');
  b.setPrice(3);
  await b.step(b.run.openMs+10);
  assert.equal(b.grants.length,0);
  assert.equal(b.requests.filter(a=>a?.id==='board').length,1);
  assert.ok(!b.find('disarm'));
  assert.equal(b.reply().fare.amount,3);
  assert.equal(b.canvas.dataset.linkStage,'wait');
});

test('confirmed rail passenger returns from a reload and exits at the booked street after real motion',async()=>{
  const c=client(rail,{price:5});
  await c.start();
  await c.click('board');
  await c.step(c.run.openMs-1);
  assert.equal(c.grants.length,0);
  await c.step(c.run.openMs+15);
  assert.equal(c.grants.length,1);
  c.reload();
  assert.ok(c.game.active());
  await c.step(c.run.clearMs+65000);
  assert.equal(c.canvas.dataset.linkStage,'platform');
  assert.equal(c.landed.length,0);
  await c.click('exit');
  const end=c.reply().pose.stageEndsMs;
  await c.step(end-100);
  assert.equal(c.landed.length,0);
  await c.step(end);
  assert.deepEqual(c.landed,[rail.destination.street]);
  assert.equal(c.grants.length,1);
  assert.equal(c.requests.filter(q=>q?.id==='ack').length,1);
  c.game.dispose();
});

test('offline mobile and desktop canvases draw lists, platforms and rides without resetting the outer projection',
  {skip:!createCanvas},async()=>{
    for(const l of [bus,tram,rail]){
      const c=client(l);
      const paint=()=>{
        for(const [w,h] of [[360,540],[760,310],[1100,670]]){
          const sheet=createCanvas(w,h),ctx=sheet.getContext('2d');
          const ellipse=ctx.ellipse.bind(ctx);
          ctx.ellipse=(...args)=>{
            assert.ok(args.length>=7&&args.slice(0,7).every(Number.isFinite),'native Canvas ellipse arity');
            return ellipse(...args);
          };
          ctx.flatOrbit=false;ctx.orbit=.27;c.canvas.clientHeight=h;
          c.game.draw(ctx,{width:w,height:h});
          assert.equal(ctx.flatOrbit,false);assert.equal(ctx.orbit,.27);
          assert.ok(sheet.toBuffer('image/png').length>2400);
        }
      };
      await c.game.open();paint();
      c.game.close();
      await c.start();paint();
      await c.step(c.run.openMs+5);paint();
      await c.click('board');
      await c.step(c.run.departMs+500);paint();
      await c.step(c.run.clearMs+1000);paint();
      c.game.dispose();
    }
  });

test('the same-clock incident snapshot withdraws a pending confirmation until the owner reopens the line',async()=>{
  const c=client(tram);
  await c.start();await c.click('board');
  assert.ok(c.find('disarm'));
  c.tramDelayUntil[tram.city]=Number.MAX_SAFE_INTEGER;
  await c.sync();await c.step();
  assert.equal(c.reply().pose.vehicle,null);
  assert.ok(c.find('cancel')&&!c.find('board')&&!c.find('disarm'));
  await c.step(c.run.openMs+3);
  assert.equal(c.grants.length,0);
  assert.equal(c.reply().pose.disrupted,true);
  c.tramDelayUntil[tram.city]=0;
  await c.sync();await c.step();
  assert.ok(!c.find('board').disabled);
  assert.equal(c.grants.length,0);
  await c.click('board');
  assert.equal(c.grants.length,1);
  c.tramDelayUntil[tram.city]=Number.MAX_SAFE_INTEGER;
  await c.sync();await c.step(c.run.alightMs);
  assert.equal(c.reply().pose.disrupted,undefined);
  await c.click('alight');
  assert.equal(c.grants.length,1);
});

test('the interchange chooser walks to the selected reachable line from a signed residential door',async()=>{
  const home=await view.locate('xlb-yd-xl-xlc-main-0001-sqo',pin),{point}=home;
  const district=await view.district(home.district,pin),ground=await groundAt(point);
  const gates=new Map();
  for(const line of district.metro.lines)for(const station of line.stations)
    for(const entry of [station,...station.exits??[]])gates.set(entry.id,{station,line,entry,exitId:entry.id});
  const world={area:()=>({metro:{gates}}),ground:()=>ground,at:()=>{}};
  const c=client(bus,{at:{point,world}});
  assert.equal(await c.game.open(),true);
  await c.click('interchange');
  const menu=c.find('metro');
  assert.ok(menu?.children.length>=2,c.readout.textContent);
  const labels=menu.children.map(q=>q.textContent);
  assert.ok(labels[0].includes('喜乐城外缘联络线'));
  const index=labels.findIndex(s=>s.includes('喜乐城通勤1号线'));
  assert.ok(index>0);
  assert.equal(c.walks.length,0);
  menu.selectedIndex=index;menu.onchange();
  assert.equal(c.find('metro').selectedIndex,index);
  await c.click('guide');
  assert.equal(c.walks.length,1);
  assert.equal(c.requests.length,1);
  assert.equal(c.grants.length,0);
  const [route]=c.walks,target=gates.get(route.id);
  assert.deepEqual(route.points[0],point);
  assert.equal(target.line.name,'喜乐城通勤1号线');
  assert.deepEqual(route.points.at(-1),target.entry.point);
  assert.ok(route.points.every((p,i)=>!i||ground.clear(route.points[i-1],p)));
  assert.notDeepEqual(route.points.at(-1),point);
});

test('native board gesture uses current formal stop and option, never creates a local ride or charge',async()=>{
 for(const leg of [bus,tram]){
   const c=client(leg);
   const intent={mode:leg.mode,from:leg.from,to:leg.to,siteId:leg.siteId,service:leg.service};
   assert.equal(await c.game.openNative({...intent,to:'unavailable stop'}),true);
   assert.equal(c.canvas.dataset.linkStage,'list');
   assert.equal(c.state(),null);assert.equal(c.grants.length,0);
   assert.equal(c.game.close(),true);
   const arrivals=[];
   assert.equal(await c.game.openNative(intent,a=>arrivals.push(a)),true);
   assert.equal(c.canvas.dataset.linkStage,'plan');
   assert.equal(c.state(),null);assert.equal(c.grants.length,0);
   assert.equal(c.requests.some(r=>r?.id==='board'||r?.id==='wait'),false);
   await c.click('wait');
   await c.step(c.run.openMs-2500);
   await c.click('board');
   await c.step(c.run.openMs+1);
   assert.equal(c.grants.length,1,'one real formal owner authorization');
   assert.ok(c.state()?.trip);
   assert.equal(c.requests.filter(r=>r?.id==='board').length,1);
   // Browser reload restores theformal ticket but never resurrects an old local continuation.
   // In-tab continuation is tested through the same committed egress below.
   await c.step(c.run.alightMs);await c.click('alight');
   await c.step(c.run.clearMs);await c.click('exit');
   await c.step(c.reply().pose.stageEndsMs+5);
   assert.deepEqual(c.landed,[leg.destination.street]);
   assert.equal(c.grants.length,1);assert.equal(c.requests.filter(r=>r?.id==='ack').length,1);
   assert.equal(c.game.active(),false);assert.equal(arrivals.length,1);assert.deepEqual(arrivals[0].point,leg.destination.street);c.game.dispose();
 }
});

async function approachClient(leg,{alterStation}={}){
 const n=await groundAt(leg.origin.street),[x,y]=leg.origin.street;
 const point=[[40,0],[-40,0],[0,40],[0,-40],[72,0],[-72,0],[0,72],[0,-72],[144,0],[-144,0],[0,144],[0,-144]]
  .map(([u,v])=>[x+u,y+v]).find(q=>n.clear(q)&&linkApproachGround(n,[q,leg.origin.street]).walk(q,leg.origin.street));
 assert.ok(point,'nearby real signed pavement with a route to the original stop');
 const world={ground:()=>n,area:()=>({metro:{lines:[]}}),at:()=>{}};
 const c=client(leg,{at:{point,world,tracking:true,alterStation}});
 return {c,n,point,intent:{mode:leg.mode,service:leg.service,siteId:leg.siteId,from:leg.from,to:leg.to}};
}
async function beginNativeWalk(leg,arrivals,opts){
 const {c,n,point,intent}=await approachClient(leg,opts);
 assert.equal(await c.game.openNative(intent,a=>arrivals.push(a)),true);
 assert.equal(c.canvas.dataset.linkStage,'plan');
 assert.ok(c.find('approach')&&!c.find('approach').disabled,c.readout.textContent);
 assert.equal(c.find('wait'),undefined);
 await c.click('approach');
 assert.equal(c.game.active(),false);
 const actual=c.walks.at(-1).points;
 assert.deepEqual(actual[0],point);assert.deepEqual(actual.at(-1),leg.origin.street);
 assert.ok(actual.every((p,i)=>!i||n.clear(actual[i-1],p)));
 assert.equal(c.grants.length,0);assert.equal(c.state(),null);
 return c;
}
// Use the real server position owner on the actual signed approach, with
// a private isolated fixture spawn at its first safe point. No local foot
// or browser-supplied receipt is used for this positive handoff.
async function commitActualApproach(c){
 const points=c.walks.at(-1).points,scope=c.session.scope;
 let motionMs=c.time();
 const district=await view.district(view.districtAt(...points[0]),pin),lot=district.blocks().next().value.lots[0];
 const initial=await view.locate(lot.id,pin);
 const host=createPoseHost({pin,view,initial,original,clock:()=>({motionMs,revision:1,paused:false,protocol:'world63-dual-phase-v1'}),
  validScope:q=>q===scope,migrate:()=>({ok:true,pose:{version:2,mode:'national-63',mapRevision:pin.revision,
   mapManifestDigest:pin.manifestDigest,scene:'street',x:points[0][0],y:points[0][1]}})});
 host.read(scope);let result=await host.recover(scope);assert.ok(result.ok,result.reason);
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],pieces=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/80));
  for(let k=1;k<=pieces;k++){
   const q=[a[0]+(b[0]-a[0])*k/pieces,a[1]+(b[1]-a[1])*k/pieces];
   motionMs+=Math.ceil(Math.hypot(q[0]-result.pose.point[0],q[1]-result.pose.point[1])*1000/120)+20;
   result=await host.move(scope,{pin,seq:result.pose.seq,action:'move',points:[q]});
   assert.ok(result.ok,result.reason);assert.deepEqual(result.pose.point,q);
  }
 }
 const actual=host.read(scope);assert.deepEqual(actual.point,points.at(-1));
 c.setTime(motionMs);c.confirmFoot(actual.point,actual);
}
test('original native route reopens only on accepted exact stop foot; explicit boarding and actual landing retain its remainder',async()=>{
 for(const leg of [bus,tram]){
  const arrivals=[],c=await beginNativeWalk(leg,arrivals);
  const pre=c.requests.length;
  c.game.approachFrame();await c.settle();assert.equal(c.requests.length,pre);
  c.arriveLocally(leg.origin.street);c.game.approachFrame();await c.settle();
  assert.equal(c.requests.length,pre,'uncommitted local foot cannot reopen');
  await commitActualApproach(c);c.game.approachFrame();c.game.approachFrame();await c.settle();
  assert.equal(c.canvas.dataset.linkStage,'plan');
  assert.deepEqual(c.requests.slice(pre),[{id:'nearby'},{id:'inspect',siteId:leg.siteId},{id:'plan',siteId:leg.siteId,service:leg.service,to:leg.to}]);
  assert.equal(c.state(),null);assert.equal(c.grants.length,0);
  c.game.approachFrame();await c.settle();assert.equal(c.requests.length,pre+3);
  await c.click('wait');const {run,readyMs}=c.reply().pose;
  await c.step(Math.max(readyMs,run.openMs));
  await c.click('board');assert.equal(c.grants.length,1);
  await c.step(run.alightMs);await c.click('alight');
  await c.step(run.clearMs);await c.click('exit');await c.step(c.reply().pose.stageEndsMs+2);
  assert.deepEqual(c.landed,[leg.destination.street]);assert.equal(c.grants.length,1);assert.equal(arrivals.length,1);
  assert.deepEqual(arrivals[0].point,leg.destination.street);assert.equal(c.requests.filter(q=>q?.id==='ack').length,1);
  c.game.dispose();
 }
});
test('manual replacement, changed role, hidden page or a rejection invalidates the old local walking continuation',async()=>{
 for(const cancel of [c=>c.newRoute(),c=>{c.session.scope='other';},c=>{c.doc.visibility(true);c.doc.visibility(false)},c=>c.game.cancelApproach(),c=>c.game.close()]){
  const arrivals=[],c=await beginNativeWalk(bus,arrivals),pre=c.requests.length;
  cancel(c);c.arriveLocally(bus.origin.street);c.confirmFoot(bus.origin.street);
  c.game.approachFrame();await c.settle();assert.equal(c.requests.length,pre);assert.equal(c.game.active(),false);
  assert.equal(arrivals.length,0);assert.equal(c.grants.length,0);c.game.dispose();
 }
});
test('arrival at a station with a replaced route does not silently plan or board a substitute',async()=>{
 let changed=false;
 const arrivals=[],c=await beginNativeWalk(bus,arrivals,{alterStation:options=>changed?options.filter(q=>q.service!==bus.service||q.to!==bus.to):options});
 changed=true;const pre=c.requests.length;
 c.arriveLocally(bus.origin.street);c.confirmFoot(bus.origin.street);c.game.approachFrame();await c.settle();
 assert.deepEqual(c.requests.slice(pre),[{id:'nearby'},{id:'inspect',siteId:bus.siteId}]);
 assert.ok(c.readout.textContent.includes('原接驳班次已变化'));assert.equal(c.grants.length,0);
 assert.equal(c.state(),null);assert.equal(arrivals.length,0);c.game.dispose();
});

test('another page cannot adopt a local native remainder merely by boarding the same route',async()=>{
 const arrivals=[],c=client(bus),intent={mode:bus.mode,service:bus.service,siteId:bus.siteId,from:bus.from,to:bus.to};
 assert.equal(await c.game.openNative(intent,a=>arrivals.push(a)),true);
 // The same real owner, but no local wait/board gesture or local successful
 // receipt association: a separate tab completed those authorized actions.
 const waiting=await c.ownerAction({id:'wait',siteId:bus.siteId,service:bus.service,to:bus.to});
 assert.ok(waiting.ok);
 const t=Math.max(waiting.pose.readyMs,waiting.pose.run.openMs);await c.step(t);
 const q=await c.ownerAction(null),board=q.actions.find(a=>a.id==='board');
 assert.ok(board&&!board.disabled);
 const boarded=await c.ownerAction({id:'board',runId:board.runId,offer:board.offer});
 assert.ok(boarded.ok);assert.equal(c.grants.length,1);
 await c.step(t);c.setTime(boarded.pose.run.alightMs);await c.sync();await c.step(boarded.pose.run.alightMs);await c.click('alight');
 await c.step(boarded.pose.run.clearMs);await c.click('exit');await c.step(c.reply().pose.stageEndsMs+1);
 assert.deepEqual(c.landed,[bus.destination.street]);assert.equal(c.grants.length,1);
 assert.equal(arrivals.length,0);c.game.dispose();
});

async function originalBoarded(leg,destination,options){
 const c=client(leg,options),arrivals=[];
 const intent={mode:leg.mode,from:leg.from,to:leg.to,siteId:leg.siteId,service:leg.service};
 assert.equal(await c.game.openNative(intent,a=>arrivals.push(a),destination),true);
 assert.equal(c.stored.size,0);
 await c.click('wait');assert.equal(c.stored.size,0);
 await c.step(c.run.openMs+1);await c.click('board');
 assert.equal(c.grants.length,1);assert.ok(c.state().trip);
 if(destination)assert.equal(c.stored.size,1);
 return {c,arrivals};
}
async function actualLand(c,leg){
 await c.step(c.run.alightMs);await c.click('alight');
 await c.step(c.run.clearMs);await c.click('exit');
 await c.step(c.reply().pose.stageEndsMs+2);
 assert.deepEqual(c.landed,[leg.destination.street]);
 assert.equal(c.grants.length,1);assert.equal(c.requests.filter(q=>q?.id==='ack').length,1);
 assert.equal(c.game.active(),false);
}
test('cold reload of a real boarded bus or tram retains only its validated destination hint until exact committed landing',async()=>{
 for(const leg of [bus,tram]){
  const home=await view.locate('xlb-yd-xl-xlc-main-0001-sqo',pin);
  const destination={name:home.name,x:home.point[0],y:home.point[1]};
  const {c,arrivals}=await originalBoarded(leg,destination);
  await c.step(c.run.departMs+5);await c.sync();const prior=c.requests.length;
  c.reload();assert.ok(c.game.active());await c.step();assert.equal(c.canvas.dataset.linkStage,'ride');assert.equal(c.resumes.length,0);
  assert.equal(c.requests.length,prior,'reload itself never sends a booking, fare or movement');
  await actualLand(c,leg);assert.equal(arrivals.length,0,'old callback not retained');
  assert.deepEqual(c.resumes.map(r=>r.destination),[destination]);
  assert.deepEqual(c.resumes[0].arrival.point,leg.destination.street);
  assert.equal(c.stored.size,0);
  c.reload();await c.step();assert.equal(c.resumes.length,1,'completed ride cannot replay a navigation hint');
  assert.equal(c.grants.length,1);c.game.dispose();
 }
});
test('tampered or unrelated local hints never resume after an actual owner ride and its normal settlement',async()=>{
 const home=await view.locate('xlb-yd-xl-xlc-main-0001-sqo',pin),destination={name:home.name,x:home.point[0],y:home.point[1]};
 for(const mutate of [q=>({...q,scope:'a'.repeat(64)}),q=>({...q,pin:'a'.repeat(64)}),q=>({...q,runId:'another-run'}),
   q=>({...q,receiptId:'another-ticket'}),q=>({...q,from:'another-stop'}),q=>({...q,boardSeq:q.boardSeq-1,boardedMs:q.boardedMs-1}),
   q=>({...q,destination:{name:'wrong',x:Infinity,y:0}})]){
   const {c,arrivals}=await originalBoarded(bus,destination);
   const [key,raw]=[...c.stored][0];c.stored.set(key,JSON.stringify(mutate(JSON.parse(raw))));
   c.reload();assert.equal(c.stored.size,0);
   await actualLand(c,bus);assert.equal(c.resumes.length,0);assert.equal(arrivals.length,0);c.game.dispose();
 }
});
test('an unboarded, cancelled or competing page journey cannot inherit a local navigation hint',async()=>{
 const home=await view.locate('xlb-yd-xl-xlc-main-0001-sqo',pin),destination={name:home.name,x:home.point[0],y:home.point[1]};
 const c=client(bus),intent={mode:bus.mode,from:bus.from,to:bus.to,siteId:bus.siteId,service:bus.service};
 assert.equal(await c.game.openNative(intent,()=>assert.fail('unexpected continuation'),destination),true);
 await c.click('wait');assert.equal(c.stored.size,0);c.reload();assert.equal(c.stored.size,0);
 await c.step(c.run.openMs-2500);await c.click('cancel');await c.step(c.reply().pose.stageEndsMs+2);
 assert.equal(c.grants.length,0);assert.equal(c.resumes.length,0);assert.equal(c.stored.size,0);c.game.dispose();
});

test('valid real owner board receipt cannot retain an expired or withdrawn navigation-only hint',async()=>{
 const home=await view.locate('xlb-yd-xl-xlc-main-0001-sqo',pin),destination={name:home.name,x:home.point[0],y:home.point[1]};
 const {c}=await originalBoarded(bus,destination),[key,raw]=[...c.stored][0],q=JSON.parse(raw),r=c.reply();
 assert.ok(matchesNativeResume(q,r,c.session));
 // Negative guard inputs only: no clock/state/owner is written or advanced.
 assert.equal(matchesNativeResume(q,{...r,nowMs:q.boardedMs+86400001},c.session),false);
 assert.equal(matchesNativeResume(q,{...r,seq:q.boardSeq+3},c.session),false);
 assert.equal(matchesNativeResume(q,{...r,receipt:null},c.session),false);
 c.reload();assert.ok(c.game.active());c.stored.delete(key);await c.sync();await c.step();
 await actualLand(c,bus);assert.equal(c.resumes.length,0);c.game.dispose();
});

test('original cold boarded bus and tram retain their explicit remaining destination after a verified missing ack response',async()=>{
 for(const leg of [bus,tram]){
  const home=await view.locate('xlb-yd-xl-xlc-main-0001-sqo',pin),destination={name:home.name,x:home.point[0],y:home.point[1]};
  const {c,arrivals}=await originalBoarded(leg,destination,{recoveredAck:true});
  await c.step(c.run.departMs+5);await c.sync();c.reload();assert.ok(c.game.active());
  await actualLand(c,leg);assert.equal(arrivals.length,0);
  assert.deepEqual(c.resumes.map(q=>q.destination),[destination]);assert.deepEqual(c.resumes[0].arrival.point,leg.destination.street);
  assert.equal(c.stored.size,0);c.reload();await c.step();assert.equal(c.resumes.length,1);
  assert.equal(c.grants.length,1);c.game.dispose();
 }
});

test('separately recovered committed landing consumes the real existing continuation exactly once',async()=>{
 for(const leg of [bus,tram]){
  const home=await view.locate('xlb-yd-xl-xlc-main-0001-sqo',pin),destination={name:home.name,x:home.point[0],y:home.point[1]};
  const {c,arrivals}=await originalBoarded(leg,destination,{recoveredAck:true,deferredAck:true});
  await c.step(c.run.departMs+5);await c.sync();c.reload();assert.ok(c.game.active());
  await c.step(c.run.alightMs);await c.click('alight');
  await c.step(c.run.clearMs);await c.click('exit');await c.step(c.reply().pose.stageEndsMs+2);
  assert.ok(c.game.active());assert.equal(c.resumes.length,0);assert.equal(c.stored.size,1);
  assert.deepEqual(c.session.street(),leg.origin.street);assert.equal(c.requests.filter(q=>q?.id==='ack').length,1);
  // The session received the exact owner double-CAS on the user's separate
  // read-only recovery button, not as a second ACK or a local route.
  c.releaseLanding();await c.step();
  assert.deepEqual(c.resumes.map(r=>r.destination),[destination]);
  assert.deepEqual(c.resumes[0].arrival.point,leg.destination.street);
  assert.equal(c.game.active(),false);assert.equal(c.grants.length,1);assert.equal(arrivals.length,0);
  assert.equal(c.requests.filter(q=>q?.id==='ack').length,1);assert.equal(c.stored.size,0);
  c.reload();await c.step();assert.equal(c.resumes.length,1);c.game.dispose();
 }
});
