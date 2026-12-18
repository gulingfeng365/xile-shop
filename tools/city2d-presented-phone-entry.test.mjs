import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const from=(path)=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const [map,style,builder]=globalThis.__xilePresentedPhone??['site/city2d.js','site/city2d.css','tools/build-city2d-worker.py'].map(from);
const hook=map.match(/function retainPresentedWorldPhone\([\s\S]*?(?=\nlet closeViewTools)/)?.[0]??'';
const mount=hook?new Function('MutationObserver',hook+'\nreturn retainPresentedWorldPhone;'):()=>()=>{};
function el(name){
 const node={name,children:[],parentNode:null,attrs:new Set(),
  hasAttribute(k){return this.attrs.has(k)},
  append(e){this.insertBefore(e,null)},
  insertBefore(e,after){
   if(e.parentNode)e.parentNode.children.splice(e.parentNode.children.indexOf(e),1);
   e.parentNode=this;
   const i=after===null?-1:this.children.indexOf(after);
   if(i<0)this.children.push(e);else this.children.splice(i,0,e)
  }
 };
 Object.defineProperty(node,'nextSibling',{get(){return node.parentNode?.children[node.parentNode.children.indexOf(node)+1]??null}});
 return node;
}
function fixture(){
 const header=el('header'),frame=el('frame'),view=el('world'),tools=el('tools'),phone=el('one official phone entry'),npc=el('npc'),brand=el('brand'),detail=el('other fullscreen');
 const handler=()=>{throw Error('the placement must not call the phone handler')};
 phone.onclick=handler;phone.hidden=false;phone.href='/phone';phone.ariaLabel='打开随身手机';
 frame.append(header);frame.append(view);view.append(tools);header.append(brand);header.append(phone);header.append(npc);
 const callbacks={},document={fullscreenElement:null,addEventListener(n,f){callbacks[n]=f}};
 let changed=()=>{},observed=null;
 class Observe {constructor(cb){changed=cb}observe(target,cfg){observed={target,cfg}}}
 mount(Observe)(view,frame,tools,phone,document);
 return {header,frame,view,tools,phone,npc,brand,detail,handler,doc:document,
  fs(x){document.fullscreenElement=x;callbacks.fullscreenchange?.()},present(on){
   if(on)frame.attrs.add('data-map-presentation');else frame.attrs.delete('data-map-presentation');
   changed()
  }, observed:()=>observed};
}
test('the shipped owner template has the phone in the header, hidden by presentation styles',()=>{
 assert.match(builder,/<a id="world63PhoneLink" href="\/phone"[^>]*>/);
 assert.match(style,/\.frame\[data-map-presentation\]\s*>\s*header[\s\S]{0,195}\{display:none\}/);
});
test('native fullscreen on either game surface moves the same phone entry, then restores its exact header order',()=>{
 const f=fixture();
 for(const full of [f.frame,f.view]){
  f.fs(full);assert.equal(f.phone.parentNode,f.tools);assert.equal(f.phone.onclick,f.handler);
  assert.equal(f.phone.href,'/phone');assert.equal(f.phone.ariaLabel,'打开随身手机');
  f.fs(null);assert.deepEqual(f.header.children,[f.brand,f.phone,f.npc]);assert.equal(f.tools.children.length,0)
 }
});
test('phone fullscreen without a native fullscreen API still moves only the same visible entry',()=>{
 const f=fixture();f.present(true);
 assert.deepEqual(f.observed()?.cfg,{attributes:true,attributeFilter:['data-map-presentation']});
 assert.equal(f.phone.parentNode,f.tools);assert.equal(f.tools.children.filter(x=>x===f.phone).length,1);
 f.present(false);assert.deepEqual(f.header.children,[f.brand,f.phone,f.npc]);
});
test('another fullscreen surface and a hidden entry keep the existing prohibition or scope',()=>{
 const f=fixture();f.fs(f.detail);assert.equal(f.phone.parentNode,f.header);
 f.phone.hidden=true;f.fs(f.frame);assert.equal(f.phone.hidden,true);
 f.fs(null);assert.equal(f.phone.parentNode,f.header);assert.equal(f.phone.onclick,f.handler);
});
