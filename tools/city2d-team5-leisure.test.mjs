import assert from 'node:assert/strict';
import test from 'node:test';
process.env.CITY_NATIONAL='1';
const {region,simulate}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {streetStops}=await import('../site/city2d-geometry.js');
const {blockCoords,streetTop}=await import('../site/city2d-grid.js');
const {sunnyMallFloor}=await import('../site/city2d-enterprise.js');
const {confirmAtPlace,cultureAt,addVenueActivity,hobbies}=await import('../site/city2d-leisure.js');
const {leisureAction}=await import('../development/society/leisure.mjs');

test('可用场所逐处核对正式地图，不占学校、已有岗位柜台或其它楼层',()=>{
 const world=region(simulate(0));
 world.at(...streetStops.home.slice(0,2)).stops=streetStops;
 expand(world,0,()=>{});
 const samples=[
  ['road-965626456','文化馆','gallery'],
  ['road-965043220','山茶书店','reading'],
  ['road-964293703','杏花书屋','reading'],
  ['road-964293660','杏花图书馆','reading'],
  ['road-963543820','杏花小剧场','stage'],
  ['road-965959729','晴日商场',null]
 ];
 for(const [id,name,kind] of samples){
  const {i,j}=blockCoords(Math.floor(id.slice(5)/4));
  const tile=world.at(i*840+420,streetTop(j)+280),lot=world.venues.get(id);
  assert.equal(lot.name,name);assert.equal(tile.stops[id][2],name);
  assert.equal(cultureAt(lot,1),kind);
  assert.equal(sunnyMallFloor(lot,1),name==='晴日商场');
  assert.equal(cultureAt(lot,2),null);
  for(const fields of [{closed:true},{firm:0},{branch:0},{site:'vacant'},{schoolIndex:0},{plotId:'school'},{sector:1}])
   assert.equal(cultureAt({...lot,...fields},1),null)
 }
});

function interactive(t){
 const previous=globalThis.document;
 globalThis.document={hidden:false};
 t.after(()=>{if(previous)globalThis.document=previous;else delete globalThis.document});
 const scope='a'.repeat(64),notes=[],commands=[];
 const data={now:42,paused:false,me:{history:[]}};
 const ui={
  room:'road-964293660:1',title:{},body:{},
  modal:{open:true,addEventListener(_,fn){this.onclose=fn},close(){this.open=false;this.onclose?.();this.onclose=null}},
  actions:{nodes:[],append(...nodes){this.nodes.push(...nodes)},contains(b){return this.nodes.includes(b)},
   replaceChildren(...nodes){this.nodes=nodes}},
  button:(label,click)=>({label,click,focus(){}}),tell:x=>notes.push(x),current:()=>true,
  online:{refresh:async()=>true,confirmedFooting:()=>true},
  society:{live:()=>true,sessionRejected:()=>false,visualReturnScope:()=>scope,tradeSnapshot:()=>data,
   async compete(a){
    commands.push(a);
    const feedback=leisureAction(data,data.me,a,{room:ui.room,x:420,y:250},[],(ok,line)=>assert.ok(ok,line));
    data.me.history=[feedback];return data
   }}
 };
 return {ui,data,notes,commands,click:i=>ui.actions.nodes[i].click()}
}

test('翻阅短篇与剧场排练要实际完成，记录沿用 leisure 且同日不叠加天数',async t=>{
 const {ui,data,notes,commands,click}=interactive(t);
 const run=async(kind,index,steps)=>{
  ui.actions.replaceChildren();ui.modal.open=true;
  addVenueActivity(ui,kind,'试验场所');
  click(0);click(0);assert.equal(commands.length,0);
  for(const step of steps)click(step);
  const button=ui.actions.nodes[0];assert.match(button.label,/记录/);
  await Promise.all([button.click(),button.click()]);
  assert.equal(ui.modal.open,false);
  assert.equal(commands.length,1);assert.deepEqual(commands.pop(),{type:'leisure',op:'solo',index,theme:hobbies[index].projects[0]});
  assert.equal(data.me.leisure.skills[index].days,1);
  assert.equal(data.me.leisure.active.room,ui.room)
 };
 await run('reading',4,[0,1]);
 await run('reading',4,[1]);
 await run('stage',3,[1,0,0,1,0,2,1]);
 assert.equal(notes.length,3);assert.equal(data.me.leisure.album.length,2);
 assert.equal(data.me.energy,undefined);assert.equal(data.me.balance,undefined)
});

test('切角色、走开、切后台、关闭、位置未确认和暂停都不提交',async t=>{
 for(const invalidate of [
  ui=>ui.society.visualReturnScope=()=>'b'.repeat(64),ui=>ui.current=()=>false,
  ()=>document.hidden=true,ui=>ui.modal.close(),ui=>ui.actions.replaceChildren(),
  ui=>ui.online.confirmedFooting=()=>false,ui=>ui.society.sessionRejected=()=>true,
  (_,d)=>d.paused=true
 ]){
  const {ui,data,commands,notes}=interactive(t);
  const confirm=confirmAtPlace(ui,'提交',{type:'leisure'},()=>true,()=>true);
  ui.actions.append(confirm);
  ui.online.refresh=async()=>{invalidate(ui,data);return true};
  await confirm.click();
  assert.deepEqual(commands,[]);assert.deepEqual(notes,[])
 }
});

test('新对话框不接收旧回执，活动记录不自动重发',async t=>{
 const {ui,commands,notes}=interactive(t);
 const confirm=confirmAtPlace(ui,'提交',{type:'leisure'},()=>true,()=>true);
 ui.actions.append(confirm);
 ui.society.compete=async a=>{
  commands.push(a);ui.actions.replaceChildren();ui.body.textContent='其它页面';return {me:{history:['已完成']}}
 };
 await confirm.click();await confirm.click();
 assert.equal(commands.length,1);assert.equal(ui.body.textContent,'其它页面');assert.deepEqual(notes,[]);
 assert.equal(ui.modal.open,true)
});
