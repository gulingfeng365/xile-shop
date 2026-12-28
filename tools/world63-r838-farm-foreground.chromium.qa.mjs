import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
export async function checkFarmWake(oldSlot,newSlot){
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN,args:['--no-sandbox']});
 try{
  for (const [label,slot] of [['old',oldSlot],['new',newSlot]]) {
   for (const variant of ['wake-preflight-failure','wake-preflight-success','normal','wake-pending-post','wake-success-painted','closed','changed-role','still-hidden','normal-harvest','wake-harvest']){
    const page=await browser.newPage();
    await page.setContent('<meta charset="utf-8"><dialog open><div id="body"></div></dialog>');
    await page.addScriptTag({content:'const _farmTowns=["喜乐城"],_farmAddress=(c,i)=>({c,i});'+slot+';globalThis.panel=_farm63panel;'});
    const value=await page.evaluate(async variant=>{
     let hidden=false,role=true,open=true,reads=0,blocked=0,posts=0,payloads=[],foot=false,waiting=false,resolvePre,resolvePOST,finished=false;
     Object.defineProperty(document,'hidden',{configurable:true,get:()=>hidden});
     const dialog=document.querySelector('dialog'),body=document.querySelector('#body');
     const scope='same-role',data={me:{cid:'qa',generation:1,farmRevision:7,farmBeds:variant.endsWith('harvest')?{0:{item:'小白菜',city:0,startedAt:0,readyAt:720000,batch:'mature-batch'}}:{},basket:{小白菜:4}},farmAccess:{scope},firms:Array.from({length:11},(_,i)=>i===10?{open:true,stock:4,cash:100}:{}),account:{deposit:60},trafficClock:{worldMs:variant.endsWith('harvest')?720000:1000,rate:50}};
     const el=(p,t,txt)=>{const e=document.createElement(t);e.textContent=txt;p.append(e);return e};
     const button=(p,txt,fn,disabled)=>{const b=el(p,'button',txt);b.disabled=!!disabled;b.onclick=async()=>{await fn();finished=true};return b};
     const card=(a,b)=>{const x=el(body,'section',a);el(x,'p',b);return x};
     const wake=()=>{if(body.querySelector('[data-farm-pending]')){blocked++;return}reads++;body.replaceChildren()};
     const setHidden=v=>{hidden=v;document.dispatchEvent(new Event('visibilitychange'));if(!v)wake()};
     const sync=async cmd=>{if(!cmd){wake();return}posts++;payloads.push(cmd);if(variant.startsWith('wake-pending')||variant==='wake-success-painted')await new Promise(r=>resolvePOST=r);if(variant==='wake-success-painted')body.replaceChildren();return {error:'test response'}};
     const online={confirmedFooting:()=>foot,refresh:()=>new Promise(r=>resolvePre=r)};
     panel({city:0,data,scope,button,card,el,dialog,travel:()=>{},online,sync,current:(snap,key)=>!waiting&&role&&key===scope&&snap.me.farmRevision===7,reading:()=>waiting});
     const plant=[...body.querySelectorAll('button')].find(b=>b.textContent.includes(variant.endsWith('harvest')?'收获小白菜':'用菜篮'));
     const started=plant.onclick();
     await new Promise(r=>setTimeout(r,30));
     const pending=()=>!!body.querySelector('[data-farm-pending]');
     if(!pending())throw new Error('preflight was not held');
     if(['wake-pending-post','wake-success-painted'].includes(variant)){
      foot=true;resolvePre(true);for(let i=0;i<50&&!resolvePOST;i++)await new Promise(r=>setTimeout(r,10));if(!resolvePOST)throw Error('POST not started');
      setHidden(true);setHidden(false);resolvePOST();
     }else{
      if(!variant.startsWith('normal')){setHidden(true);if(variant!=='still-hidden')setHidden(false)}
      if(variant==='closed'){dialog.close();open=false}
      if(variant==='changed-role')role=false;
      foot=['normal','wake-preflight-success','closed','changed-role','normal-harvest','wake-harvest'].includes(variant);resolvePre(foot);
     }
     await started;return {reads,blocked,posts,payloads,finished,pending:pending()};
    },variant);
    await page.close();
    if(label==='old'){
      if(variant==='wake-preflight-failure')assert.deepEqual([value.posts,value.reads,value.blocked],[0,0,1]);
      if(['wake-preflight-success','wake-harvest'].includes(variant))assert.deepEqual([value.posts,value.reads,value.blocked],[1,0,1]);
    } else {
      const expected={ 'wake-preflight-failure':[0,1,1], 'wake-preflight-success':[0,1,1], normal:[1,0,0], 'wake-pending-post':[1,1,1], 'wake-success-painted':[1,0,1],closed:[0,0,1],'changed-role':[0,0,1],'still-hidden':[0,0,0],'normal-harvest':[1,0,0],'wake-harvest':[0,1,1]}[variant];
      assert.deepEqual([value.posts,value.reads,value.blocked],expected,variant);
      if(value.posts&&variant==='normal-harvest')assert.deepEqual(value.payloads[0],{type:'produce',op:'reap',slot:0,item:'小白菜',batch:'mature-batch',city:0,revision:7,scope:'same-role'});
      else if(value.posts)assert.deepEqual(value.payloads[0],{type:'produce',op:'plant',item:'小白菜',slot:0,source:'basket',expected:4,price:0,city:0,revision:7,scope:'same-role'});
    }
    console.log(label,variant,value.posts,value.reads,value.blocked);
   }
  }
 }finally{await browser.close()}
}

import {readFileSync} from 'node:fs';
import {patchFarmForegroundSlot} from './world63-r838-farm-foreground-slot.mjs';
if(process.argv[2]){
 const source=readFileSync(process.argv[2],'utf8');
 const next=patchFarmForegroundSlot(source);
 assert.equal(patchFarmForegroundSlot(next,{reverse:true}),source);
 const extract=s=>{
  const start=s.indexOf('const _farm63panel=');
  const marker='return farmPanel})(_farmTowns,_farmAddress);';
  const end=s.indexOf(marker,start);
  assert.ok(start>=0&&end>start);
  return s.slice(start,end+marker.length);
 };
 await checkFarmWake(extract(source),extract(next));
}
