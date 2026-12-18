// node --experimental-vm-modules --test tools/r134-rail-station-check-pending.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

process.env.CITY_NATIONAL='1';
const read=n=>readFileSync(new URL('../site/'+n,import.meta.url),'utf8');
const modules=new Map();
function module(n){if(!modules.has(n))modules.set(n,new vm.SourceTextModule(read(n),{identifier:n}));
 return modules.get(n)}
async function load(n){const m=module(n);if(m.status==='unlinked')await m.link(p=>module(p.replace(/^\.\//,'').split('?')[0]));
 if(m.status==='linked')await m.evaluate();return m.namespace}
const {transport,stops}=await load('city2d-transit.js');
const {ordinaryRailGate,terminals}=await load('city2d-hubs.js');
const city=read('city2d.js');
const gateStart=city.indexOf('function arrivedAtTransitPlatform('),gateEnd=city.indexOf('const journeyHud=',gateStart);
assert.ok(gateStart>=0&&gateEnd>gateStart);
const {blockKey}=await load('city2d-grid.js');
const {originY}=await load('city2d-region.js');
const actualStation=terminals.find(s=>s.name==='喜乐西站');
const here='metro-'+blockKey(actualStation.i,actualStation.j);
assert.ok(actualStation);assert.equal(ordinaryRailGate.x,420);assert.equal(ordinaryRailGate.y,305);
const atPlatform=new Function('transitPlatformPoint','here','near','inMetro',
 'const cycleRide=false,silverRide=false,car=false,cab=false,passage=false,bridgeRide=false,inDetention=()=>false;'+
 city.slice(gateStart,gateEnd)+';return arrivedAtTransitPlatform')((station,mode)=>station.name===actualStation.name?
 {id:here,checkpoint:mode==='普通铁路'?'ordinaryRail':'service',x:ordinaryRailGate.x,y:ordinaryRailGate.y}:null,()=>here,()=> 'ordinaryRail',()=>true);
test('a delayed K102 station check cannot switch route or discard the original platform panel',async()=>{
 let session;
 class Node{
  constructor(tag){this.tagName=tag;this.ownerDocument=session;this.children=[];this.style={};this.dataset={};
   this.events={};this.open=false;this.classList={add(){},remove(){}};this.textContent='';}
  append(...children){for(const c of children){this.children.push(c);if(c&&typeof c==='object')c.parentElement=this}}
  replaceChildren(...children){this.children=[];this.append(...children)}
  items(){return [this,...this.children.flatMap(c=>typeof c==='object'?c.items():[])]}
  querySelector(selector){const bits=selector.split(' ');if(bits.length>1)return this.querySelector(bits[0])?.querySelector(bits[1]);
   return this.items().slice(1).find(n=>n.tagName===selector)??null}
  addEventListener(type,fn){(this.events[type]??=[]).push(fn)}
  setAttribute(){}
  toggleAttribute(){}
  showModal(){this.open=true}
  close(value=''){this.open=false;this.returnValue=value;this.onclose?.()}
  submit(){let block=false;this.events.submit?.forEach(fn=>fn({preventDefault(){block=true}}));if(!block)this.parentElement.close();
   return block}
 }
 const ids={};
 session={createElement:t=>new Node(t),getElementById:id=>ids[id],addEventListener(){},querySelector(){return null}};
 session.body=new Node('body');
 for(const [id,tag] of [['transport','dialog'],['game','canvas'],['routeCard','aside']])ids[id]=new Node(tag);
 const view=new Node('main');view.append(ids.game);session.body.append(view,ids.transport,ids.routeCard);
 ids.transport.append(...['section','canvas','h2','nav','form'].map(t=>new Node(t)));
 ids.transport.querySelector('form').append(new Node('button'));
 const old={document:globalThis.document,requestAnimationFrame:globalThis.requestAnimationFrame,cancelAnimationFrame:globalThis.cancelAnimationFrame};
 Object.assign(globalThis,{document:session,requestAnimationFrame:()=>1,cancelAnimationFrame:()=>{}});
 try{
  let result,starts=0,calls=[];
  const pending=new Promise(resolve=>{result=resolve});
  const open=transport({enforcePlatforms:true,formalVehicles:true,streetBus:{serves:()=>false,services:()=>[]},
   canDepart:()=>true,position:()=>[actualStation.i*840+420,originY(actualStation.j)+320],clock:()=>20000,
   garage:()=>({selected:0,paint:0}),atTransitStop:atPlatform,railLife:a=>{calls.push(a);return pending},
   passenger(){starts++;return ()=>{}},canChallenge:()=>false});
  const dialog=ids.transport,form=dialog.querySelector('form'),panel=dialog.querySelector('section');
  const button=s=>panel.items().find(n=>n.tagName==='button'&&n.textContent===s);
  const has=s=>panel.items().some(n=>n.textContent.includes(s));
  assert.ok(open(stops.get('喜乐西站'),'普通铁路'));
  const finderG101=button('G101 → 云埠东站');
  assert.ok(finderG101);assert.ok(button('上车出发'));
  button('上车出发').onclick();
  await Promise.resolve();
  assert.deepEqual(calls,[{op:'board',line:'K102',from:'喜乐西站',to:'松泽湖站'}]);
  finderG101.onclick();open.refreshPhysicalServices(); // The real foreground station refresh must not replan.
  const stayed=has('K102　喜乐西站 → 松泽湖站'),switched=has('G101　喜乐西站 → 云埠东站');
  const blockedX=form.submit(),stillOpen=dialog.open;
  const reopened=open(stops.get('喜乐西站'),'高铁');
  assert.deepEqual({stayed,switched,blockedX,stillOpen,reopened},
   {stayed:true,switched:false,blockedX:true,stillOpen:true,reopened:false},
   'keep the original station selection through refresh, plain station X and pending re-open');
  assert.equal(calls.length,1);
  result({error:'同步暂不可用，请稍后重试'});
  await new Promise(resolve=>setImmediate(resolve));
  assert.ok(has('K102　喜乐西站 → 松泽湖站'));
  assert.ok(has('同步暂不可用'));
  assert.equal(starts,0,'a failed authorization must not enter a carriage');
  assert.equal(form.submit(),false,'normal X restored after verification completes');
  assert.equal(dialog.open,false);
  assert.equal(open(stops.get('喜乐西站'),'普通铁路'),true,'same hall can continue normally');
 }finally{Object.assign(globalThis,old)}
});
