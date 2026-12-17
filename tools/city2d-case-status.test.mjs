import assert from 'node:assert/strict';
import {test} from 'node:test';
import {fieldCaseStatusText} from '../site/city2d-law.js';
import {armoryUI} from '../site/city2d-armory-ui.js';

const caseFile={stage:'dispatch',criminal:true,level:2,room:'street',arrival:18000,origin:{x:50,y:60},target:{x:82,y:75}};

test('the recorded stage describes the case, not an unverified report, arrival or verdict',()=>{
 assert.equal(fieldCaseStatusText(caseFile,'street'),'刑事案件 · 处置等级 2 级 · 已登记，等待现场处置');
 assert.equal(fieldCaseStatusText({...caseFile,criminal:undefined,reported:true,judgment:{privateNote:'不展示'}},'room:2'),
  '违法事件 · 处置等级 2 级 · 已登记，等待现场处置（不在当前场景）');
 assert.equal(fieldCaseStatusText({...caseFile,stage:'pursuit',level:3,criminal:false},'street'),'违法事件 · 通缉 3 级 · 处置进行中');
 assert.equal(fieldCaseStatusText({...caseFile,level:-1,criminal:'unknown'},null),'游戏案件 · 已登记，等待现场处置');
 for(const file of [null,{stage:'unknown'},{stage:'sentence'},{stage:'custody'}])assert.equal(fieldCaseStatusText(file,'street'),'');
});

test('the existing HUD never grants report or arrival status because the frame time or view changed',t=>{
 const ids=['armory','armoryOpen','useItem','orderStatus','armoryControls','armoryCases','hitNotice','armoryFilters','throwMode','game','surrender'];
 const nodes=new Map(ids.map(id=>[id,{dataset:{},querySelectorAll:()=>[],addEventListener(){},setAttribute(){},hasAttribute:()=>false}]));
 const saved={document:globalThis.document,addEventListener:globalThis.addEventListener};
 Object.assign(globalThis,{document:{getElementById:id=>nodes.get(id)},addEventListener(){}});
 t.after(()=>{for(const [key,value] of Object.entries(saved))if(value===undefined)delete globalThis[key];else globalThis[key]=value});
 let me={armory:{items:{},case:caseFile}},time=15000,room='street',firstPerson=false;
 const ui=armoryUI({snapshot:()=>({me}),position:()=>({x:82,y:75,room}),clock:()=>time,
  available:()=>false,firstPerson:()=>firstPerson,
  submit:()=>assert.fail('status verification must not send a request installing a case or penalty'),
  refreshWorld:()=>assert.fail('this status text does not need a new snapshot')});
 const status=nodes.get('orderStatus');
 ui.update();
 const initial=status.textContent;
 assert.equal(status.hidden,false);
 assert.match(initial,/已登记，等待现场处置/);
 time=200000;firstPerson=true;ui.update();
 assert.equal(status.textContent,initial,'a late callback alone is not evidence of an arrival');
 room='building:1';ui.update();
 assert.match(status.textContent,/不在当前场景/);assert.doesNotMatch(status.textContent,/请返回|已受理|到场|判决/);
 me={armory:{items:{},case:{...caseFile,stage:'pursuit',level:3}}};
 ui.update();
 assert.match(status.textContent,/通缉 3 级 · 处置进行中/);
 me={armory:{items:{}}};ui.update();
 assert.equal(status.hidden,true)
});
