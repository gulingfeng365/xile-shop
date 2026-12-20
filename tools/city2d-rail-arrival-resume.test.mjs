import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {railwayArrivalMemory} from '../site/city2d-rail-resume.js';

const world='a'.repeat(64);
const identity={cid:'fixture-role',generation:5};
const ride={id:'fixture-actual-ride',line:'G102',from:'喜乐西站',to:'松泽湖站',
 departedAt:1000,arriveMotion:64000,...identity,worldScope:world};
const entry={id:ride.id,line:ride.line,from:ride.from,to:ride.to,departedAt:ride.departedAt,
 arrivedAt:97000,confirmedMotion:64000,...identity,worldScope:world};

function fixture(){
 let now=10_000;
 const memory=new Map();
 const storage=()=>({getItem:key=>memory.get(key)??null,
  setItem:(key,value)=>memory.set(key,value),removeItem:key=>memory.delete(key)});
 return {newTabContext:()=>railwayArrivalMemory({storage,now:()=>now}),advanceWall:n=>{now+=n}};
}

test('same-tab reload only recovers the current actual arrival once',()=>{
 const f=fixture();
 const first=f.newTabContext(),stillOnboard={...identity,railJourney:ride};
 assert.equal(first.remember(ride,stillOnboard,world),true);
 const reloaded=f.newTabContext();
 assert.equal(reloaded.receipt(stillOnboard,world,entry.confirmedMotion),null);
 const after={...identity,railHistory:[entry]};
 assert.equal(reloaded.receipt(after,world,entry.confirmedMotion-1),null);
 assert.equal(reloaded.receipt(after,world,entry.confirmedMotion)?.to,'松泽湖站');
 reloaded.clear(entry);
 assert.equal(f.newTabContext().receipt(after,world,entry.confirmedMotion),null);
});

test('an older or different-direction receipt cannot relocate the player',()=>{
 for(const history of [
  [{...entry,from:entry.to,to:entry.from}],
  [{...entry,id:'a-later-trip'},entry],
  [{...entry,departedAt:entry.departedAt+1}],
  [{...entry,confirmedMotion:ride.arriveMotion-1}],
  [entry].map(({worldScope,...rest})=>rest)
 ]){
  const f=fixture();
  f.newTabContext().remember(ride,identity,world);
  assert.equal(f.newTabContext().receipt({...identity,railHistory:history},world,entry.confirmedMotion),null);
 }
});

test('no recovered arrival across CID, life generation or world changes',()=>{
 const f=fixture();
 const attempts=[
  [{...identity,cid:'replacement-at-same-generation'},world],
  [{...identity,generation:identity.generation+1},world],
  [identity,'b'.repeat(64)]
 ];
 for(const [role,scope] of attempts){
  f.newTabContext().remember(ride,identity,world);
  assert.equal(f.newTabContext().receipt({...role,railHistory:[entry]},scope,entry.confirmedMotion),null);
  assert.equal(f.newTabContext().receipt({...identity,railHistory:[entry]},world,entry.confirmedMotion),null);
 }
});

test('both marker age and confirmed server motion age are bounded',()=>{
 let f=fixture();
 f.newTabContext().remember(ride,identity,world);
 f.advanceWall(180_001);
 const after={...identity,railHistory:[entry]};
 assert.equal(f.newTabContext().receipt(after,world,entry.confirmedMotion),null);
 f=fixture();
 f.newTabContext().remember(ride,identity,world);
 assert.equal(f.newTabContext().receipt(after,world,entry.confirmedMotion+180_001),null);
});

test('old unbound or partially bound rides never get a new recovery marker',()=>{
 const f=fixture();
 const before=f.newTabContext();
 const {cid,worldScope,...unbound}=ride;
 assert.equal(before.remember(unbound,identity,world),false);
 assert.equal(before.remember({...unbound,cid},identity,world),false);
 assert.equal(f.newTabContext().receipt({...identity,railHistory:[entry]},world,entry.confirmedMotion),null);
});

