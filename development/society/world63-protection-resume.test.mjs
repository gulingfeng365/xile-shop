// Run with node --test development/society/world63-protection-resume.test.mjs.
// Exercise the real backpack event wiring. This is not a browser or an official account test.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {runInNewContext} from 'node:vm';

const loadSource=async name=>readFile(new URL('../../site/'+name,import.meta.url),'utf8');
const modules=Object.fromEntries(await Promise.all([
 'city2d-pocket.js','city2d-official-backpack.js','city2d-scene-condition.js'
].map(async name=>['./'+name,await loadSource(name)])));
// Map artwork and civil-job catalogue are outside this fixture. The opened
// bag has no borrowed items, admin privileges, or shop interactions.
modules['./city2d-everyday.js']='export const parcel=()=>{};';
modules['./city2d-jobs.js']='export const counters=[],towns=[],industries=[],cabinetVisit=null,cabinetTool=null,loanItemName=null;';
const dataURL=source=>'data:text/javascript;base64,'+Buffer.from(source).toString('base64');
// Keep the three module bodies intact; only redirect the import locations.
const pocketURL=dataURL(modules['./city2d-pocket.js'].replace(/^import .* from '([^']+)';$/gm,(line,name)=>{
 assert.ok(Object.hasOwn(modules,name),'Unexpected backpack dependency: '+name);
 return line.replace("'"+name+"'","'"+dataURL(modules[name])+"'");
}));

const target=()=>new EventTarget();
class Element extends EventTarget{
 constructor(tag){
  super();this.tag=tag;this.children=[];this.attrs={};this.dataset={};this.style={};
  this.hidden=false;this.open=false;this.textContent='';
 }
 append(...nodes){for(const child of nodes){child.parent=this;this.children.push(child)}}
 after(...nodes){
  const p=this.parent;if(!p)throw Error('fixture node has no parent');
  p.children.splice(p.children.indexOf(this)+1,0,...nodes);
  for(const child of nodes)child.parent=p;
 }
 replaceChildren(...nodes){this.children=[];this.append(...nodes)}
 setAttribute(key,value){this.attrs[key]=String(value)}
 hasAttribute(key){return Object.hasOwn(this.attrs,key)}
 querySelectorAll(selector){
  const direct=selector.startsWith(':scope > ');
  if(direct)selector=selector.slice(9);
  const attr=selector.match(/^\[([^=\]]+)(?:=([^\]]+))?\]$/);
  const matches=e=>attr?Object.hasOwn(e.attrs,attr[1])&&(attr[2]===undefined||e.attrs[attr[1]]===attr[2]):
   selector.startsWith('.')?e.className===selector.slice(1):e.tag===selector;
  const nodes=this.children.filter(matches);
  if(!direct)for(const e of this.children)nodes.push(...e.querySelectorAll(selector));
  return nodes;
 }
 querySelector(selector){return this.querySelectorAll(selector)[0]??null}
 showModal(){this.open=true}
 getContext(){return new Proxy({},{get:()=>()=>({addColorStop(){}})})}
}

const worn=value=>({me:{sceneCondition:{protection:{value,max:12}}}});
const bare=()=>({me:{sceneCondition:{health:{value:100,max:100},shield:{value:30,max:30}}}});
const scopeA='a'.repeat(64),scopeB='b'.repeat(64);
const shelfURL='/api/world/world63/society/official-backpack',nutritionURL='/api/nutrition';

async function fixture(t){
 const ids=Object.fromEntries(['armory','kitGrid','kitLoans','armoryOpen','kitNav','inventory','useItem','carnival','pocket','photo']
  .map(id=>[id,new Element('div')]));
 ids.kitLoans.append(new Element('div'));
 ids.inventory.append(new Element('p'),new Element('section'));
 let state=worn(12),scope=scopeA,reads=0,domainWrites=0;
 const requests=[];
 const document=Object.assign(target(),{hidden:false,getElementById:id=>ids[id],createElement:tag=>new Element(tag)});
 const window=target();
 const fetch=async (path,options={})=>{
  requests.push([path,options.method??'GET']);
  if(path===shelfURL)return Response.json({source:'official-owned-sku',access:'read-only',truncated:false,items:[]});
  if(path===nutritionURL)return Response.json({status:{satiation:100,thirst:100,updatedAt:null},rules:{}});
  throw Error('unexpected network route in worn-protection fixture');
 };
 const discard=[];
 for(const [key,value] of Object.entries({document,window,addEventListener:window.addEventListener.bind(window)})){
  const earlier=Object.getOwnPropertyDescriptor(globalThis,key);
  Object.defineProperty(globalThis,key,{value,writable:true,configurable:true});
  discard.push(()=>{if(earlier)Object.defineProperty(globalThis,key,earlier);else delete globalThis[key]});
 }
 t.after(async()=>{
  // A failing assertion must not interrupt the already queued mock GET reads.
  await new Promise(resolve=>setImmediate(resolve));
  discard.forEach(restore=>restore());
 });
 t.mock.method(globalThis,'fetch',fetch);
 const {pocket}=await import(pocketURL);
 const inventory=pocket(new Element('canvas'),()=>true,()=>{},()=>{},{
  official:true,state:()=>state,officialIdentity:()=>scope,free:()=>true,
  refreshOwnerEquipment:async()=>{reads++},post:async()=>{domainWrites++}
 });
 ids.pocket.onclick();
 const row=ids.inventory.querySelector('[data-worn-protection]');
 assert.ok(row);assert.equal(ids.inventory.open,true);
 const setProjection=(snapshot,identity=scope)=>{state=snapshot;scope=identity};
 return {row,inventory,dialog:ids.inventory,setProjection,readProjection:()=>state,scope:()=>scope,
  saw:(snapshot,identity)=>{setProjection(snapshot,identity);inventory.syncOwnerEquipment()},
  visibility:hidden=>{document.hidden=hidden;document.dispatchEvent(new Event('visibilitychange'))},
  show:persisted=>{window.dispatchEvent(Object.assign(new Event('pageshow'),{persisted}))},
  onlyRead:async min=>{
   await new Promise(resolve=>setImmediate(resolve));
   assert.ok(reads>=min,'foreground asks for a fresh projection');
   assert.equal(domainWrites,0);
   assert.ok(requests.some(([path])=>path===shelfURL));
   assert.ok(requests.every(([path,method])=>[shelfURL,nutritionURL].includes(path)&&method==='GET'));
  }
 };
}
function expectRow(row,value=''){
 assert.equal(row.textContent,value);
 assert.equal(row.hidden,value==='');
}

