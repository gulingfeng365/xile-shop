import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../site/city2d.css',import.meta.url),'utf8');
const script=source.slice(source.indexOf("if(world63OwnerPlay){\n const transitDock="),source.indexOf('function federalServices(){'));
function scenario(width,official=true){
 const make=()=>({children:[],append(node){node.parentElement=this;this.children.push(node)},setAttribute(){}});
 const order=make(),world=make(),dock=make(),prompt={focus(opts){this.focusOpts=opts;}},green=make(),focused={};
 green.contains=v=>v===focused;
 world.append(green);
 const main={before(node){this.preceding=node}};
 world.closest=tag=>tag==='main'?main:null;
 const ws={matches:width<=680,addEventListener:(_,cb)=>ws.change=cb};
 const doc={createElement:()=>dock,addEventListener:(_,cb)=>doc.change=cb};
 runInNewContext(script,{world63OwnerPlay:official,worldViewport:world,document:doc,matchMedia:()=>ws,
  federalBoardPrompt:prompt,busHud:green,$:()=>order});
 return {doc,ws,prompt,green,order,world,main,dock};
}
test('390 px and 320 px bus actions share an in-flow dock before the map, without an empty row',()=>{
 for(const width of [390,320]){
  const {main,dock,green,prompt}=scenario(width);
  assert.equal(main.preceding,dock);
  assert.equal(green.parentElement,dock);assert.equal(prompt.parentElement,dock);
 }
 assert.match(css,/#world63TransitDock[^\n]+\{display:none\}/);
 assert.match(css,/#world63TransitDock>#silverBusHud:not\(\[hidden\]\)[\s\S]*?position:static;transform:none/);
 assert.match(css,/#world63TransitDock>#federalBusPrompt:not\(\[hidden\]\)[^\n]+min-height:44px/);
});
test('ordinary wide and legacy layouts unchanged; fullscreen moves controls back and preserves focus',()=>{
 const wide=scenario(1024);assert.equal(wide.green.parentElement,wide.world);assert.equal(wide.prompt.parentElement,wide.order);
 const legacy=scenario(390,false);assert.equal(legacy.green.parentElement,legacy.world);assert.equal(legacy.main.preceding,undefined);
 const narrow=scenario(390); const {doc,prompt,world,order,green,dock,ws}=narrow;
 doc.activeElement=prompt;doc.fullscreenElement=world;doc.change();
 assert.equal(prompt.parentElement,order);assert.equal(green.parentElement,world);assert.equal(prompt.focusOpts.preventScroll,true);
 doc.fullscreenElement=null;doc.change();assert.equal(prompt.parentElement,dock);
 ws.matches=false;ws.change();assert.equal(prompt.parentElement,order);
});