const read=name=>readFileSync(new URL('../site/'+name,import.meta.url),'utf8');
const transitSource=read('city2d-transit.js'),citySource=read('city2d.js');
const exact=(src,a,b)=>{
 const lo=src.indexOf(a),hi=src.indexOf(b,lo+1);
 assert.ok(lo>=0&&hi>lo,a);
 return src.slice(lo,hi);
};
const transportMethods=exact(transitSource,' function verifiedArrivalStop(',' open.resumeRail=me=>');
const liveHallAnchor=' if(!mapEntryPainted&&(saved||candidate)&&!readBoardedRide(sessionStorage,scope)){';
const coldBase=exact(citySource,'function resumeStreetView(){','\n// Capture the latest physics');
assert.ok(coldBase.includes(liveHallAnchor));
const coldWithHall=coldBase.replace(liveHallAnchor,` if(!mapEntryPainted&&restoreOrdinaryIndoorHall(society?.tradeSnapshot()))return true;
${liveHallAnchor}`);
assert.ok(coldWithHall.indexOf('openTransit.restoreRailPlacement')<coldWithHall.indexOf('&&restoreOrdinaryIndoorHall'));

function composeColdEntry(){
 const f=fixture(),me={...identity,railHistory:[entry]},west='metro-100:1',east='metro-200:1';
 f.newTabContext().remember(ride,identity,world);
 let durablePose=null;
 const packet=ordinaryIndoorReturn=>({me,ordinaryIndoorReturn,readOnly:true,preview:false,visualReturnScope:world});
 const boot=new Function('railwayArrivalMemory','memory','packet','durablePose','west','east','world','motion',`
 const railArrival=memory(),railScope=()=>world,clock=()=>motion;
 const open={},openTransit=open,enforcePlatforms=true,trip=null,pendingFlight=false,ordinaryPending=false,clockReady=()=>true;
 let railPlacedInDocument=null,checkedIn='not-yet',written=durablePose.value,landings=0;
 const connections=[{name:'G102',mode:'高铁',path:['喜乐西站','松泽湖站']}],stops=new Map([['松泽湖站',{room:east}]]);
 const arrive=target=>{checkedIn=target.room;landings++};
 const railDestinationPresence=(target,sample)=>sample.room===target.room||sample.room==='street'&&sample.x===180;
 const rememberRailPosition=()=>{durablePose.value={scene:'indoor',locationId:'known-destination-hall',at:10_000,room:checkedIn}};
 const society={tradeSnapshot:()=>packet,visualReturnScope:()=>world};
 const visualReturn={observe:()=>null,pose:()=>written,locked:()=>false},mapEntryPainted=false;
 let visualScope=null,lastSafeStreet=null;
 const worldMap={venues:new Map([['fresh-street-pose',{}]])};
 const inDetention=()=>false,readBoardedRide=()=>null,sessionStorage={};
 const originPose=()=>null, coreX=0, coreY=0, preferLocalPose=p=>p;
 const applySavedPose=p=>{if(!p)return false;checkedIn=p.room;return true};
 const restoreOrdinaryIndoorHall=data=>{
   if(!data.ordinaryIndoorReturn)return false;
   checkedIn=data.ordinaryIndoorReturn.room;
   return true;
 };
 ${transportMethods}
 ${coldWithHall.replace('world.venues','worldMap.venues')}
 resumeStreetView();
 return {open,site:()=>checkedIn,landings:()=>landings,repeatInPage:resumeStreetView};
 `);
 return {world,me,west,east,motion:entry.confirmedMotion,packet,
  reload:view=>{const state={value:durablePose};const page=boot(railwayArrivalMemory,f.newTabContext,view,state,west,east,world,entry.confirmedMotion);durablePose=state.value;return page;},
  changeLocalPose:p=>{durablePose=p;},
  memory:()=>f.newTabContext()
 };
}

