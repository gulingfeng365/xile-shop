import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

// Exercise the real equipment handlers and main paint decision with a synthetic
// stationary interior and mock drawing surface. No browser or real accounts.
async function replay({map,pocketSource,backpackSource,jobsSource,test}) {
 const noop=()=>{};
 const check=(x,m)=>{if(!x)throw Error(m)};
 const binding='b'.repeat(64);
 const screenArt=new Proxy({fillStyle:'',marks:[],fill(){this.marks.push(this.fillStyle)},createRadialGradient:()=>({addColorStop:noop})},{get:(v,k)=>k in v?v[k]:noop});
 function node(tag){
  const e={tag,children:[],attributes:new Map(),listeners:{},dataset:{},style:{},open:false,hidden:false,disabled:false,isConnected:true,textContent:'',
   append(...rows){this.children.push(...rows);for(const row of rows){row.isConnected=true;row.parent=this}},
   prepend(...rows){this.children.unshift(...rows)},
   replaceChildren(...rows){for(const n of this.children)n.isConnected=false;this.children=[];this.append(...rows)},
   setAttribute(k,v){this.attributes.set(k,v)},getAttribute(k){return this.attributes.get(k)},
   removeAttribute(k){this.attributes.delete(k);if(k==='title')this.title=''},
   addEventListener(k,fn){this.listeners[k]=fn},showModal(){this.open=true},
   close(){if(this.open){this.open=false;this.listeners.close?.()}},
   after(...rows){check(this.parent,'root');this.parent.append(...rows)},remove(){this.parent.children=this.parent.children.filter(n=>n!==this);this.isConnected=false},before:noop,focus:noop,getContext:()=>screenArt};
  Object.defineProperties(e,{firstElementChild:{get:()=>e.children[0]},childElementCount:{get:()=>e.children.length}});
  const matches=(n,s)=>s.startsWith('[')?n.attributes.has(s.slice(1,-1).split('=')[0])&&(s!=='[role=status]'||n.attributes.get('role')==='status')
   :s.startsWith('.')?n.className===s.slice(1):n.tag===s;
  function all(s,root=e){return root.children.flatMap(n=>[...(matches(n,s)?[n]:[]),...all(s,n)])}
  e.querySelector=s=>s.startsWith(':scope > ')?e.children.find(n=>matches(n,s.slice(9)))??null:all(s)[0]??null;
  e.querySelectorAll=s=>all(s);
  return e
 }
 const doc={hidden:false,getElementById:id=>ids.get(id),createElement:node,addEventListener:noop};
 const ids=new Map('armory kitGrid kitLoans armoryOpen kitNav inventory useItem carnival pocket photo'.split(' ').map(k=>[k,node(k)]));
 const inventory=ids.get('inventory');
 const intro=node('p');intro.parent=inventory;inventory.append(intro,node('section'));
 ids.get('kitLoans').append(node('div'));ids.get('useItem').append(node('button'));
 const realTools=jobsSource.match(/export const cabinetTools=[\s\S]*?(?=\nexport const loanItemName=)/)?.[0];
 check(realTools,'real cabinet tool table');
 const cabinetTool=new Function(realTools.replace(/^export /gm,'')+'\nreturn cabinetTool;')();
 const camera={firm:11,ticket:3,packed:false,tool:'camera'};
 const at=1_000;
 let snapshot={me:{carried:test==='camera'?camera:null,history:['已收纳拍立得']},paused:false},commands=[];
 const items=[{id:'notes',name:'旅行笔记本',quantity:1}];
 const fakeFetch=async path=>({status:200,ok:true,json:async()=>path==='/api/nutrition'?{source:'official-nutrition:v1',status:{satiation:100,thirst:100,updatedAt:null},rules:{}}:{source:'official-owned-sku',access:'read-only',truncated:false,items,actorScope:binding}});
 const timers={any:()=>({}),timeout:()=>({})};
 const ctrl=class {signal={};abort(){}};
 const perf={now:()=>at};
 const helpers=new Function('fetch','AbortSignal','AbortController','performance',backpackSource.replace(/^export /gm,'')+
   '\nreturn {fetchOfficialBackpack,mapBackpackRows,readOfficialNutrition,createOfficialBackpackUse,createOfficialNotebook,bindOwnerDisplayCollection,createOwnerFootlightMount};')(fakeFetch,timers,ctrl,perf);
 const scope=Object.keys(helpers);
 const gamePocket=new Function('document','window','addEventListener','performance','AbortSignal','AbortController','bindWornProtection','parcel','counters','towns','industries','cabinetVisit','cabinetTool','loanItemName',...scope,
   pocketSource.replace(/^import .*\n/gm,'').replace(/^export /gm,'')+'\nreturn pocket;')(doc,{addEventListener:noop},noop,perf,timers,ctrl,()=>({update:noop,suspend:noop,clear:noop}),noop,
     Array.from({length:12},()=>['','']),[],[],noop,cabinetTool,q=>cabinetTool(q.tool,q.firm%12)?.name,...scope.map(k=>helpers[k]));
 const canvas=node('canvas');
 const backpack=gamePocket(canvas,()=>true,noop,noop,{
  state:()=>snapshot,free:()=>true,atCounter:()=>false,homeCity:()=>0,official:true,officialIdentity:()=>binding,officialCanConsume:()=>true,notebookAllowed:()=>true,
  post:async command=>{
   commands.push(command);check(command.type==='packObject','camera real stow action');
   snapshot={...snapshot,me:{...snapshot.me,carried:{...camera,packed:command.packed}}};
   backpack.enable(true);backpack.reconcile(snapshot.me.carried);return snapshot
  }
 });
 backpack.enable(true);
 backpack.reconcile(snapshot.me.carried);
 const paintBlock=map.match(/  const paint=\[x,y,phase,dir,[^\n]*\n[^\n]*\n  if\(ownerAk47Pulse[\s\S]*?\n   revealStreetView\(\);\n  \}/)?.[0];
 check(paintBlock,'real main-frame paint scheduler');
 let visible=null,frames=0;
 const draw=t=>{
  screenArt.marks=[];backpack.paint(screenArt,t,25,32,true);
  visible=screenArt.marks.includes('#293934')?'camera':screenArt.marks.includes('#4c7262')?'notebook':null;
  frames++;
 };
 // The closure, not each step, retains the previous frame signature.
 const render=new Function('canvas','paused','draw',`let lastPaint='',lastTick;
 return ({t,view=0})=>{
   const x=25,y=32,phase=0,dir=1,locationId='room-1',nav='',zoom=1,yaw=view,hour=()=>9,lighting=()=>1,cycleRide=null,helper={update(){}},society=null,
    indoor=()=>true,car=false,cab=null,near=()=>null,
    ownerAk47Pulse=false,mapEntryPainted=true,sports={active:()=>false},$=()=>({hidden:true}),active=false,perspective=null,revealStreetView=()=>{};
` +paintBlock+'\n};')(canvas,()=>inventory.open,draw);
 const button=label=>inventory.querySelectorAll('button').find(b=>b.textContent===label);
 const settle=async()=>{for(let k=0;k<16;k++)await Promise.resolve()};
 const open=async()=>{ids.get('pocket').onclick();await settle();check(inventory.open,'backpack remains open')};
 const click=async label=>{const b=button(label);check(b,label+' button found');await b.onclick({currentTarget:b});await settle()};
 if(test==='notebook'){
  await open();await click('拿出旅行笔记本');
  check(canvas.dataset.item==='owned-notebook','verified notebook held');
 }
 render({t:at});check(visible===test,'initial confirmed item paint');
 const beforeOpen=frames;
 await open();render({t:at+16});
 check(visible===test&&frames===beforeOpen,'opening bag does not remove held item or invalidate by itself');
 const beforeStow=frames;
 await click(test==='notebook'?'收起旅行笔记本':'收进背包');
 check(inventory.open&&!canvas.dataset.item,'actual stow clears hand and keeps backpack open');
 if(test==='camera')check(commands.length===1&&snapshot.me.carried.packed,'drawer received one authoritative stow');
 else check(commands.length===0,'notebook stow does not write');
 render({t:at+32});
 const stow={visible,repainted:frames===beforeStow+1};
 render({t:at+40});
 check(!stow.repainted||frames===beforeStow+1,'steady paused frame does not repaint again');
 render({t:at+48,view:1});
 check(visible===null,'angle change must not resurrect a stowed hand');
 inventory.close();await open();render({t:at+64,view:1});
 check(visible===null,'reopened old inventory must not resurrect a stowed hand');
 return stow;
}

const read=path=>readFileSync(path,'utf8');
const inputs={
 map:read('site/city2d.js'),
 pocketSource:read('site/city2d-pocket.js'),
 backpackSource:read('site/city2d-official-backpack.js'),
 jobsSource:read('site/city2d-jobs.js')
};
for(const test of ['camera','notebook']){
 assert.deepEqual(await replay({...inputs,test}),{visible:null,repainted:true},test+' must stop drawing on the next paused frame');
 console.log('OK '+test+': stow clears next frame; turn and reopen do not restore it');
}
