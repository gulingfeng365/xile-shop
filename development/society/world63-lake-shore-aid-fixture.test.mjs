import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

process.env.CITY_NATIONAL='1';
const [{coreI,coreJ,streetTop},{region,simulate},{expand},{blocker,lakeFooting},
 {createLakeShoreAidFixture,bindLakeShoreAidFixture}]=await Promise.all([
 import('../../site/city2d-grid.js'),import('../../site/city2d-region.js'),
 import('../../site/city2d-roam.js'),import('../../site/city2d-geometry.js'),
 import('./world63-lake-shore-aid-fixture.mjs')
]);
const world=expand(region(simulate(12)),12,()=>{});
const left=(coreI+1)*840,top=streetTop(coreJ+1),mapId='local-ginkgo-map';
const start={x:left+420,y:top+343};
const lake=world.at(start.x,start.y);
assert.ok(lake.lake&&lakeFooting(lake,start.x,start.y)?.kind==='deep');

const scene=()=>{
 const flow=createLakeShoreAidFixture({world,mapId,start}),bank=flow.shore();
 assert.ok(bank&&blocker('street',bank.x,bank.y,world,true)===undefined);
 return {flow,npc:{...bank,mapId,name:'岸边测试 NPC',mode:'shore-aid-demo'}};
};
function ui(flow,npc){
 let writes=0,label='';
 const status={get textContent(){return label},set textContent(x){writes++;label=x}};
 const button={addEventListener(_type,fn){this.click=fn}},player={style:{}},resident={style:{},hidden:true};
 const attrs=new Map([['data-fixture-origin',left+','+top]]);
 const nodes={'[data-aid-status]':status,'[data-aid-request]':button,'[data-aid-player]':player,'[data-aid-npc]':resident};
 const root={getAttribute:key=>attrs.get(key),setAttribute:(key,value)=>attrs.set(key,value),querySelector:key=>nodes[key]};
 const output=bindLakeShoreAidFixture(root,flow,{npcPreview:npc});
 return {output,status,button,player,resident,attrs,get writes(){return writes}};
}
test('same-map fixture NPC responds visibly before the actor actually reaches safe dry ground',()=>{
 const {flow,npc}=scene(),hud=ui(flow,npc);
 assert.equal(hud.resident.hidden,false,'seeded fixture NPC is visible before the request');
 assert.match(hud.status.textContent,/离线演示/);
 const startScreen=hud.player.style.top;
 hud.button.click();
 assert.match(hud.status.textContent,/等待同一地图/);
 assert.equal(hud.button.disabled,true);
 const writes=hud.writes;
 hud.output.paint();hud.output.paint();
 assert.equal(hud.writes,writes,'no repeated status announcements');
 assert.deepEqual(flow.view().actor,start);
 assert.equal(flow.hear(npc),true);hud.output.paint();
 assert.match(hud.status.textContent,/测试 NPC 已回应/);
 assert.deepEqual(flow.view().actor,start,'acknowledgement is not motion or an exit');
 let count=0,maxStep=0,sawShallows=false;
 for(let n=0;n<600&&flow.view().phase==='guiding';n++){
  const before=flow.view().actor;
  assert.equal(flow.step(.032),true);const v=hud.output.paint();
  const delta=Math.hypot(v.actor.x-before.x,v.actor.y-before.y);
  maxStep=Math.max(maxStep,delta);count++;
  if(v.water==='shore')sawShallows=true;
  assert.equal(world.at(v.actor.x,v.actor.y).key,lake.key);
  assert.equal(blocker('street',v.actor.x,v.actor.y,world,true,true),undefined);
 }
 const final=flow.view();
 assert.equal(final.phase,'exited');
 assert.equal(final.water,null);
 assert.equal(blocker('street',final.actor.x,final.actor.y,world,true),undefined);
 assert.ok(sawShallows&&count>1);
 assert.notEqual(hud.player.style.top,startScreen);
 assert.match(hud.status.textContent,/实际离开水域/);
 assert.equal(hud.attrs.get('data-aid-phase'),'exited');
 assert.equal(flow.step(.04),false);
 console.log(JSON.stringify({mapTile:lake.key,steps:count,maxStep,fixtureExit:true}));
});
test('another map, wet actor or unrelated/remote position cannot respond',()=>{
 const {flow,npc}=scene();
 assert.equal(flow.request(),true);
 for(const actor of [{...npc,mapId:'other-map'},{...npc,mode:'world-user'},
                     {...npc,...start},{...npc,y:npc.y-840}]){
  assert.equal(flow.hear(actor),false);
  assert.equal(flow.view().phase,'waiting');
 }
 assert.equal(flow.step(.04),false);
 assert.deepEqual(flow.view().actor,start);
});
test('an acknowledged fixture can fail, without any false departure message',()=>{
 const {flow,npc}=scene(),hud=ui(flow,npc);
 hud.button.click();assert.equal(flow.hear(npc),true);
 const geometryFixture=[395,318,50,50];
 lake.boxes.push(geometryFixture);
 try{
  assert.equal(flow.step(.04),false);hud.output.paint();
  assert.match(hud.status.textContent,/受阻/);
  assert.doesNotMatch(hud.status.textContent,/已实际离开/);
  assert.deepEqual(flow.view().actor,start);
 }finally{lake.boxes.pop();}
});
test('standalone HTML conspicuously marks isolation and provides the existing status and actor hooks',()=>{
 const page=readFileSync(new URL('./world63-lake-shore-aid-fixture.html',import.meta.url),'utf8');
 assert.match(page,/仅用于离线验证/);assert.match(page,/不写存档/);
 for(const selector of ['data-aid-player','data-aid-npc','data-aid-request','data-aid-status'])assert.ok(page.includes(selector));
 assert.ok(!/fetch\(|\/api\/world|localStorage|indexedDB|https?:\/\//.test(page));
});
