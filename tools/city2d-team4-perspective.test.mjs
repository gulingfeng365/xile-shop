import test from 'node:test';
import assert from 'node:assert/strict';
import {perspectiveView} from '../site/city2d-perspective.js';
import {transitCabinLocation} from '../site/city2d-rail-resume.js';

function scene(initial=0){
 const fills=[],captures=new Set(),rect={width:640,height:320};
 let points=[];
 const brush={
  arc(){},beginPath(){points=[]},lineTo(x,y){points.push([x,y])},
  save(){},restore(){},translate(){},scale(){},
  fill(){fills.push({color:this.fillStyle,points})},closePath(){},stroke(){},
  createLinearGradient(){return {addColorStop(){}}},fillRect(){},setTransform(){}
 };
 const canvas={dataset:{},getContext:()=>brush,getBoundingClientRect:()=>rect,
  setPointerCapture:id=>captures.add(id),hasPointerCapture:id=>captures.has(id),releasePointerCapture:id=>captures.delete(id)};
 const view=perspectiveView(canvas,{initial,figure:()=>{},canSee:()=>true});
 const frame=partial=>{fills.length=0;view.frame({room:'street',x:0,y:0,people:[],props:[],night:false,t:100,
  world:{at:()=>null},...partial});return fills};
 return {canvas,rect,view,captures,frame}
}

test('第一人称四向门面只在实际入口一侧绘制，实测停靠点优先于旧标记',()=>{
 const center=[400,270];
 const stops={N:[400,215],E:[470,270],S:[400,320],W:[330,270]};
 const lot={u:400,v:310,w:120,h:95,footprint:80,variant:1,use:'retail',plotId:'demo'};
 for(const [face,stop] of Object.entries(stops)){
  const tile={key:'street',x:0,y:0,dy:0,lots:[{...lot,facing:'S'}],trees:[],stops:{demo:stop}};
  const world={at:(x,y)=>x===0&&y===0?tile:null};
  const angle=Math.atan2(stop[1]-center[1],stop[0]-center[0]);
  for(const front of [true,false]){
   const distance=front?155:-155;
   const x=center[0]+distance*Math.cos(angle),y=center[1]+distance*Math.sin(angle);
   const {frame,view}=scene(front?angle+Math.PI:angle);
   const count=frame({x,y,world}).filter(q=>q.color==='#407165').length;
   assert.equal(count,Number(front),face+' '+(front?'正面':'背面'));
   view.dispose()
  }
 }
});

test('其他手指离开不抢当前视角，取消、旋转和销毁均释放原触点',()=>{
 const {view,canvas,captures,frame,rect}=scene();
 frame();
 canvas.onpointerdown({button:0,pointerId:3,clientX:20});
 canvas.onpointerdown({button:0,pointerId:4,clientX:60});
 canvas.onlostpointercapture({pointerId:4});
 canvas.onpointermove({pointerId:3,clientX:120});
 assert.ok(Math.abs(view.heading()-.7)<1e-9);
 const yaw=view.heading();
 canvas.onpointercancel({pointerId:3});
 assert.equal(captures.size,0);
 canvas.onpointermove({pointerId:3,clientX:460});
 assert.equal(view.heading(),yaw);
 canvas.onpointerdown({button:0,pointerId:6,clientX:240});
 Object.assign(rect,{width:320,height:640});
 canvas.onpointermove({pointerId:6,clientX:30});
 assert.equal(view.heading(),yaw);assert.equal(captures.size,0);
 frame({t:140});
 assert.equal(captures.size,0);
 canvas.onpointermove({pointerId:6,clientX:300});assert.equal(view.heading(),yaw);
 const original=canvas.setPointerCapture;
 canvas.setPointerCapture=()=>{};
 canvas.onpointerdown({button:0,pointerId:8,clientX:80});
 canvas.onpointermove({pointerId:8,clientX:30});
 assert.equal(view.heading(),yaw);
 canvas.setPointerCapture=original;
 canvas.onpointerdown({button:0,pointerId:7,clientX:40});
 assert.ok(captures.has(7));
 view.dispose();assert.equal(captures.size,0);assert.equal(canvas.onpointercancel,null)
});

test('切换到 G102 时沿用实际座位，恢复页面后首帧没有跨场景步幅抖动',()=>{
 const {frame,view}=scene(Math.PI/2);
 frame({x:-800,y:-300});
 const cabin={room:transitCabinLocation('高铁','G102','喜乐西站','松泽湖站')+':1',x:415,y:88};
 const a=structuredClone(frame({...cabin,t:105}));
 assert.ok(a.some(q=>q.color==='#476b91'));
 assert.ok(!a.some(q=>q.color==='#ab7e54'));
 frame({...cabin,y:94,t:150});
 assert.deepEqual(frame({...cabin,t:1500}),a);
 view.dispose()
});

test('宽屏两侧可见的道具按实际镜头视野绘制',()=>{
 const {rect,view,frame}=scene();
 Object.assign(rect,{width:1024,height:256});
 const seen=[];
 const tile={key:'street',x:0,y:0,dy:0,lots:[],trees:[[100,130,0],[100,220,0]]};
 const fills=frame({world:{at:(x,y)=>x===0&&y===0?tile:null},props:[-130,130,220].map(y=>({x:100,y,draw:()=>seen.push(y)}))});
 assert.deepEqual(seen,[-130,130]);
 assert.equal(fills.filter(q=>q.color==='#849758').length,1);
 view.dispose()
});