test('visibility return with an outdated row does not resurrect wear; fresh bare projection stays empty',async t=>{
 const f=await fixture(t);
 expectRow(f.row,'已穿戴防具 · 耐久 12/12');
 f.visibility(true);expectRow(f.row);
 f.visibility(false);f.inventory.syncOwnerEquipment();expectRow(f.row);
 f.saw(bare());expectRow(f.row);
 f.saw(worn(0));expectRow(f.row,'已穿戴防具 · 耐久 0/12 · 已耗尽，不再提供额外护盾');
 await f.onlyRead(2);
});

test('persisted pageshow revalidates an open bag independently; new bare role never inherits old wear',async t=>{
 const f=await fixture(t);
 f.show(false);expectRow(f.row,'已穿戴防具 · 耐久 12/12');
 // Independently drive the persisted event with a still-painted old row.
 // This isolates the handler rather than depending on visibilitychange.
 f.show(true);f.inventory.syncOwnerEquipment();expectRow(f.row);
 f.saw(bare(),scopeB);expectRow(f.row);
 await f.onlyRead(2);
});

function cut(source,start,end){
 const from=source.indexOf(start),to=source.indexOf(end,from+start.length);
 assert.ok(from>=0&&to>from,'Map identity gate changed: '+start.trim());
 return source.slice(from,to);
}

test('confirmed role change clears the open backpack wear row before the map frame locks',async t=>{
 const f=await fixture(t);
 const source=await loadSource('city2d.js'),visualSource=await loadSource('city2d-visual-return.js');
 const {visualReturnMemory,streetReentryStatus}=await import(dataURL(visualSource));
 const visualReturn=visualReturnMemory({storage:()=>({getItem:()=>null}),walkable:()=>true});
 const body=new Element('body'),note=new Element('p'),canvas=new Element('canvas');
 canvas.parentElement=new Element('section');
 const roleGate=cut(source,'function stableStreetView(data){','// Capture the latest physics position');
 const frameGate=cut(source,'function frame(t){',' const manual=streetMovementInput');
 const noop=()=>{};
 const frame=runInNewContext(roleGate+'\n'+frameGate+'\n}\nframe',{
  world63Phone:null,officialHomeBuild:null,officialHomeRead:null,streetReentryStatus,visualReturn,world:{},
  visualScope:null,lastSafeStreet:null,mapEntryPainted:true,
  society:{sceneClockReady:()=>true,visualReturnPending:()=>false,visualReturnScope:f.scope,tradeSnapshot:f.readProjection},
  indoor:()=>false,car:null,cycleRide:null,cab:null,passage:null,bridgeRide:null,silverRide:null,coastRide:null,inCustody:()=>false,
  gear:f.inventory,$:id=>id==='world63LoadingText'?note:null,document:{body},canvas,
  clearInput:noop,path:[],nav:'',benchPosture:{stand:noop},libraryReaderPage:null,last:0,queueMainFrame:noop,
  mapEntryStarted:0
 });
 frame(1);
 expectRow(f.row,'已穿戴防具 · 耐久 12/12');
 assert.equal(visualReturn.locked(),false);
 const fresh=bare();
 f.setProjection(fresh,scopeB); // Fresh authenticated view has landed; no tab or dialog event.
 expectRow(f.row,'已穿戴防具 · 耐久 12/12');
 frame(2);
 assert.equal(visualReturn.locked(),true);
 assert.equal(note.dataset.waiting,'identity-change');
 assert.equal(f.dialog.open,true);
 expectRow(f.row);
 assert.equal(f.readProjection(),fresh);
 assert.deepEqual(fresh,bare());
 await f.onlyRead(1);
});
