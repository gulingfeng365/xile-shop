import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

const phone=readFileSync(new URL('../site/phone.js',import.meta.url),'utf8');
const mapPocket=readFileSync(new URL('../site/city2d-pocket.js',import.meta.url),'utf8');
const launchURL='https://xile-phone-ui.invalid';
const mapDialer=mapPocket.match(/const telecom=node\('a'[^,\n]*,\s*'[^']*',\{href:('\/phone\?app=calls')/)?.[1];
assert.equal(mapDialer,"'/phone?app=calls'",'use the real map phone link, not a replacement route');

function fixture(path){
 const tasks=[],posts=[],frames=[],requested=[],mic=[],nav=[];
 const nodes=new Map(),frameNodes=new Map();
 class Element {
  constructor(tag,id=''){
   this.tag=tag;this.id=id;this.attrs={};this.handlers={};this.children=[];
   this.hidden=true;this.value='';this.textContent='';this.scrolls=0;this.events=[];
  }
  getAttribute(name){return this.attrs[name]??null}
  setAttribute(name,value){this.attrs[name]=String(value);if(this.tag==='iframe'&&name==='src')frames.push(this)}
  addEventListener(name,handler){(this.handlers[name]??=[]).push(handler)}
  emit(name,value={}){this.events.push(name);for(const f of this.handlers[name]??[])f(value)}
  dispatchEvent(event){this.emit(event.type,event)}
  querySelector(){return this.firstChild??=new Element('child')}
  append(...children){this.children.push(...children)}
  replaceChildren(...children){this.children=[...children]}
  focus(){}
  closest(){return null}
  scrollIntoView(){this.scrolls++}
 }
 function get(map,id){
  if(!map.has(id))map.set(id,new Element('fixture-node',id));
  return map.get(id)
 }
 const document={
  getElementById:id=>get(nodes,id),
  querySelectorAll:()=>[],addEventListener(){},
  createElement(tag){
   const e=new Element(tag);
   if(tag==='iframe'){
    e.contentDocument={getElementById:id=>get(frameNodes,id)};
    e.contentWindow={postMessage:(msg,origin)=>posts.push([msg.type,msg.area,origin]),Event:class{constructor(type){this.type=type}}};
   }
   return e
  }
 };
 const window={setInterval(){return 1},clearInterval(){},setTimeout(f){tasks.push(f);return tasks.length},
  clearTimeout(){},addEventListener(){},XileNpcDirectory:{get:()=>({name:'模拟街坊'})}};
 const location=new URL(path,launchURL);location.assign=href=>nav.push(href);
 runInNewContext(phone,{document,window,location,URLSearchParams,navigator:{onLine:true,mediaDevices:{getUserMedia(){
  mic.push(true);throw Error('No microphone permitted in this read-only test')
 }}},localStorage:{getItem:()=>null,setItem(){throw Error('Unexpected local write')}},
  fetch(...args){requested.push(args);throw Error('No network permitted in this fixture')}},
  {filename:'site/phone.js'});
 const frame=frames[0];if(frame)frame.emit('load');
 const visible=id=>get(nodes,`phone-${id}-view`).hidden===false;
 const field=id=>get(frameNodes,'telecom-'+id);
 function readOnly(){
  assert.deepEqual(requested,[],'launcher has no network writes or telephone API calls');
  assert.deepEqual(mic,[],'launcher does not open the microphone');
  assert.deepEqual(nav,[],'launcher never navigates to a call URI or external service');
 }
 return {visible,field,frames,posts,readOnly, fallback:()=>get(nodes,'phone-telecom-fallback').href};
}
function check(f,area,recipient=''){
 assert.equal(f.visible('telecom'),true);
 assert.equal(f.visible('home'),false);
 assert.equal(f.frames.length,1);
 assert.equal(f.frames[0].attrs.src,'/telecom?embed=phone#handset');
 assert.deepEqual(f.posts,[['xile-phone-telecom-area',area,launchURL]]);
 assert.equal(f.field('dial-to').value,recipient);
 assert.equal(f.field('sms-to').value,recipient);
 assert.equal(f.fallback(),area==='calls'?'/telecom#telecom-calls-title':'/telecom#telecom-messaging-title');
 f.readOnly()
}
test('ordinary map phone opens the dialer without a selected NPC, no call',()=>{
 check(fixture(mapDialer.slice(1,-1)),'calls');
});
test('SMS direct link without NPC opens an empty draft, no delivery',()=>{
 check(fixture('/phone?app=sms'),'messages');
});
test('existing NPC link still selects the same authorized handset view and only prefills',()=>{
 check(fixture('/phone?app=calls&npc=NPC-042'),'calls','NPC-042');
});
test('unrecognized phone app still shows the original home and mounts no telecom iframe',()=>{
 const f=fixture('/phone?app=unknown&npc=NPC-042');
 assert.equal(f.visible('home'),true);
 assert.equal(f.visible('telecom'),false);
 assert.equal(f.frames.length,0);
 assert.deepEqual(f.posts,[]);
 f.readOnly()
});
test('malformed recipient query is not treated as a legal game number or automatically dialed',()=>{
 check(fixture('/phone?app=calls&npc=not-a-game-contact'),'calls');
});