test('R141 hall integration: two cold loads stay at destination until an authenticated destination hall is seen',()=>{
 const f=composeColdEntry(),stale=f.packet({room:f.west});
 const placed=f.reload(stale);
 assert.equal(placed.site(),f.east);
 assert.equal(placed.landings(),1);
 placed.repeatInPage();
 assert.equal(placed.landings(),1,'same document must not apply the arrival twice');
 const again=f.reload(stale);
 assert.equal(again.site(),f.east,'the old hall cannot override the second refresh');
 assert.equal(again.open.railPresenceTicket(f.me,{room:f.west}),null);
 const currentSample=again.open.railPresenceTicket(f.me,{room:f.east});
 assert.ok(currentSample);
 for(const result of [{nearby:[]},{alias:''},{alias:'fixture',paused:true},{alias:'fixture',error:'位置未写入'}])
  assert.equal(again.open.acknowledgeRailPresence(f.me,currentSample,result),false);
 assert.equal(again.open.acknowledgeRailPresence(f.me,currentSample,{alias:'fixture-confirmed-placement'}),true);
 assert.equal(f.reload(stale).site(),f.east,'even a successful POST must not yield to a still-stale read');
 assert.equal(f.reload({...f.packet({room:f.east}),readOnly:false}).landings(),1,'unverified read cannot retire handoff');
 const synchronized=f.reload(f.packet({room:f.east}));
 assert.equal(synchronized.site(),f.east);
 assert.equal(synchronized.landings(),0,'native authenticated hall retakes control after confirmation');
 assert.equal(f.memory().placed(f.me,world,f.motion),null);
 assert.equal(f.reload(f.packet({room:f.west})).site(),f.west,'subsequent genuine ordinary hall resumes unchanged');
});

test('an acknowledged outdoor destination restores a newer saved street pose, never an old response or another role',()=>{
 const f=composeColdEntry(),placed=f.reload(f.packet({room:f.west}));
 assert.equal(placed.open.railPresenceTicket(f.me,{room:'street',x:19}),null);
 const ticket=placed.open.railPresenceTicket(f.me,{room:'street',x:180});
 assert.ok(ticket);
 assert.equal(placed.open.acknowledgeRailPresence({...f.me,cid:'different'},{...ticket,marker:null},{alias:'not-our-role'}),false);
 assert.equal(placed.open.acknowledgeRailPresence(f.me,ticket,{alias:'our-received-position'}),true);
 f.changeLocalPose({scene:'street',locationId:'fresh-street-pose',at:10_002,room:'street'});
 const reloaded=f.reload(f.packet({room:f.west}));
 assert.equal(reloaded.site(),'street','after placement, the newer usable street pose wins over the old hall');
 assert.equal(reloaded.landings(),0);
 assert.ok(f.memory().placed(f.me,world,f.motion));
 assert.equal(f.reload(f.packet(null)).site(),'street','ordinary street resume takes over once the GET confirms no old hall');
 assert.equal(f.memory().placed(f.me,world,f.motion),null);
});

test('successful presence callback receives the exact issued sample without sending local metadata',async()=>{
 const marker=Symbol('rail-arrival-presence'),origin={room:'metro-100:1'},destination={room:'metro-200:1',[marker]:{local:true}};
 let current=origin,release;const calls=[];
 const factory=runInNewContext(read('city2d-online.js').replace(/^export /gm,'')+'\nneighborhood',{
  document:{hidden:false,addEventListener(){},getElementById(){return null}},addEventListener(){},setInterval(){},
  performance:{now:()=>50},AbortSignal,fetch:(url,req)=>new Promise(resolve=>{calls.push([url,JSON.parse(req.body)]);release=resolve})
 });
 const good=[];const online=factory(()=>current,()=>true,null,(result,sample)=>good.push([result.alias,sample]));
 let pending=online.refresh();current=destination;
 release({ok:true,json:async()=>({alias:'accepted-origin',nearby:[]})});await pending;
 assert.deepEqual(good,[['accepted-origin',origin]],'late old response still identifies the old request');
 pending=online.refresh();
 assert.deepEqual(calls.at(-1)[1],{room:destination.room});
 release({ok:false});await pending;
 assert.equal(good.length,1,'unaccepted presence has no callback');
 pending=online.refresh();
 release({ok:true,json:async()=>({alias:'accepted-destination',nearby:[]})});await pending;
 assert.equal(good[1][1][marker].local,true);
 assert.equal(good[1][1],destination);
});
