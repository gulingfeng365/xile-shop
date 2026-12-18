import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const read=name=>readFileSync(new URL('../site/'+name,import.meta.url),'utf8');
const pocket=read('city2d-pocket.js');
function part(source,start,end){
 const a=source.indexOf(start),b=source.indexOf(end,a+start.length);
 assert.ok(a>=0&&b>a,'expected source boundary: '+start);
 return source.slice(a,b);
}
const tools=part(read('city2d-jobs.js'),'export const cabinetTools=','export const loanItemName=').replaceAll('export ','');
const render=part(pocket,' function renderMapBag(){',' const officialUse=');
const save=part(pocket,' async function save(',' async function select(');
const hand=part(pocket,' function set(item){',' const intro=');
const gearReturn=part(pocket,' return {paint,release,syncOwnerEquipment,superWalkEquipped:', '\n}\n');
function element(tag){
 return {tag,children:[],hidden:false,isConnected:true,textContent:'',
  append(child){this.children.push(child)},
  replaceChildren(){for(const node of this.children)node.isConnected=false;this.children=[]},
  setAttribute(){},prepend(child){this.children.unshift(child)},
  get childElementCount(){return this.children.length}};
}
function fixture(id='camera',firm=11,name='拍立得'){
 let data={paused:false,me:{carried:{tool:id,firm,ticket:'mock-tool',packed:true},history:[]}};
 let resolve,gear;const commands=[],messages=[];
 const canvas={dataset:{},focus(){}};
 const pad={hidden:true,firstElementChild:{textContent:''}};
 const dialog={open:true,close(){this.open=false;equipment.replaceChildren()},querySelector(){return null}};
 const equipment=element('div'),mapItems=element('ul'),publicKit=element('div');
 const state=()=>data,atCounter=(f)=>f===firm,tell=message=>messages.push(message);
 const post=command=>{
  commands.push(command);
  return new Promise(done=>{
   resolve=success=>{
    if(!success){done({error:'没有操作成功'});return}
    data={...data,me:{...data.me,history:['收到正式领用回执'],carried:{...data.me.carried,packed:command.packed}}};
    // The real society callback enters city2d.js synchronously before resolving post().
    gear.enable(!data.paused);
    gear.reconcile(data.me.carried);
    done(data)
   }
  })
 };
 const make=(host,tag,label)=>{
  const node=element(tag);node.textContent=label;host.append(node);return node
 };
 const counts=(host)=>host.replaceChildren();
 const useButton=(host,label,callback,disabled)=>{
  const node=make(host,'button',label);node.onclick=callback;node.disabled=disabled;return node
 };
 const setup=new Function('ctx',`const {dialog,canvas,pad,equipment,mapItems,publicKit,state,atCounter,tell,post,make,counts,useButton,name}=ctx;
  let key='',cutUntil=0,held=false,celebrate=0,elapsed=0,localEnabled=true, saving=false;
  const official=true,list={},toolsTitle={},score={},open={},notebook=null,notebookKey='owned-notebook';
  const officialIdentity=()=> '1'.repeat(64),ordinaryLoanActionScope=officialIdentity;
  const industries=[],counters=Array(12).fill(true),items=[];
  const reset=()=>{},clearNotebook=()=>{key=''},syncOwnerEquipment=()=>{},paint=()=>{},release=()=>{},ownerSuperWalkEquipped=()=>false;
  const free=()=>true,notice=tell,mapBackpackRows=()=>[],catalogue=()=>element(),supplies=()=>{};
  const visitCounter=()=>{},travel=()=>{},loanItemName=()=>name;
  const element=()=>({isConnected:true});
  ${tools}
  ${save}
  ${hand}
  ${render}
  ${gearReturn}
 `);
 gear=setup({dialog,canvas,pad,equipment,mapItems,publicKit,state,atCounter,tell,post,make,counts,useButton,name});
 gear.enable(true);gear.reconcile(state().me.carried);
 return {canvas,pad,dialog,equipment,state,commands,messages,
  click:()=>equipment.children.find(node=>node.tag==='button'&&/^(拿到手里|收进背包)$/.test(node.textContent)).onclick(),
  receipt:(success=true)=>resolve(success)};
}
test('production receipt is projected before the official backpack command returns',()=>{
 assert.match(read('city2d-society.js'),/data=result;syncMap\(data\.firms,data\.projects,data\.districts,data\.weather,data\.development\)/);
 assert.match(read('city2d.js'),/gear\.enable\(society\.live\(\)\);gear\.reconcile\(society\.tradeSnapshot\(\)\?\.me\.carried\)/)
});
test('ordinary loan takeout and stow agree in the official backpack and hand shortcut',async()=>{
 for(const [id,firm,name,label] of [['camera',11,'拍立得','拍照'],['flute',5,'陶笛','吹奏'],['lantern',0,'纸灯笼','萤火']]){
  const f=fixture(id,firm,name);
  assert.equal(f.pad.hidden,true);
  const taking=f.click();f.receipt();await taking;
  assert.equal(f.state().me.carried.packed,false);
  assert.equal(f.canvas.dataset.item,id);
  assert.equal(f.pad.hidden,false);
  assert.equal(f.pad.firstElementChild.textContent,label);
  assert.equal(f.dialog.open,true);
  assert.ok(f.equipment.children.some(n=>n.textContent===name+' · 手持'));
  assert.ok(!f.messages.includes('已收起物品。'));
  const stowing=f.click();f.receipt();await stowing;
  assert.equal(f.canvas.dataset.item,'');
  assert.equal(f.pad.hidden,true);
  assert.ok(f.equipment.children.some(n=>n.textContent===name+' · 已收纳'));
  assert.deepEqual(f.commands.map(({packed})=>packed),[false,true]);
 }
});
test('closing while a valid ordinary loan receipt is in flight does not rebuild the closed bag',async()=>{
 const f=fixture();
 const taking=f.click();f.dialog.close();f.receipt();await taking;
 assert.equal(f.canvas.dataset.item,'camera');
 assert.equal(f.dialog.open,false);
 assert.equal(f.equipment.children.length,0);
});
test('ordinary loan error retains the packed row without an active shortcut',async()=>{
 const f=fixture();
 const taking=f.click();f.receipt(false);await taking;
 assert.equal(f.state().me.carried.packed,true);
 assert.equal(f.pad.hidden,true);
 assert.equal(f.dialog.open,true);
 assert.ok(f.equipment.children.some(n=>n.textContent==='拍立得 · 已收纳'));
});
