import test from 'node:test';
import assert from 'node:assert/strict';
import {stickGeometry,stickFromDelta,installStickViewportSync} from '../site/city2d-map-hud.js';

test('不同半径摇杆从死区零速连续过渡，满幅保持方向，小于死区的隐藏摇杆不能移动',()=>{
 for(const size of [72,96,106,168]){
  const g=stickGeometry(size);
  const vector=d=>stickFromDelta(d*.6,d*.8,g);
  const speed=d=>Math.hypot(vector(d).x,vector(d).y);
  assert.equal(speed(g.deadzone-.01),0);
  assert.ok(speed(g.deadzone+.01)<.001);
  assert.ok(Math.abs(speed((g.maxTravel+g.deadzone)/2)-.5)<1e-8);
  for(const d of [g.maxTravel,2*g.maxTravel]){
   const point=vector(d);
   assert.ok(Math.abs(point.x-.6)<1e-8&&Math.abs(point.y-.8)<1e-8);
   assert.ok(Math.abs(Math.hypot(point.knobX,point.knobY)-g.visualTravel)<1e-8)
  }
 }
 assert.equal(stickFromDelta(30,0,stickGeometry(0)).x,0);
});

test('横竖屏切换通知触点复核，横屏三行状态避开摇杆与耐力，竖屏恢复原布局',()=>{
 let writes=0,cancels=0;
 const events={};
 const el=rect=>{
  const props=new Map();
  return {dataset:{},rect,getBoundingClientRect:()=>({...rect,right:rect.left+rect.width}),
   style:{getPropertyValue:k=>props.get(k)||'',setProperty(k,v){writes++;props.set(k,v)},removeProperty(k){writes++;props.delete(k)}}}
 };
 const world=el({left:8,top:52,width:374,height:678});
 const stick=el({left:18,top:599,width:72,height:72});
 const panel=el({width:193,height:52}),breath=el({width:155,height:42});
 world.querySelector=id=>id==='#world63Condition'?panel:breath;
 const win={addEventListener:(key,fn)=>events[key]=fn};
 let last=stick.rect.top;
 const control=installStickViewportSync({world,stick,doc:{},win,afterSync:()=>{if(last!==stick.rect.top)cancels++;last=stick.rect.top}});
 const writeCount=writes;
 for(let i=0;i<30;i++)control.sync();
 assert.equal(writes,writeCount);
 const pos=(el,k)=>parseFloat(el.style.getPropertyValue(k));
 for(const [width,height] of [[828,274],[624,204]]){
  Object.assign(world.rect,{width,height});
  stick.rect.top=world.rect.top+height-135;
  events.resize();
  assert.ok(pos(panel,'--short-vital-top')+panel.rect.height<stick.rect.top-world.rect.top||
   pos(panel,'left')>stick.rect.left+stick.rect.width-world.rect.left);
  assert.ok(pos(panel,'left')+panel.rect.width<pos(breath,'left'));
  assert.ok(pos(breath,'left')+breath.rect.width<width);
  events.resize();
 }
 Object.assign(world.rect,{width:828,height:274});
 panel.rect.top=world.rect.top+102;
 stick.rect.top=world.rect.top+130;
 events.resize();
 assert.ok(pos(panel,'left')>stick.rect.left+stick.rect.width-world.rect.left);
 assert.equal(pos(breath,'top'),102);
 Object.assign(world.rect,{width:374,height:678});
 stick.rect.top=599;events.resize();
 assert.equal(cancels,4);
 assert.equal(panel.style.getPropertyValue('--short-vital-top'),'');
 assert.equal(breath.style.getPropertyValue('left'),'');
});
