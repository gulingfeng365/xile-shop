import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {
 stickGeometry,stickFromDelta,fullscreenStickPad,isExpandedViewport,
 syncStickViewport,installCompactMapSpace
} from '../site/city2d-map-hud.js';

const css=readFileSync(new URL('../site/city2d.css',import.meta.url),'utf8');
const js=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../site/open-world.html',import.meta.url),'utf8');
const worker=readFileSync(new URL('./build-city2d-worker.py',import.meta.url),'utf8');

function fakeStick(size){
 const props=new Map(),data={};
 return {
  dataset:data,
  style:{setProperty:(k,v)=>props.set(k,v),removeProperty:k=>props.delete(k),get:k=>props.get(k)},
  getBoundingClientRect:()=>({width:size,height:size,left:0,top:0})
 };
}

test('fullscreen joystick pad and drag radius grow versus a small viewport and stay locked to the ring',()=>{
 const small=stickGeometry(72);
 const desktop=stickGeometry(fullscreenStickPad({viewportWidth:1440,viewportHeight:900}));
 const phone=stickGeometry(fullscreenStickPad({viewportWidth:390,viewportHeight:844,compact:true}));
 const landscape=stickGeometry(fullscreenStickPad({viewportWidth:844,viewportHeight:390,compact:true}));
 assert.equal(small.size,72);
 assert.ok(desktop.size>small.size,'desktop fullscreen stick larger than compact 72px');
 assert.ok(desktop.size>=112);
 assert.ok(phone.size>=96);
 assert.ok(landscape.size>=92);
 assert.ok(desktop.radius===desktop.size/2);
 assert.ok(desktop.deadzone>small.deadzone);
 assert.ok(desktop.maxTravel>small.maxTravel);
 assert.ok(desktop.visualTravel>small.visualTravel);
 assert.equal(desktop.maxTravel,desktop.radius*0.6);
 assert.equal(desktop.visualTravel,desktop.radius*0.5);

 const rest=stickFromDelta(desktop.deadzone-0.01,0,desktop);
 assert.deepEqual([rest.x,rest.y,rest.knobX,rest.knobY],[0,0,0,0]);
 const edge=stickFromDelta(desktop.maxTravel,0,desktop);
 assert.equal(edge.x,1);
 assert.equal(edge.knobX,desktop.visualTravel);
 const mid=stickFromDelta(small.maxTravel,0,small);
 assert.equal(mid.knobX,small.visualTravel);
 assert.ok(Math.abs(edge.knobX/desktop.radius-mid.knobX/small.radius)<1e-9,'visual travel stays proportional to the ring');
});

test('JS geometry sync writes the painted stick radius, deadzone and travel onto the control',()=>{
 const world={
  dataset:{},style:{props:new Map(),setProperty(k,v){this.props.set(k,v)},removeProperty(k){this.props.delete(k)}},
  toggleAttribute(){},
  getBoundingClientRect:()=>({width:1280,height:720})
 };
 const stick=fakeStick(72);
 const doc={fullscreenElement:null};
 const frame={hasAttribute:()=>false};
 const compact=syncStickViewport({world,stick,frame,doc,win:{innerWidth:1280,innerHeight:720}});
 assert.equal(compact.expanded,false);
 assert.equal(Number(stick.dataset.radius),36);
 assert.equal(stick.style.get('--stick-visual-travel'),(36*0.5)+'px');

 doc.fullscreenElement=world;
 stick.getBoundingClientRect=()=>({width:Number(world.dataset.stickPad)||72,height:Number(world.dataset.stickPad)||72});
 const full=syncStickViewport({world,stick,frame,doc,win:{innerWidth:1280,innerHeight:720}});
 assert.equal(full.expanded,true);
 assert.ok(full.pad>72);
 assert.equal(Number(stick.dataset.radius),full.pad/2);
 assert.equal(Number(stick.dataset.maxTravel),full.geometry.maxTravel);
 assert.equal(world.style.props.get('--pad'),full.pad+'px');
 assert.equal(isExpandedViewport({doc,world,frame}),true);
 frame.hasAttribute=k=>k==='data-map-presentation';
 doc.fullscreenElement=null;
 assert.equal(isExpandedViewport({doc,world,frame}),true);
});

