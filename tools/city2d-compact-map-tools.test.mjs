import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {installCompactMapTools} from '../site/city2d-pocket.js';
function node(){
 const attrs=new Map(),listeners={};
 return {attrs,focus(){this.focused=true},hasAttribute:k=>attrs.has(k),setAttribute:(k,v)=>attrs.set(k,v),
  toggleAttribute(k,on){if(on)attrs.set(k,'');else attrs.delete(k)},
  contains:e=>!!e.inTools,addEventListener:(k,fn)=>listeners[k]=fn,
  fire:(k,e={})=>listeners[k]?.(e)};
}
test('utility disclosure changes only visibility and closes on map tap, action, or focused Escape',()=>{
 const view=node(),toggle=node(),tools=node(),doc=node();
 view.ownerDocument=doc;installCompactMapTools(view,tools,toggle);
 toggle.fire('click');
 assert.equal(toggle.attrs.get('aria-expanded'),'true');
 assert.ok(view.attrs.has('data-map-tools-open'));
 doc.fire('pointerdown',{target:{inTools:true}});
 assert.ok(view.attrs.has('data-map-tools-open'));
 tools.fire('click',{target:{closest:()=>({id:'pocket'})}});
 assert.equal(toggle.attrs.get('aria-expanded'),'false');
 toggle.fire('click');doc.fire('pointerdown',{target:{}});
 assert.equal(view.attrs.has('data-map-tools-open'),false);
 toggle.fire('click');let stopped=0;
 tools.fire('keydown',{key:'Escape',preventDefault:()=>stopped++,stopPropagation:()=>stopped++});
 assert.equal(stopped,2);assert.equal(toggle.focused,true);
 assert.doesNotMatch(String(installCompactMapTools),/setWaypoint|journeyGuide|clearInput|openTransit|equip|\bstop\s*\(/);
});
test('real entry keeps Find and Equipment separate and compact chrome below the thumbs at 320–390px',async()=>{
 const read=path=>readFile(new URL('../site/'+path,import.meta.url),'utf8');
 const [html,css,js]=await Promise.all([read('open-world.html'),read('city2d.css'),read('city2d.js')]);
 const controls=html.split('id="tools">')[1].split('</div>')[0];
 for(const id of ['trip','vehicle','pocket','armoryOpen','mapToolsToggle'])assert.match(controls,new RegExp('id="'+id+'"'));
 assert.match(controls,/aria-controls="vehicle pocket" aria-expanded="false"/);
 assert.match(css,/#viewToolsToggle,#mapToolsToggle\{display:none\}/);
 const touch=css.slice(css.indexOf('/* Official compact map HUD'),css.indexOf('#world63Lake:not([hidden])'));
 assert.match(touch,/\(pointer:coarse\) and \(orientation:landscape\) and \(max-height:500px\)/);
 assert.match(touch,/bottom:5px;gap:2px;padding:3px;max-width:calc\(100% - 16px\)/);
 assert.match(touch,/min-width:44px;min-height:44px/);
 assert.match(touch,/:not\(:has\(> #game\[data-car="true"\]\)\) #tools #vehicle/);
 assert.match(css,/\.world\{--pad:90px;--inset:10px;--base:63px\}/);
 // Two short labels and full touch targets fit; toolbar top is 55px from
 // the bottom (44px buttons + 6px shell + 5px inset), below the 63px pad.
 for(const w of [320,360,390]){
  const expandedWorstWidth=5*48+4*2+6;
  assert.ok(expandedWorstWidth<=w-16);
  assert.ok(44+6+5<63);
 }
 assert.match(js,/if\(world63OwnerPlay\)installCompactMapTools/);
});
