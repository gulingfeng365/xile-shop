// Run: node tools/test-city2d-finder-bulk-ferry.mjs
// Runs the actual Finder install closures. The DOM and ferry's availability are
// controlled; this does not open a website, select a destination or travel.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const map=read('../site/city2d.js'),search=read('../site/city2d-destination-search.js');
const extract=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i);return s.slice(i,j)};
const mountCode=extract(map,"  const filters=document.createElement('fieldset');filters.id='publicModeFilters';","  const stationsOnly=");
const bulk=extract(search,'function bulkTransitModes','// Civic and work shortcuts');
const mount=new Function('runtime',bulk+`
 const {document,button,publicTripModes,coastScope,coastService,society}=runtime;
 let refreshPublicCoastMode;
 `+mountCode+`
 refreshAllModes();
 return {filters,all,ferryChoice,refreshPublicCoastMode,enabledModes};`);
function setup(){
 class Element {
  constructor(tag){this.tag=tag;this.children=[];this.attributes={};this.parent=null;}
  append(...children){for(const child of children){if(typeof child!=='string')child.parent=this;this.children.push(child);}}
  remove(){const p=this.parent;if(p)p.children=p.children.filter(c=>c!==this);this.parent=null;}
  contains(child){return this.children.includes(child);}
  setAttribute(key,value){this.attributes[key]=value;}
  querySelectorAll(query){assert.equal(query,'input[value]:enabled');return this.children.flatMap(x=>
    x.children?.filter(input=>input.tag==='input'&&input.value&&!input.disabled)??[]);}
 }
 let ready=false;
 const view=mount({
  document:{createElement:n=>new Element(n)},
  button:(_,act)=>Object.assign(new Element('button'),{onclick:act}),
  publicTripModes:['公交','地铁','高铁','普通铁路','出租车','大巴'],
  coastScope:()=>ready?'tested-coast':null,
  society:{live:()=>ready,trafficTime:()=>71400},
  coastService:{at:t=>ready&&t===71400?{id:'fixture-boat'}:null}
 });
 return {...view,setReady:value=>{ready=value;view.refreshPublicCoastMode();},
  active:()=>view.enabledModes().filter(m=>m.checked).map(m=>m.value)};
}
const r=setup();
r.setReady(true);
assert.deepEqual(r.active(),['公交','地铁','渡轮']);
r.all.onclick();assert.deepEqual(r.active(),[]);
r.all.onclick();assert.deepEqual(r.active(),['公交','地铁','渡轮']);
r.ferryChoice.checked=false;r.ferryChoice.onchange();
r.setReady(false);r.setReady(true);
assert.deepEqual(r.active(),['公交','地铁'],'a manually excluded service stays excluded');
r.setReady(false);
r.enabledModes()[0].checked=false;r.enabledModes()[0].onchange();
r.all.onclick();assert.deepEqual(r.active(),['公交','地铁'],'bulk select touches currently visible choices');
r.setReady(true);assert.deepEqual(r.active(),['公交','地铁'],'bulk select while hidden does not opt an excluded ferry back in');
const closed=setup();
assert.deepEqual(closed.active(),['公交','地铁']);
closed.all.onclick();
assert.deepEqual(closed.active(),[]);
closed.setReady(true);
assert.deepEqual(closed.active(),[],'late ferry must not undo clear-all');
assert.equal(closed.all.attributes['aria-pressed'],'false');
closed.all.onclick();assert.deepEqual(closed.active(),['公交','地铁','渡轮']);
closed.setReady(false);
closed.all.onclick();
closed.setReady(true);
assert.deepEqual(closed.active(),[],'a formerly on ferry also stays off after clearing again while unavailable');
console.log('Finder bulk modes: all, zero, manual exclusion, detached/reappearing ferry; no route initiated');
