import test from 'node:test';
import assert from 'node:assert/strict';
import {ak47DisplayItem,createOwnerFootlightMount} from '../site/city2d-official-backpack.js';

const scope='a'.repeat(64),ok={source:'owner-ak47-display:v1',scope,remaining:24,
 equipped:true,available:true,replay:false,cue:false};
const tick=()=>new Promise(setImmediate);
function hostTree(){
 const doc={createElement(tag){
  return {tag,ownerDocument:doc,children:[],textContent:'',append(...children){this.children.push(...children)},
   setAttribute(){},replaceChildren(...children){this.children=children}}
 }};
 return doc.createElement('div')
}
function view(options={}){
 const h=hostTree(),fetchLog=[];
 const make=createOwnerFootlightMount({identity:()=>scope,visible:()=>true,onGround:()=>true,sample:async()=>{},
  show:()=>assert.fail('must not consume or play'),notice:()=>{},...options,fetcher:(path,init)=>{
   fetchLog.push({path,init});
   if(init.method==='POST')return Response.json({error:'尚未装备或光效次数已用完。'},{status:409});
   return Response.json(ok)
  }});
 make(h,scope);
 return {h,fetchLog,status:()=>h.children[0].textContent,press:()=>h.children[1].children[0].onclick()};
}
test('the exact existing item shows 子弹 24/24 and the movement cancel notice uses 子弹 without a write',async()=>{
 let ground=true;
 const h=view({onGround:()=>ground,sample:async()=>{ground=false}});
 await tick();
 assert.equal(h.status(),'子弹 24/24 · 已装备');
 assert.equal(ak47DisplayItem.id,'cosmetic-ak47-display-v1');
 assert.equal(h.h.children[1].children[0].textContent,'触发脚下光效');
 h.press();await tick();
 assert.equal(h.status(),'当前位置已经变化，未使用子弹。');
 assert.equal(h.fetchLog.length,1);
});
test('an unchanged backend exhaustion response is rendered as 子弹 in the view',async()=>{
 const h=view();await tick();
 h.press();await tick();
 assert.equal(h.status(),'尚未装备或子弹已用完。');
 assert.equal(h.fetchLog.length,2);
 assert.equal(h.fetchLog[1].init.method,'POST');
 assert.deepEqual(Object.keys(JSON.parse(h.fetchLog[1].init.body)).sort(),['op','requestId','scope']);
});
