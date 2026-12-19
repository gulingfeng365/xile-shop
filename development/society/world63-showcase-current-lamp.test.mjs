import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {SourceTextModule} from 'node:vm';

const map=readFileSync(process.env.XILE_SHOWBOX_MAP??new URL('../../site/city2d.js',import.meta.url),'utf8');
const enterprise=readFileSync(process.env.XILE_SHOWBOX_ENTERPRISE??new URL('../../site/city2d-enterprise.js',import.meta.url),'utf8');
const from=enterprise.indexOf('export const sunnyMallId='),
 to=enterprise.indexOf('export function paintSunnyShowcaseLight',from);
assert.ok(from>=0&&to>from);
const {sunnyMallId,sunnyShowcase,sunnyMallFloor,showcaseLight}=await import('data:text/javascript;base64,'+Buffer.from(enterprise.slice(from,to)).toString('base64'));
const mapStart=map.indexOf('const sunnyLight=showcaseLight()'),mapEnd=map.indexOf('function desk(){',mapStart);
assert.ok(mapStart>=0&&mapEnd>mapStart);
const interaction=map.split('\n').find(line=>line.includes("if(k==='mall-showcase'){openSunnyShowcase();return}"));
const autoOff=map.split('\n').find(line=>line.includes('if(sunnyShowcaseLit&&!sunnyLight.current(sunnyContext(80),t))setSunnyShowcaseLit(false);'));
assert.ok(interaction&&autoOff,'original user entry and frame cutoff must be present');

function setup(){
 let now=100,scope='fixture-current',nearby='mall-showcase';
 const mapTarget={x:sunnyShowcase.x,y:sunnyShowcase.y},doc={hidden:false},canvas={dataset:{}};
 const lot={plotId:sunnyMallId,name:'晴日商场',use:'retail'};
 const tells=[],listeners=[];
 const nodes={title:{},body:{},visit:{},rides:{children:[],replaceChildren(...nodes){this.children=nodes},contains(n){return this.children.includes(n)}}};
 const modal={
  open:false,
  showModal(){this.open=true},
  close(){this.open=false;for(const callback of listeners.splice(0))callback()},
  addEventListener(type,fn,options){assert.equal(type,'close');assert.equal(options.once,true);listeners.push(fn)}
 };
 const api=new Function('showcaseLight','sunnyMallFloor','sunnyShowcase','world','society','indoor','here','roomKey','floor','near','walkable','performance','canvas','document','modal','$','button','clearInput','tell','coords',
  'let lastPaint="",x=coords.x,y=coords.y,world63OwnerPlay=true;\n'+map.slice(mapStart,mapEnd)+
  '\nreturn {interact(k){'+interaction+'},frame(t){'+autoOff+'},move(next){x=next},lit(t){return sunnyLight.current(sunnyContext(80),t)}}')(
   showcaseLight,sunnyMallFloor,sunnyShowcase,{venues:new Map([[sunnyMallId,lot]])},
   {visualReturnScope:()=>scope,sessionRejected:()=>!scope,live:()=>!!scope},()=>true,()=>sunnyMallId,()=>sunnyMallId+':1',1,()=>nearby,()=>true,
   {now:()=>now},canvas,doc,modal,id=>nodes[id],(textContent,click)=>({textContent,click}),()=>{},message=>tells.push(message),mapTarget);
 const enter=()=>api.interact('mall-showcase');
 return {enter,button:()=>nodes.rides.children[0],canvas,modal,tells,nodes,
  advance:ms=>{now+=ms},frame:()=>api.frame(now),lit:()=>api.lit(now),
  move:()=>{api.move(sunnyShowcase.x+sunnyShowcase.front+1);nearby='other'},
  changeScope:()=>{scope='fixture-next'},hide:()=>{doc.hidden=true}}
}

function openedLit(){
 const f=setup();f.enter();assert.equal(f.button().textContent,'点亮展柜灯');
 f.button().click();assert.equal(f.modal.open,false);assert.equal(f.canvas.dataset.sunnyShowcase,'lit');
 f.advance(5000);f.enter();assert.equal(f.button().textContent,'关闭展柜灯');
 return f;
}

test('original exhibit controls turn from close to open when its existing frame cutoff expires',()=>{
 const f=openedLit();f.advance(10000);f.frame();
 assert.equal(f.canvas.dataset.sunnyShowcase,undefined);
 assert.equal(f.modal.open,true);assert.equal(f.button().textContent,'点亮展柜灯');
 f.button().click();assert.match(f.tells.at(-1),/点亮/);assert.equal(f.lit(),true);
});

test('a stale close click with no recent animation frame cannot restart an expired lamp',()=>{
 const f=openedLit();f.advance(10000);
 const prior=f.tells.length;
 f.button().click();
 assert.equal(f.lit(),false);assert.equal(f.tells.length,prior);
 assert.equal(f.canvas.dataset.sunnyShowcase,undefined);
 assert.equal(f.modal.open,true);assert.equal(f.button().textContent,'点亮展柜灯');
 f.button().click();assert.equal(f.lit(),true);assert.equal(f.modal.open,false);
});

test('a current close, wrong scope, and outside the original display radius retain their intended behavior',()=>{
 const current=openedLit();current.button().click();
 assert.equal(current.lit(),false);assert.match(current.tells.at(-1),/已关闭/);
 for(const reset of ['changeScope','move','hide']){
  const f=openedLit();f[reset]();const prior=f.tells.length;f.button().click();
  assert.match(f.nodes.body.textContent,/请留在展柜旁/);assert.equal(f.tells.length,prior);
 }
});

test('lighting update does not relabel a later unrelated modal action or revive a removed control',()=>{
 const f=openedLit(),oldControl=f.button();f.modal.close();
 const neighbour={textContent:'查看导览'};f.nodes.rides.replaceChildren(neighbour);f.modal.showModal();
 f.advance(10000);f.frame();assert.equal(neighbour.textContent,'查看导览');
 const prior=f.tells.length;oldControl.click();assert.equal(f.tells.length,prior);
});

test('complete map module parses',()=>assert.doesNotThrow(()=>new SourceTextModule(map)));
