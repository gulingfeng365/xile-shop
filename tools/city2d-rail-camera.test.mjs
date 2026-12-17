import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {railCameraControls} from '../site/city2d-rail-resume.js';
import {railAxes} from '../site/city2d-hubs.js';
import {trainPosition} from '../site/city2d-alignment.js';
import {consist} from '../site/city2d-terminal.js';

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