test('non-fullscreen default collapses verbose keys, keeps civic reachable, and toggles cleanly',()=>{
 const attrs=new Map(),listeners={};
 const main={
  attrs,
  setAttribute:(k,v)=>attrs.set(k,v),
  toggleAttribute(k,on){if(on)attrs.set(k,'');else attrs.delete(k)},
  hasAttribute:k=>attrs.has(k)
 };
 const node=()=>{
  const a=new Map(),ls={};
  return {attrs:a,children:[],dataset:{},
   setAttribute:(k,v)=>a.set(k,v),getAttribute:k=>a.get(k)??null,
   append(...n){this.children.push(...n)},
   contains(e){return e===this||this.children.includes(e)},
   addEventListener:(k,fn)=>ls[k]=fn,fire:(k,e={})=>ls[k]?.(e),
   focus(){this.focused=true}};
 };
 const play=node(),keys=node(),directions=node(),world={dataset:{}};
 const created=[];
 const doc={
  getElementById:()=>null,
  createElement:()=>{const n=node();created.push(n);return n},
  addEventListener:(k,fn)=>listeners[k]=fn,
  querySelector:()=>null
 };
 const hud=installCompactMapSpace({main,directions,play,keys,world,doc});
 assert.equal(main.attrs.get('data-map-space'),'compact');
 assert.equal(main.hasAttribute('data-keys-open'),false);
 assert.equal(hud.keysToggle.attrs.get('aria-expanded'),'false');
 hud.keysToggle.fire('click');
 assert.equal(hud.keysOpen(),true);
 assert.equal(hud.keysToggle.attrs.get('aria-expanded'),'true');
 hud.keysToggle.fire('click');
 assert.equal(hud.keysOpen(),false);
 hud.keysToggle.fire('click');
 listeners.pointerdown({target:{}});
 assert.equal(hud.keysOpen(),false);
 hud.keysToggle.fire('click');
 let prevented=false;
 listeners.keydown({key:'Escape',preventDefault(){prevented=true}});
 assert.equal(prevented,true);
 assert.equal(hud.keysOpen(),false);
 assert.match(html,/id="civic"/);
 assert.match(html,/id="action"/);
 assert.match(html,/id="keys"/);
 assert.match(css,/main\[data-map-space=compact\]:not\(\[data-keys-open\]\)>#keys\{\s*display:none/);
 assert.match(css,/grid-template-areas:"map" "task" "places" "play" "keys"/);
 assert.match(css,/grid-template-rows:minmax\(0,1fr\) auto auto auto auto/);
 assert.match(css,/main:not\(:has\(> #routeCard > :is\(#transport\.aboard\[open\],#roadStop:not\(\[hidden\]\)\)\)\)\{\s*flex:1 1 auto;min-height:0;display:grid;grid-template-columns:minmax\(0,1fr\)/);
});

test('source keeps dialogs, packaged HUD module, fullscreen clamp and live joystick sync',()=>{
 assert.match(js,/from '\.\/city2d-map-hud\.js(?:\?v=[a-zA-Z0-9._-]+)?'/);
 assert.match(js,/readStickGeometry\(stickEl\)/);
 assert.match(js,/stickFromDelta\(dx,dy,geometry\)/);
 assert.match(js,/installStickViewportSync/);
 assert.match(js,/installCompactMapSpace/);
 assert.match(worker,/city2d-map-hud\.js/);
 assert.match(css,/--pad:clamp\(100px,18vmin,168px\)/);
 assert.match(css,/\.world:fullscreen,.frame:fullscreen \.world,.frame\[data-map-presentation\] \.world/);
 assert.match(css,/not\(\[data-view-tools-open\]\) :is\(#zoom,#orbit\)/);
 for(const id of ['travel','inventory','armory','placeNote','society','transport'])
  assert.match(html,new RegExp('<dialog[^>]*id="'+id+'"'));
 assert.match(html,/aria-label="关闭手机"/);
 assert.match(html,/aria-label="关闭背包"/);
 assert.match(css,/dialog:not\(\[open\]\)\{display:none!important\}/);
});
