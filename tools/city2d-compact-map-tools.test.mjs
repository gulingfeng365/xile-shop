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
 assert.doesNotMatch(String(installCompactMapTools),/setWaypoint|journeyGuide|clearInput|openTransit|\.equip\s*\(|\bstop\s*\(/);
});
test('real entry keeps Find and Equipment separate and compact chrome below the thumbs at 320–390px',async()=>{
 const read=path=>readFile(new URL('../site/'+path,import.meta.url),'utf8');
 const [html,css,js]=await Promise.all([read('open-world.html'),read('city2d.css'),read('city2d.js')]);
 const controls=html.split('id="tools">')[1].split('</div>')[0];
 for(const id of ['trip','vehicle','pocket','equipmentShortcut','armoryOpen','mapToolsToggle'])assert.match(controls,new RegExp('id="'+id+'"'));
 assert.match(controls,/aria-controls="pocket" aria-expanded="false"/);
 assert.match(css,/#viewToolsToggle,#mapToolsToggle\{display:none\}/);
 const touch=css.slice(css.indexOf('/* Official compact map HUD'),css.indexOf('#world63Lake:not([hidden])'));
 assert.match(touch,/@media \(max-width:680px\), \(orientation:landscape\) and \(max-height:500px\)/);
 assert.match(touch,/bottom:5px;gap:2px;padding:3px;max-width:calc\(100% - 16px\)/);
 assert.match(touch,/min-width:44px;min-height:44px/);
 assert.doesNotMatch(touch,/#tools #vehicle\{\s*display:none/);
 assert.match(css,/\.world\{--pad:90px;--inset:10px;--base:63px\}/);
 assert.match(css,/#tools:not\(\[hidden\]\)\{[^}]*display:flex[^}]*white-space:nowrap/);
 assert.match(touch,/\.world\[data-map-tools-open\] #tools button\{flex-grow:1\}/);
 assert.doesNotMatch(touch,/\.world\[data-map-tools-open\] #tools:not\(\[hidden\]\)\{[^}]*display:grid/);
 assert.match(touch,/--base:max\(63px,env\(safe-area-inset-bottom,0px\)\)/);
 assert.match(js,/if\(world63OwnerPlay\)installCompactMapTools/);
});

test('after closing the real compact pocket entry, recover lost focus without moving map focus',()=>{
 const view=node(),tools=node(),toggle=node(),inventory=node(),doc=node();
 const pocket={id:'pocket'},map={id:'game'},search={id:'trip'};
 doc.body={id:'body'};view.ownerDocument=doc;
 let visible=true,anotherModal=false,focuses=0;
 toggle.getClientRects=()=>visible?[{width:44}]:[];
 toggle.focus=options=>{assert.deepEqual(options,{preventScroll:true});focuses++;doc.activeElement=toggle};
 doc.querySelector=q=>{assert.equal(q,'dialog:modal');return anotherModal?inventory:null};
 installCompactMapTools(view,tools,toggle,inventory);
 const engage=()=>{
  toggle.fire('click');inventory.open=true;
  tools.fire('click',{target:{closest:()=>pocket}});
  assert.equal(toggle.attrs.get('aria-expanded'),'false');
 };
 const leave=focus=>{
  inventory.open=false;doc.activeElement=focus;inventory.fire('close')
 };
 engage();leave(doc.body);
 assert.equal(doc.activeElement,toggle,'native focus cannot fall back to hidden pocket');
 assert.equal(focuses,1);
 engage();leave(pocket);
 assert.equal(doc.activeElement,toggle);
 engage();leave(search);assert.equal(doc.activeElement,search,'other user focus wins');
 engage();leave(map);assert.equal(doc.activeElement,map,'do not move map focus');
 engage();anotherModal=true;leave(doc.body);assert.equal(doc.activeElement,doc.body);
 anotherModal=false;engage();doc.hidden=true;leave(doc.body);assert.equal(doc.activeElement,doc.body);
 doc.hidden=false;engage();visible=false;leave(doc.body);assert.equal(doc.activeElement,doc.body);
 assert.equal(focuses,2);
 visible=true;leave(doc.body);assert.equal(doc.activeElement,doc.body,'no deferred stale refocus');
});

test('the official toolbar wires the existing inventory without introducing a second Find entry',async()=>{
 const read=path=>readFile(new URL('../site/'+path,import.meta.url),'utf8');
 const [html,app]=await Promise.all([read('open-world.html'),read('city2d.js')]);
 assert.equal((html.match(/id="trip"/g)??[]).length,1);
 assert.equal((html.match(/<dialog id="inventory"/g)??[]).length,1);
 assert.match(app,/installCompactMapTools\(worldViewport,\$\('tools'\),\$\('mapToolsToggle'\),\$\('armory'\)\)/);
 assert.match(app,/\$\('mobility'\)\.hidden=world63OwnerPlay/);
});
