import test from 'node:test';
import assert from 'node:assert/strict';
import {perspectiveView} from '../site/city2d-perspective.js';

function scene(initial=0){
 const fills=[],captures=new Set(),rect={width:640,height:320};
 let points=[];
 const brush={
  beginPath(){points=[]},lineTo(x,y){points.push([x,y])},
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

test('第一人称四向门面只在实际入口一侧绘制，实测停靠点优先于旧标记',t=>{
 const old=Object.getOwnPropertyDescriptor(globalThis,'devicePixelRatio');
 Object.defineProperty(globalThis,'devicePixelRatio',{configurable:true,value:1});
 t.after(()=>old?Object.defineProperty(globalThis,'devicePixelRatio',old):delete globalThis.devicePixelRatio);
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

