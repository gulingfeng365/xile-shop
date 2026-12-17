import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../site/city2d.css',import.meta.url),'utf8');
const controller=src.slice(src.indexOf('function compactDrivingDashboard('),src.indexOf('const drivingDashboard='));
const install=vm.runInNewContext(controller+'\ncompactDrivingDashboard');
function fixture(mobile){
 const listeners={};
 const doc={createElement:()=>new Node(),createComment:()=>new Node(),addEventListener:(e,f)=>listeners[e]=f};
 class Node {
  constructor(){this.children=[];this.attr=new Map();this.parentElement=null;this.hidden=false}
  detach(){if(this.parentElement){const a=this.parentElement.children;a.splice(a.indexOf(this),1)}}
  insert(child,at){child.detach();this.children.splice(at,0,child);child.parentElement=this}
  prepend(child){this.insert(child,0)}
  append(child){this.insert(child,this.children.length)}
  before(child){this.parentElement.insert(child,this.parentElement.children.indexOf(this))}
  after(child){this.parentElement.insert(child,this.parentElement.children.indexOf(this)+1)}
  setAttribute(key,value){this.attr.set(key,value)}
  hasAttribute(key){return this.attr.has(key)}
  toggleAttribute(key,on){on?this.attr.set(key,''):this.attr.delete(key)}
  contains(child){return this===child||this.children.some(c=>c.contains(child))}
  focus(options){doc.activeElement=this;this.focusedWithoutScroll=options?.preventScroll}
 }
 const world=new Node(),play=new Node(),canvas=new Node(),dashboard=new Node(),bearing=new Node(),exit=new Node();
 dashboard.hidden=true;world.append(canvas);world.append(exit);world.append(dashboard);world.append(bearing);
 const controls={};for(const id of ['speedometer','vehiclePlate','reverse','headlamp','rampAssist','parkAssist','operate','horn']){
  controls[id]=new Node();controls[id].id=id;dashboard.append(controls[id]);
 }
 controls.vehiclePlate.textContent='YD-XL-05·00001';
 let signal;
 const media={matches:mobile,addEventListener:(e,f)=>{assert.equal(e,'change');signal=f}};
 const setup=install({world,play,dashboard,reverse:controls.reverse,media,doc});
 return {world,play,dashboard,controls,canvas,bearing,exit,setup,doc,
  readout:world.children.find(n=>n.id==='mapDrivingReadout'),
  toggle:dashboard.children.find(n=>n.id==='dashboardExpand'),
  narrow(matches){media.matches=matches;signal()},
  fullscreen(element){doc.fullscreenElement=element;listeners.fullscreenchange()}};
}
test('320–390px layout keeps the real dashboard outside the map, without duplicating or detaching control handlers',()=>{
 const {world,play,dashboard,controls,exit,bearing,setup,readout,toggle}=fixture(true);
 assert.equal(dashboard.parentElement,play);assert.equal(world.contains(controls.reverse),false);
 assert.equal(world.contains(exit),true);assert.equal(world.contains(bearing),true);
 let toggles=0;controls.reverse.onclick=()=>toggles++;
 dashboard.hidden=false;setup.driving(true);setup.speed('R · 23 km/h');controls.reverse.onclick();
 assert.equal(toggles,1);assert.equal(readout.hidden,false);assert.equal(readout.textContent,'R · 23 km/h');
 assert.equal(controls.vehiclePlate.textContent,'YD-XL-05·00001');assert.equal(dashboard.hasAttribute('data-controls-open'),false);
 toggle.onclick();assert.equal(dashboard.hasAttribute('data-controls-open'),true);
 assert.equal(toggle.attr.get('aria-expanded'),'true');
 for(const control of Object.values(controls))assert.equal(control.parentElement,dashboard);
 dashboard.hidden=true;setup.driving(false);
 assert.equal(readout.hidden,true);assert.equal(dashboard.hasAttribute('data-controls-open'),false);
 assert.match(css,/min-width:44px;min-height:44px;[^\n]*flex-shrink:0/);
 assert.match(css,/#dashboard\[data-compact-dashboard\]:not\(\[data-controls-open\]\) button:not\(:is\(#reverse,#dashboardExpand\)\)/);
 assert.match(css,/main:has\(> \.world\.onHighway\) #play > #dashboard #operate\{display:none!important\}/);
});
test('desktop and phone fullscreen retain the original canvas overlay order and keep focus',()=>{
 const f=fixture(false),{world,play,dashboard,controls,toggle,doc,readout}=f;
 assert.equal(dashboard.parentElement,world);assert.equal(toggle.hidden,true);
 assert.equal(dashboard.hasAttribute('data-compact-dashboard'),false);
 assert.equal(world.children.indexOf(dashboard)<world.children.indexOf(f.bearing),true);
 f.narrow(true);assert.equal(dashboard.parentElement,play);
 f.setup.driving(true);controls.headlamp.focus({});f.fullscreen(world);
 assert.equal(dashboard.parentElement,world);assert.equal(doc.activeElement,controls.headlamp);
 assert.equal(controls.headlamp.focusedWithoutScroll,true);
 assert.equal(readout.hidden,true,'noninteractive speed summary not duplicated in fullscreen');
 assert.equal(toggle.hidden,false);
 f.fullscreen(null);assert.equal(dashboard.parentElement,play);
 toggle.focus({});f.narrow(false);assert.equal(doc.activeElement,controls.reverse);
 assert.equal(dashboard.parentElement,world);assert.equal(world.children.indexOf(dashboard)<world.children.indexOf(f.bearing),true);
 assert.equal(toggle.hidden,true);
 assert.match(src,/\$\('dashboard'\)\.hidden=!on;drivingDashboard\?\.driving\(on\);/);
 assert.match(src,/drivingDashboard\?\.speed[^\n]+\+canvas\.dataset\.speed/);
});
