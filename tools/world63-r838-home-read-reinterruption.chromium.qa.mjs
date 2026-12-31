import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
export async function checkHomeRead(oldSlot,newSlot,movementSource){
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN,args:['--no-sandbox']});
 try{
  for(const [label,slot] of [['old',oldSlot],['new',newSlot]]){
   for(const scenario of ['normal','double-overlay','manual-at-start','manual-during-read','keyboard-during-read','changed-role','changed-room','failed-read','path-during-read']){
    const page=await browser.newPage();
    await page.setContent('<meta charset=utf-8><dialog id="armory"><button>背包</button></dialog>');
    const result=await page.evaluate(async({scenario,slot,movementSource})=>{
     let floor=1,x=420,y=490,path=[],stick=[0,0],down=new Set(),officialHomeRead=null;
     const ordinary={exit:[420,490]},ordinaryArt={},lot={use:'residential',name:'测试住宅'},dialog=document.querySelector('#armory');
     let room=ordinary,binding={scope:'a'.repeat(64),unit:'road-1:1',city:0,until:3};
     const officialHomeBinding=()=>binding;
     const sameOfficialHome=a=>{const live=officialHomeBinding();return !!live&&a.unit===live.unit&&a.city===live.city&&a.scope===live.scope&&a.until===live.until};
     const paused=()=>dialog.open;
     const streetMovementInput=eval(movementSource.replace('export const','const')+';streetMovementInput;');
     const requests=[],applied=[];
     const testAdapter={fetchHomeInterior:(bound,seed)=>new Promise((resolve,reject)=>requests.push({resolve,reject,bound,seed}))};
     const applyOfficialHome=(data,ctx)=>{if(!sameOfficialHome(ctx.binding)||ctx.room!==room)throw Error('wrong apply');applied.push({revision:data.revision,returnPose:ctx.returnPose??null});room={private:true};return true};
     const importPattern=/import\('\.\/city2d-home-interior\.js\?[^']+'\)/g;
     if([...slot.matchAll(importPattern)].length!==1)throw Error('actual import seam');
     const selected=eval(slot.replace(importPattern,'Promise.resolve(testAdapter)')+';({loadOfficialHomeBuild,resumeOfficialHomeRead});');
     const load=()=>selected.loadOfficialHomeBuild(lot,floor,ordinary,ordinaryArt);
     const resume=()=>selected.resumeOfficialHomeRead();
     const settle=async()=>{await new Promise(r=>setTimeout(r,30))};
     const reply=async(index)=>{await settle();if(!requests[index])return false;requests[index].resolve({revision:index+1});await settle();return true};
     const pending=()=>officialHomeRead?{waiting:officialHomeRead.waiting,hasSaved:Boolean(officialHomeRead.returnPose)}:null;
     const history=[];
     if(scenario==='manual-at-start')stick=[1,0];
     const first=load();
     if(officialHomeRead)officialHomeRead.returnPose={scene:'indoor',locationId:'road-1',floor:1,x:210,y:250};
     await settle();
     if(scenario==='normal'){await reply(0);await first}
     else if(scenario==='double-overlay'){
      dialog.showModal();await reply(0);await first;history.push(pending());
      dialog.close();const second=resume();await settle();
      dialog.showModal();await reply(1);await second;history.push(pending());
      // Many idle checks while the backpack is open must not queue reads.
      for(let i=0;i<8;i++)resume();await settle();
      dialog.close();const third=resume();await reply(2);await third;
     }else if(scenario==='manual-at-start'){
      if(requests.length){await reply(0);await first}
      else{await first;history.push(pending());for(let i=0;i<8;i++)resume();await settle();stick=[0,0];const next=resume();await reply(0);await next}
     }else if(scenario==='manual-during-read'||scenario==='keyboard-during-read'||scenario==='path-during-read'){
      if(scenario==='manual-during-read')stick=[1,0];
      if(scenario==='keyboard-during-read')down.add('KeyD');
      if(scenario==='path-during-read')path=[[450,490]];
      await reply(0);await first;history.push(pending());
      for(let i=0;i<8;i++)resume();await settle();
      stick=[0,0];down.clear();path=[];
      const next=resume();await reply(1);await next;
     }else if(scenario==='changed-role'){
      binding={...binding,scope:'b'.repeat(64)};await reply(0);await first;resume();await settle();
     }else if(scenario==='changed-room'){
      dialog.showModal();await reply(0);await first;history.push(pending());room={other:true};dialog.close();resume();await settle();
     }else if(scenario==='failed-read'){
      requests[0].reject(Object.assign(Error('synthetic service failure'),{status:503}));await first;
      for(let i=0;i<8;i++)resume();await settle();
     }
     return {requests:requests.length,applied,history,pending:pending()};
    },{scenario,slot,movementSource});
    await page.close();
    const expectedOld={
     normal:[1,1,1],'double-overlay':[2,0,null],'manual-at-start':[1,1,1],'manual-during-read':[1,1,1],'keyboard-during-read':[1,1,1],'changed-role':[1,0,null],'changed-room':[1,0,null],'failed-read':[1,0,null],'path-during-read':[2,1,2]};
    const expectedNew={
     normal:[1,1,1],'double-overlay':[3,1,3],'manual-at-start':[1,1,1],'manual-during-read':[2,1,2],'keyboard-during-read':[2,1,2],'changed-role':[1,0,null],'changed-room':[1,0,null],'failed-read':[1,0,null],'path-during-read':[2,1,2]};
    assert.deepEqual([result.requests,result.applied.length,result.applied[0]?.revision??null],(label==='old'?expectedOld:expectedNew)[scenario],label+' '+scenario);
    assert.equal(result.pending,null);
    if(label==='new'&&scenario==='double-overlay')assert.deepEqual(result.history.map(x=>x?.waiting),[true,true]);
    if(label==='new'&&['manual-during-read','keyboard-during-read','path-during-read'].includes(scenario))assert.equal(result.applied[0].returnPose,null);
    console.log(label,scenario,result.requests,result.applied.map(x=>x.revision),result.history);
   }
  }
 }finally{await browser.close()}
}

import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {homeReadProof,oldHomeReadSlot,newHomeReadSlot,patchHomeReadReinterruption} from './world63-r838-home-read-reinterruption-slot.mjs';
if(process.argv[2]&&process.argv[3]){
 const source=readFileSync(process.argv[2],'utf8'),guide=readFileSync(process.argv[3],'utf8');
 assert.equal(createHash('sha256').update(guide).digest('hex'),homeReadProof.guideSha);
 const candidate=patchHomeReadReinterruption(source);
 assert.equal(patchHomeReadReinterruption(candidate,{reverse:true}),source);
 const i=guide.indexOf('export const streetMovementInput'),j=guide.indexOf(';',i)+1;
 assert.ok(i>=0&&j>i);
 await checkHomeRead(oldHomeReadSlot,newHomeReadSlot,guide.slice(i,j));
}
