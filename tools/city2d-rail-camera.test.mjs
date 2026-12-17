import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {railCameraControls,railwayElapsed,railwayPassage,railMotionProtocol} from '../site/city2d-rail-resume.js';
import {connections,railAxes} from '../site/city2d-hubs.js';
import {trainPosition} from '../site/city2d-alignment.js';
import {consist} from '../site/city2d-terminal.js';
import vm from 'node:vm';

test('reverse G102 external coach camera follows live rail motion without moving the rider',()=>{
 const axis=railAxes.find(it=>it.name==='G102'),from='松泽湖站';
 assert.ok(axis&&from!==axis.from);
 let cabin=true,focus=0,fraction=.23,paint;
 const camera=railCameraControls({
  inside:()=>cabin,setInside:value=>{cabin=value},
  repaint:()=>{paint=trainPosition(axis,from,fraction,focus,consist.pitch)}
 });
 assert.equal(camera.label(),'车外跟车');
 camera.toggle();assert.equal(camera.label(),'回车厢');assert.equal(cabin,false);
 const head=paint;
 camera.follow(()=>{focus=7});
 assert.equal(cabin,false);
 assert.notEqual(paint.at,head.at,'tail camera moves along the train');
 assert.deepEqual([paint.playerX,paint.playerY],[head.playerX,head.playerY],'changing coach view never moves the rider');
 const tail=paint;
 fraction=.54;camera.follow();
 assert.equal(paint.direction,-1);
 assert.ok(paint.at<tail.at,'physical progress follows reverse chainage continuously');
 camera.toggle();assert.equal(cabin,true);
 camera.follow(()=>{focus=0});
 assert.equal(cabin,false,'front/tail/turn controls also leave the aisle');
});
test('the map frame does not leave the exterior for passive gear or an old path',()=>{
 const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const gate=src.split('\n').find(line=>line.includes('if(exterior()&&')&&line.includes('passage.view(true)'));
 assert.ok(gate);
 const tick=new Function('exterior','manual','stickPointer','path','down','gear','armory','passage',gate);
 let cabin=false;
 const gear={pose:()=>({item:'umbrella',playing:false})},inactive={held:()=>false};
 tick(()=>!cabin,false,null,[{x:1,y:1}],new Set(),gear,inactive,{view:value=>{cabin=value}});
 assert.equal(cabin,false);
 tick(()=>!cabin,true,null,[],new Set(),gear,inactive,{view:value=>{cabin=value}});
 assert.equal(cabin,true,'deliberate walking keeps the existing switch to the aisle');
});

test('the production G102 paint callbacks preserve rider coordinates and one authorized train phase between aisle, coach window and exterior',()=>{
 const city=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const transit=readFileSync(new URL('../site/city2d-transit.js',import.meta.url),'utf8');
 const draw=transit.slice(transit.indexOf('const paintRailPosition=()=>{'),transit.indexOf("  reset(line.mode+' · '+line.name);"));
 const setCabinView=city.slice(city.indexOf(' leave.view=inside=>{'),city.indexOf(' leave.view(!',city.indexOf(' leave.view=inside=>{')));
 const line=connections.find(q=>q.name==='G102'),alignment=railAxes.find(q=>q.name==='G102');
 const noOp=()=>{};
 for(const from of line.path){
  const to=line.path.find(q=>q!==from),departMotion=180000;
  const journey=railwayPassage({id:'test-formal-journey',line:line.name,from,to,generation:8,
   motionProtocol:railMotionProtocol,departMotion,arriveMotion:departMotion+line.seconds*1000},line,8);
  assert.ok(journey);
  let frame=null,side=0;
  const leave={windowSide:()=>side,window:()=>{side=0}},canvas={dataset:{}};
  const leg={line,from,to},scope=vm.createContext({leave,leg,line,canvas,x:256,y:94,
   modal:{open:false},clearInput:noOp,resize:noOp,lastPaint:'',
   worldViewport:{classList:{toggle:noOp}},route:{alignment,focus:0,line:line.name},railRatio:null,consist,trainPosition,
   restore:leave,track:data=>{frame=data}
  });
  vm.runInContext(setCabinView+draw+'\nthis.paintRailPosition=paintRailPosition',scope);
  for(const fraction of [.231,.546]){
   scope.railRatio=railwayElapsed(journey,departMotion+Math.round(fraction*line.seconds*1000))/(line.seconds*1000);
   leave.view(true);scope.paintRailPosition();
   const aisle=frame;
   assert.equal(canvas.dataset.cabin,'高铁');
   assert.deepEqual([canvas.dataset.x,canvas.dataset.y],[256,94]);
   assert.equal(aisle.windowPose,null);
   side=-1;scope.paintRailPosition();
   const windowFrame=frame;
   assert.equal(windowFrame.windowPose.at,aisle.at-aisle.direction*consist.pitch);
   assert.deepEqual([windowFrame.windowPose.playerX,windowFrame.windowPose.playerY],[aisle.playerX,aisle.playerY]);
   leave.view(false);scope.route.focus=7;scope.paintRailPosition();
   const outside=frame;
   assert.equal(canvas.dataset.cabin,undefined);
   assert.equal(outside.at,aisle.at-aisle.direction*7*consist.pitch);
   assert.equal(outside.windowPose,null);
   assert.deepEqual([outside.playerX,outside.playerY],[aisle.playerX,aisle.playerY]);
   leave.view(true);scope.route.focus=0;scope.paintRailPosition();
   assert.equal(frame.at,aisle.at);
   assert.deepEqual([canvas.dataset.x,canvas.dataset.y],[256,94]);
   assert.deepEqual([scope.x,scope.y],[256,94]);
  }
 }
});
