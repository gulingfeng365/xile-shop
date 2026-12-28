import test from 'node:test';
import assert from 'node:assert/strict';
import {openDrivePractice} from '../site/city2d-drive-practice.js';

test('practice: partial stick, separate brake, pointer cancellation and shift warning',t=>{
 const nodes=[];
 let render;
 class Node extends EventTarget{
  style={};children=[];open=false;
  constructor(tag){super();this.tag=tag;nodes.push(this)}
  setAttribute(k,v){this[k]=v}
  append(...children){this.children.push(...children)}
  getBoundingClientRect(){return {left:0,top:0,width:120,height:120}}
  getContext(){return new Proxy({createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(['orbit','camera','perspective','scene','world','camera3d'].includes(k)?undefined:()=>{})})}
  setPointerCapture(id){this.captured=id}
  showModal(){this.open=true}
  close(){this.open=false;this.onclose()}
  remove(){}
 }
 const env={document:Object.assign(new EventTarget(),{createElement:tag=>new Node(tag),body:new Node('body')}),window:new EventTarget(),requestAnimationFrame:fn=>{render=fn;return 1},cancelAnimationFrame:()=>{}};
 for(const [key,val] of Object.entries(env)){
  const old=Object.getOwnPropertyDescriptor(globalThis,key);
  Object.defineProperty(globalThis,key,{configurable:true,value:val});
  t.after(()=>{if(old)Object.defineProperty(globalThis,key,old);else delete globalThis[key]})
 }
 openDrivePractice();
 const find=label=>nodes.find(n=>n.textContent===label);
 const stick=nodes.find(n=>n['aria-label']==='练习方向摇杆'),brake=find('刹车');
 const point=(el,type,id,x=60,y=0)=>el.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),{pointerId:id,button:0,clientX:x,clientY:y}));
 const speed=()=>parseInt(nodes.find(n=>n.tag==='strong').textContent.split(' · ')[1],10);
 let now=performance.now();
 function frames(n){for(let i=0;i<n;i++)render(now+=16)}
 frames(1);point(stick,'pointerdown',1,60,60);frames(5);assert.equal(speed(),0);
 point(stick,'pointermove',1,60,42);frames(24);const slow=speed();assert.ok(slow>0);
 point(stick,'pointermove',1);frames(15);assert.ok(speed()>slow);
 find('倒挡').onclick();frames(2);assert.ok(nodes.some(n=>n.textContent?.startsWith('请先刹停')));
 point(stick,'pointercancel',2);assert.ok(find('方向').style.transform);
 point(brake,'pointerdown',2);frames(70);assert.equal(speed(),0);
 point(stick,'lostpointercapture',1);point(brake,'pointerup',2);frames(10);assert.equal(speed(),0);
 point(stick,'pointerdown',3);window.dispatchEvent(new Event('blur'));frames(8);assert.equal(speed(),0);
 assert.equal(find('方向').style.transform,'');find('返回').onclick()
});
