import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import test from 'node:test';

const app=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const start=app.indexOf('function phoneWorldPresentation(');
const end=app.indexOf('\nlet closeViewTools=',start);
assert.ok(start>=0&&end>start);
const control=runInNewContext('('+app.slice(start,end)+')');
const callback=app.match(/closeSubview:(\(\)=>\{[\s\S]*?\n   \}),\n   media:/)?.[1];
const bind=(passage,canvas)=>callback?runInNewContext('('+callback+')',{passage,canvas}):undefined;

test('Escape leaves the G102 side window before exiting phone immersive mode',async()=>{
 const attrs=new Map(),inputs=new Map(),modal={open:false},doc={
  fullscreenEnabled:false,fullscreenElement:null,
  querySelector:()=>modal.open?modal:null,addEventListener:(k,fn)=>inputs.set(k,fn)
 };
 const frame={setAttribute:(k,v)=>attrs.set(k,v),removeAttribute:k=>attrs.delete(k)};
 const enter={},leave={focus(){}},returnFocus={focus(){}},media={matches:true,addEventListener(){}};
 const seat={x:455,y:410,side:-1,journey:'same-g102'};
 let returns=0,focus=0;
 const passage={
  windowSide:()=>seat.side,
  window(side){assert.equal(side,0);seat.side=0;returns++;return true}
 };
 const canvas={focus:options=>{assert.equal(options.preventScroll,true);focus++}};
 control({frame,enter,leave,returnFocus,media,doc,notice(){},closeSubview:bind(passage,canvas)});
 await enter.onclick();
 assert.equal(attrs.get('data-map-presentation'),'immersive');
 const escape=(repeat=false)=>{
  const e={key:'Escape',repeat,defaultPrevented:false,propagating:true,
   preventDefault(){this.defaultPrevented=true},stopPropagation(){this.propagating=false}};
  inputs.get('keydown')(e);return e
 };
 modal.open=true;
 assert.equal(escape().defaultPrevented,false,'a modal keeps its Escape handling');
 assert.equal(returns,0);
 modal.open=false;
 const fromWindow=escape();
 assert.equal(returns,1);
 assert.equal(fromWindow.propagating,false);
 assert.equal(focus,1);
 assert.equal(attrs.get('data-map-presentation'),'immersive');
 assert.deepEqual(seat,{x:455,y:410,side:0,journey:'same-g102'});
 assert.equal(escape(true).propagating,false,'holding the key must not then leave the map');
 assert.equal(attrs.get('data-map-presentation'),'immersive');
 escape();
 assert.equal(attrs.has('data-map-presentation'),false,'a second intentional Escape leaves immersive mode');
});
