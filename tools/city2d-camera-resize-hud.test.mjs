// Camera HUD and normal map backing-store gate. Synthetic canvases only.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../site/'+p,import.meta.url),'utf8');
const [map,pocket,jobs]=globalThis.__xileMapPhotoResize??[
 'city2d.js','city2d-pocket.js','city2d-jobs.js'
].map(read);
function block(src,a,b){
 const i=src.indexOf(a),j=src.indexOf(b,i+a.length);
 assert.ok(i>=0&&j>i,a);return src.slice(i,j)
}
const readyDecl=map.includes('let photoFrameReady=false;')?block(map,'let photoFrameReady=false;','const clamp='):'';
const resize=block(map,'function resize(){','new ResizeObserver(resize)');
const draw=map.includes('function drawScene(t){')?block(map,'function draw(t){','function drawScene(t){'):'const draw=drawScene;';
const wire=map.match(/^ photoReady:\(\)=>([^,\n]+),$/m)?.[1]??'true';
const model=block(jobs,'export const cabinetTools=','export const loanItemName=');
const cabinetTool=new Function(model.replace(/^export /gm,'')+'\nreturn cabinetTool')();
const maker=new Function('document','canvas','drawScene',[
 'let gear,size,lastPaint;const devicePixelRatio=2;',
 readyDecl,resize,draw,
 'return {resize,draw,ready:()=>'+wire+', attach:k=>gear=k};'
].join('\n'));

function fixture(){
 const noop=()=>{},attrs={};
 const target={dataset:{},style:{},hidden:true,setAttribute:noop,addEventListener:noop,querySelectorAll:()=>[],
  querySelector(s){return s===':scope > p'?intro:s===':scope > form'||s===':scope > h2'?null:this},
  append:noop,after:noop,focus:noop,getContext:()=>new Proxy({}, {get:()=>()=>({addColorStop(){}})}),
  get firstElementChild(){return this}};
 const intro=Object.create(target),pad=Object.create(target);
 pad.setAttribute=(k,v)=>{attrs[k]=v};pad.getAttribute=k=>attrs[k];pad.removeAttribute=k=>{delete attrs[k]};
 const shot={img:{},a:{},shown:0,querySelector(s){return this[s]},showModal(){this.shown++}};
 const doc={hidden:false,addEventListener:noop,getElementById:id=>id==='useItem'?pad:id==='photo'?shot:Object.create(target),createElement:()=>Object.create(target)};
 let w=390,h=844,width=0,height=0,painted=false,broken=false;
 const reads=[];
 const canvas={dataset:{},getBoundingClientRect:()=>({width:w,height:h}),
  set width(v){width=v;painted=false},get width(){return width},
  set height(v){height=v;painted=false},get height(){return height},
  toDataURL(){reads.push(painted?'game':'blank');return 'data:image/png;base64,'+(painted?'cGxheQ==':'Ymxhbms=')}};
 const f=maker(doc,canvas,()=>{if(broken)throw Error('paint aborted');painted=width>0&&height>0;});
 const deps={document:doc,window:{addEventListener:noop},addEventListener:noop,localStorage:{getItem:()=>0},performance:{now:()=>100},
  cabinetTool,setTimeout:noop,createOwnerFootlightMount:()=>noop,bindOwnerDisplayCollection:()=>({clear:noop}),
  bindWornProtection:()=>({clear:noop,suspend:noop}),createOfficialBackpackUse:()=>({}),createOfficialNotebook:()=>({current:()=>false,reset:noop})};
 const make=new Function(...Object.keys(deps),pocket.replace(/^import .*$/gm,'').replace(/^export /gm,'')+'\nreturn pocket;')(...Object.values(deps));
 const camera={firm:11,ticket:3,tool:'camera',packed:false};
 const snapshot={paused:false,me:{carried:camera}};
 const notices=[];
 const gear=make(canvas,()=>true,m=>notices.push(m),noop,{official:true,free:()=>true,state:()=>snapshot,photoReady:f.ready});
 f.attach(gear);
 function hand(item){
  snapshot.me.carried=item;gear.enable(true);gear.reconcile(item)
 }
 return {pad,attrs,reads,shot,notices,hand,gear,
  resize(x=390,y=844){w=x;h=y;f.resize()},draw(){f.draw(1)},broken(on){broken=on},
  press(){pad.onclick({detail:0})},camera};
}
test('changing the backing dimensions suppresses both the ready hint and all PNG exports until a successful draw',()=>{
 const f=fixture();f.resize();f.draw();f.hand(f.camera);f.press();
 assert.deepEqual(f.reads,['game']);
 const photo=f.shot.img.src;
 f.resize(844,390);f.press();
 assert.deepEqual(f.reads,['game'],'the cleared canvas is not exported');
 assert.equal(f.shot.img.src,photo);assert.equal(f.pad.textContent,'等待');assert.equal(f.attrs['aria-disabled'],'true');
 f.broken(true);assert.throws(()=>f.draw(),/paint aborted/);f.press();
 assert.deepEqual(f.reads,['game']);
 f.broken(false);f.draw();assert.deepEqual(f.reads,['game'],'painting never takes a photo');
 assert.equal(f.pad.textContent,'拍照');assert.equal(f.attrs['aria-disabled'],undefined);
 f.press();assert.deepEqual(f.reads,['game','game']);assert.equal(f.shot.shown,2);
});
test('a zero-size draw stays unavailable; choosing a different ordinary tool clears only the camera cue',()=>{
 const f=fixture();f.resize(0,0);f.draw();f.hand(f.camera);f.press();
 assert.deepEqual(f.reads,[]);assert.equal(f.attrs['aria-label'],'等待画面重新绘制');
 f.hand({firm:5,ticket:3,tool:'flute',packed:false});
 assert.equal(f.pad.textContent,'吹奏');assert.equal(f.attrs['aria-disabled'],undefined);
 f.press();assert.equal(f.gear.pose().playing,true);assert.deepEqual(f.reads,[]);
 f.hand(null);assert.equal(f.pad.hidden,true);
});
