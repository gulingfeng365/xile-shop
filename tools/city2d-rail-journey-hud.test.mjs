import assert from 'node:assert/strict';
import test from 'node:test';
import {railJourneyHud} from '../site/city2d-transit.js';
import {readFileSync} from 'node:fs';

function element(tag){
 return {tag,attributes:{},children:[],events:{},ownerDocument:{createElement:element},
  setAttribute(k,v){this.attributes[k]=v},addEventListener(k,fn){this.events[k]=fn},dispatchEvent(event){this.events[event.type]?.(event)},
  append(...nodes){
   for(const n of nodes){
    if(n.parent)n.parent.children=n.parent.children.filter(old=>old!==n);
    this.children.push(n);n.parent=this
   }
  },
  replaceChildren(...nodes){for(const n of this.children)n.parent=null;this.children=[];this.append(...nodes)},
  focus(opts){this.focused=opts}
 }
}
test('G102 mounts a non-modal map overlay rather than a second route card or control set',()=>{
 const world=element('section'),canvas=element('canvas'),original=element('dialog');
 world.append(canvas);const hud=railJourneyHud(world);
 const panel=element('section'),view=element('button'),alight=element('button');
 let viewCalls=0,exitCalls=0;
 view.onclick=()=>viewCalls++;alight.onclick=()=>exitCalls++;
 panel.append(view,alight);original.append(panel);
 assert.equal(hud.element.hidden,true);
 hud.show(panel,{name:'G102',to:'松泽湖站',remaining:1});
 assert.deepEqual(world.children,[canvas,hud.element]);
 const [bar,tray]=hud.element.children,[number,next,left,toggle]=bar.children;
 assert.deepEqual([number.textContent,next.textContent,left.textContent],['G102','松泽湖站','剩 1 站']);
 assert.equal(toggle.attributes['aria-expanded'],'false');
 assert.equal(toggle.attributes['aria-controls'],tray.id);
 assert.equal(tray.hidden,true);
 assert.equal(hud.element.hidden,false);
 assert.deepEqual(tray.children,[panel]);assert.deepEqual(original.children,[]);
 toggle.onclick();
 assert.equal(tray.hidden,false);
 assert.equal(toggle.attributes['aria-expanded'],'true');
 assert.deepEqual([viewCalls,exitCalls],[0,0]);
 view.onclick();alight.onclick();
 assert.deepEqual([viewCalls,exitCalls],[1,1]);
 let stopped=0;
 hud.element.events.keydown({key:'Escape',preventDefault(){stopped++},stopPropagation(){stopped++}});
 assert.equal(stopped,2);assert.equal(tray.hidden,true);
 assert.deepEqual(toggle.focused,{preventScroll:true});
 hud.hide();original.append(panel);
 assert.equal(hud.element.hidden,true);assert.deepEqual(original.children,[panel]);
 hud.show(panel,{name:'G102',to:'喜乐西站',remaining:2});
 assert.equal(tray.hidden,true);assert.equal(next.textContent,'喜乐西站');assert.equal(left.textContent,'剩 2 站');
});
test('touch layout remains out of the map grid and every expanded control is reachable',()=>{
 const css=readFileSync(new URL('../site/city2d.css',import.meta.url),'utf8');
 assert.match(css,/#trainHud:not\(\[hidden\]\)\{\s*position:absolute/);
 assert.match(css,/\.railJourneyNext\{[^}]*white-space:nowrap;overflow:hidden;text-overflow:ellipsis/);
 assert.match(css,/#trainHud button\{[^}]*min-width:44px;min-height:44px/);
 assert.match(css,/\.railJourneyTray:not\(\[hidden\]\)\{[^}]*max-height:min\(41dvh,215px\)/);
 assert.match(css,/\.railJourneyTray:not\(\[hidden\]\)\{[^}]*overflow:auto;overscroll-behavior:contain/);
 assert.doesNotMatch(css,/#routeCard\.journey[^\n]*#trainHud/);
});

test('narrow train and map option trays cannot overlap or change the underlying controls',()=>{
 const world=element('section'),hud=railJourneyHud(world),panel=element('section');
 let mapTools=false;
 world.addEventListener('rail-options-open',()=>{mapTools=false});
 const openMap=()=>{mapTools=true;world.dispatchEvent(new Event('map-view-tools-open'))};
 hud.show(panel,{name:'G102',to:'松泽湖站',remaining:1});
 const [bar,tray]=hud.element.children,toggle=bar.children.at(-1);
 toggle.onclick();assert.equal(tray.hidden,false);
 openMap();assert.equal(mapTools,true);assert.equal(tray.hidden,true);
 assert.equal(toggle.attributes['aria-expanded'],'false');
 toggle.onclick();assert.equal(mapTools,false);assert.equal(tray.hidden,false);
 assert.deepEqual(tray.children,[panel]);assert.equal(hud.element.hidden,false);
});

test('the actual G102 view switch is first in visual and keyboard order and remains a full touch target',()=>{
 const transit=readFileSync(new URL('../site/city2d-transit.js',import.meta.url),'utf8');
 const map=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const css=readFileSync(new URL('../site/city2d.css',import.meta.url),'utf8');
 assert.match(transit,/if\(formalVehicles&&isG102CabinLeg\(leg\)\)panel.prepend\(view\)/);
 assert.equal([...transit.matchAll(/view.dataset.railCameraToggle/g)].length,1);
 assert.match(css,/#trainHud \[data-rail-camera-toggle\]:first-child\{[^}]*position:sticky;top:0/);
 assert.match(css,/\.railJourneyTray:has\(\[data-rail-camera-toggle\]:first-child\)\{scroll-padding-top:48px\}/);
 assert.match(map,/if\(open\)worldViewport.dispatchEvent\(new Event\('map-view-tools-open'\)\)/);
 assert.match(map,/worldViewport.addEventListener\('rail-options-open',closeViewTools\)/);
});
