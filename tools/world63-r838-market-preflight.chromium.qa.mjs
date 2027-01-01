import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
export async function checkMarketCounter(oldSlot,newSlot,marketCardSource){
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  for(const [label,slot] of [['old',oldSlot],['new',newSlot]]){
   for(const testcase of ['normal','double','two-actions','refresh-failed','footing-lost','hide-resume','different-scope','different-cid','different-generation','city-changed','detached','close-reopen','backpack-reopen','backpack-still-open','busy','cook-no-foot','eat-no-foot','legacy-preview','legacy-stall']){
    const page=await browser.newPage();
    await page.setContent('<meta charset=utf-8><dialog id="society"><p id="notice"></p><div id="body"></div></dialog><dialog id="armory"><button autofocus>背包</button></dialog>');
    const result=await page.evaluate(async({slot,marketCardSource,testcase})=>{
     const dialog=document.querySelector('#society'),notice=document.querySelector('#notice'),body=document.querySelector('#body'),armory=document.querySelector('#armory');
     const el=(host,tag,value='')=>{const e=document.createElement(tag);e.textContent=value;host.append(e);return e};
     const tasks=[],button=(root,label,fn,disabled=false)=>{const b=el(root,'button',label);b.disabled=disabled;b.onclick=()=>{tasks.push(Promise.resolve(fn()))};return b};
     const card=(name,detail)=>{const e=el(body,'article');el(e,'b',name);el(e,'p',detail);return e};
     const row=card('街坊市集','');const marketScope='a'.repeat(64);
     let visualReturnScope=marketScope,city=0,tab=5,hidden=false,busy=false,foot=true;
     let data={paused:false,me:{cid:'cid1',generation:1,energy:70,basket:{苹果:2,南瓜:1}},bazaars:{0:[{index:1,name:'果品摊',item:'苹果',label:'果品',price:6,available:true}]}};
     const me=data.me,world63OwnerPlay=testcase!=='legacy-preview',roleGeneration=result=>result?.me?.generation??result?.life?.generation;
     let refreshCount=0,posts=[],resolveRefresh;
     const preflight=new Promise(r=>resolveRefresh=r);
     const online={refresh:()=>{refreshCount++;return preflight},confirmedFooting:()=>foot};
     const sync=async command=>{posts.push(command);return {me:{...data.me,history:['done']}}};
     Object.defineProperty(document,'hidden',{configurable:true,get:()=>hidden});
     dialog.showModal();
     // Direct eval is scoped to the same actual variable names as the original slot.
     const counter=eval(slot+';counter;');
     const national=true,towns=['喜乐城'],address=(city,sector)=>({city,sector}),cartBay=()=>({}),cartAgent=()=>({}),isMarketFruit=item=>item==='苹果';
     const render=Function('national','towns','address','cartBay','cartAgent','isMarketFruit',marketCardSource.replace('export function marketCard','function marketCard')+';return marketCard')(national,towns,address,cartBay,cartAgent,isMarketFruit);
     render({city,data,button,card,el,dialog,travel:()=>{},counter,selected:1});
     const find=label=>[...body.querySelectorAll('button')].find(b=>b.textContent===label);
     const buy=find('买一份苹果'),cook=find('做一份营养餐'),eat=find('吃一份苹果');
     if(!buy||!cook||!eat)throw Error('market original buttons missing');
     if(testcase==='legacy-stall'){const stall=button(row,'旧摊位',()=>counter('buy',{number:3,price:6},'stall'));stall.click()}
     else if(testcase==='cook-no-foot')cook.click();
     else if(testcase==='eat-no-foot')eat.click();
     else buy.click();
     if(testcase==='double')buy.click();
     if(testcase==='two-actions')cook.click();
     if(testcase==='hide-resume'){hidden=true;document.dispatchEvent(new Event('visibilitychange'));hidden=false;document.dispatchEvent(new Event('visibilitychange'))}
     if(testcase==='different-scope')visualReturnScope='b'.repeat(64);
     if(testcase==='different-cid')data={...data,me:{...me,cid:'cid2'}};
     if(testcase==='different-generation')data={...data,me:{...me,generation:2}};
     if(testcase==='city-changed')city=1;
     if(testcase==='detached')row.remove();
     if(testcase==='close-reopen'){dialog.close();await new Promise(r=>setTimeout(r,60));dialog.showModal()}
     if(testcase.startsWith('backpack-')){armory.showModal();await new Promise(r=>setTimeout(r,60));if(testcase==='backpack-reopen')armory.close()}
     if(testcase==='busy')busy=true;
     if(['footing-lost','cook-no-foot','eat-no-foot'].includes(testcase))foot=false;
     resolveRefresh(!['refresh-failed','cook-no-foot','eat-no-foot'].includes(testcase));
     await Promise.all(tasks);
     return {posts,refreshCount,notice:notice.textContent};
    },{slot,marketCardSource,testcase});
    await page.close();
    if(label==='old'){
      assert.equal(result.posts.length,['double','two-actions'].includes(testcase)?2:1,testcase);
    }else{
      const allowed=['normal','double','two-actions','cook-no-foot','eat-no-foot','legacy-preview','legacy-stall'];
      assert.equal(result.posts.length,allowed.includes(testcase)?1:0,testcase);
      if(['double','two-actions'].includes(testcase))assert.equal(result.refreshCount,1,testcase);
      if(['normal','double','two-actions','legacy-preview'].includes(testcase))assert.deepEqual(result.posts[0],{type:'produce',op:'buy',city:0,index:1,price:6,item:'苹果'});
      if(testcase==='cook-no-foot')assert.deepEqual(result.posts[0],{type:'produce',op:'cook',ingredients:['苹果','苹果']});
      if(testcase==='eat-no-foot')assert.deepEqual(result.posts[0],{type:'produce',op:'eatFruit',item:'苹果'});
      if(testcase==='legacy-stall')assert.deepEqual(result.posts[0],{type:'stall',op:'buy',number:3,price:6});
    }
    console.log(label,testcase,result.posts.length,result.refreshCount);
   }
  }
 }finally{await browser.close()}
}

import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {marketPreflightProof,marketCounterOld,marketCounterNew,patchFormalMarketCounter} from './world63-r838-market-preflight-slot.mjs';
if(process.argv[2]&&process.argv[3]){
 const source=readFileSync(process.argv[2],'utf8'),market=readFileSync(process.argv[3],'utf8');
 assert.equal(createHash('sha256').update(market).digest('hex'),marketPreflightProof.marketSha);
 const candidate=patchFormalMarketCounter(source);
 assert.equal(patchFormalMarketCounter(candidate,{reverse:true}),source);
 assert.equal(source.split(marketCounterOld).length,2);assert.equal(candidate.split(marketCounterNew).length,2);
 const pos=market.indexOf('export function marketCard');
 assert.ok(pos>0);
 await checkMarketCounter(marketCounterOld,marketCounterNew,market.slice(pos));
}
