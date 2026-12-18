import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const pocket=read('site/city2d-pocket.js');
const society=read('site/city2d-society.js');
const map=read('site/city2d.js');
function part(source,start,end){
 const i=source.indexOf(start),j=source.indexOf(end,i+start.length);
 assert.ok(i>=0&&j>i,'missing source section: '+start);
 return source.slice(i,j)
}
const body=[
 part(pocket,' let ordinaryLoanEpoch=','\n function notice('),
 part(pocket,' function ordinaryLoanStatus()','\n const officialUse='),
 part(pocket,"  document.addEventListener('visibilitychange',()=>{\n   if(document.hidden){clearNotebook();","\n }\n open.onclick="),
 part(pocket,' const ordinaryLoanView={','\n return {paint,release,syncOwnerEquipment,'),
 'return {ordinaryLoanView,renderMapBag};'
].join('\n');
const issued=part(society,'  const issuedLoanView=','\n  try{');
const confirmed=part(society,"   if(world63OwnerPlay&&!command){\n    officialFarm=result.officialFarm","\n   data=result;syncMap");
const issue=Function('world63OwnerPlay','command','ordinaryLoanView','document',issued+'\nreturn issuedLoanView;');
const confirm=Function('world63OwnerPlay','command','ordinaryLoanView','issuedLoanView','result',
 'let officialFarm,visualReturnScope;\n'+confirmed);
const scopeA='a'.repeat(64),scopeB='b'.repeat(64);
const snapshot=(scope,tool,packed)=>({
 visualReturnScope:scope,me:tool?{carried:{firm:1,ticket:'fixture',tool,packed}}:{},paused:true
});
function view(){
 const events={},pageEvents={};
 const document={hidden:false,addEventListener:(name,fn)=>{events[name]=fn}};
 const window={addEventListener:(name,fn)=>{pageEvents[name]=fn}};
 const node=()=>({children:[],replaceChildren(){this.children=[]},get childElementCount(){return this.children.length}});
 const dialog={open:true,querySelector:()=>null};
 const equipment=node();
 let state=snapshot(scopeA,'flute',true),refreshes=0;
 const make=(host,_tag,label)=>{const el=node();el.textContent=label;host.children.push(el);return el;};
 const noop=()=>{};
 const bindings={
  document,window,dialog,equipment,localEnabled:false,state:()=>state,
  syncOwnerEquipment:noop,counts:noop,mapItems:node(),toolsTitle:node(),list:{},
  industries:[],counters:Array(12).fill(true),publicKit:node(),
  useButton:noop,make,mapBackpackRows:()=>[],
  loanItemName:q=>q.tool==='flute'?'陶笛':'拍立得',
  clearNotebook:noop,wornProtection:{suspend:noop},ownerCollection:{clear:noop},
  clearOfficial:()=>equipment.replaceChildren(),refreshShelf:noop,load:null,
  refreshOwnerEquipment:()=>{refreshes++}
 };
 const api=Function(...Object.keys(bindings),body)(...Object.values(bindings));
 const change=hidden=>{document.hidden=hidden;events.visibilitychange()};
 const begin=command=>issue(true,command,api.ordinaryLoanView,document);
 const complete=(stamp,next,command)=>{
  confirm(true,command,api.ordinaryLoanView,stamp,next);
  state=next;api.renderMapBag();
 };
 const label=()=>equipment.children[0]?.textContent;
 api.renderMapBag();
 return {label,change,begin,complete,pageEvents,refreshes:()=>refreshes,state:()=>state}
}
test('foreground ordinary loan does not briefly remount older packed state',()=>{
 const v=view(),old=v.begin();
 assert.match(map,/\},joinWalk,gear\.ordinaryLoanView\);/);
 assert.equal(v.label(),'陶笛 · 已收纳');
 v.change(true);
 const hiddenRead=v.begin();
 assert.equal(v.label(),undefined);
 v.change(false);
 assert.equal(v.refreshes(),1);
 assert.equal(v.label(),'领用物品待核对。');
 v.complete(old,snapshot(scopeA,'flute',true));
 assert.equal(v.label(),'领用物品待核对。');
 v.complete(hiddenRead,snapshot(scopeA,'flute',true));
 assert.equal(v.label(),'领用物品待核对。');
 assert.equal(v.state().me.carried.packed,true);
 v.complete(v.begin(),snapshot(scopeA,'flute',true));
 assert.equal(v.label(),'陶笛 · 已收纳');
});
test('new verified snapshot renders its own ordinary item; writes and missing proof cannot confirm',()=>{
 const v=view();
 v.change(true);v.change(false);
 v.complete(v.begin({type:'pulse'}),snapshot(scopeA,'flute',false),{type:'pulse'});
 assert.equal(v.label(),'领用物品待核对。');
 v.complete(v.begin(),snapshot(null,'flute',true));
 assert.equal(v.label(),'领用物品待核对。');
 v.complete(v.begin(),snapshot(scopeB,'camera',false));
 assert.equal(v.label(),'拍立得 · 手持');
});
test('page-cache restore keeps only a neutral loan label until a visible proof, even without visibilitychange',()=>{
 const v=view(),old=v.begin();
 v.pageEvents.pagehide();
 v.pageEvents.pageshow({persisted:true});
 assert.equal(v.refreshes(),1);
 assert.equal(v.label(),'领用物品待核对。');
 v.complete(old,snapshot(scopeA,'flute',true));
 assert.equal(v.label(),'领用物品待核对。');
 v.complete(v.begin(),snapshot(scopeA,null,false));
 assert.match(v.label(),/当前没有正式领用或拾获/);
});
