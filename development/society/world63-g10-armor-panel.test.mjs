import test from 'node:test';
import assert from 'node:assert/strict';
import {armorPanelState,catalogEquipmentCards,equippedSlots,ownedEquipmentCards} from '../../site/city2d-equipment-panel.js';
import {catalogItem} from '../../site/city2d-gear-catalog.js';
import {armoryUI} from '../../site/city2d-armory-ui.js';

const helmet='helmet-lv1',vest='vest-lv1',shield='riotshield';
const pack=()=>({items:{},gear:{owned:{},worn:{}}});
const body=()=>({cid:'synthetic-resident',generation:1,armory:pack(),
 wornArmor:{armor:{head:{key:helmet}},riotShield:{key:shield}},
 sceneCondition:{shieldDetails:{head:{value:0,max:10},riotShield:{value:5,max:20}}}});

test('confirmed legacy worn protection shows as owned and worn in both panels',()=>{
 const me=body();
 assert.deepEqual(equippedSlots(me.armory,me).find(x=>x.slot==='helmet')?.id,helmet);
 for(const cards of [ownedEquipmentCards(me.armory,me),catalogEquipmentCards(me.armory,me,{ownedOnly:false})]){
  const head=cards.find(x=>x.id===helmet),held=cards.find(x=>x.id===shield);
  assert.equal(head.status,'已装备');
  assert.equal(head.action,'卸下');
  assert.deepEqual(head.durability,{value:0,max:10});
  assert.equal(held.status,'已装备');
  assert.deepEqual(held.durability,{value:5,max:20});
 }
 assert.deepEqual(me.armory.gear.owned,{});
});

test('unconfirmed, missing or malformed durability is never fabricated',()=>{
 const me=body();
 for(const bar of [null,{}, {value:-1,max:10},{value:11,max:10},{value:'0',max:10},{value:0,max:0}]){
  me.sceneCondition.shieldDetails.head=bar;
  assert.deepEqual(armorPanelState(me,catalogItem(helmet)),{worn:true,durability:null});
 }
 me.wornArmor.armor.head={key:vest};
 me.sceneCondition.shieldDetails.head={value:0,max:10};
 assert.deepEqual(armorPanelState(me,catalogItem(helmet)),{worn:false,durability:null});
 assert.equal(ownedEquipmentCards(me.armory,me).some(x=>x.id===helmet),false);
 assert.deepEqual(armorPanelState(me,catalogItem(vest)),{worn:false,durability:null});
});

test('legacy clients read worn records without inferring durability from a private inventory',()=>{
 const a=pack();a.gear.owned[vest]=1;
 const actor={vitals:{armor:{torso:{key:vest,durability:2,max:12}},armorReserve:{[helmet]:0}}};
 assert.deepEqual(armorPanelState(actor,catalogItem(vest)),{worn:true,durability:null});
 assert.equal(equippedSlots(a,actor).find(x=>x.slot==='vest')?.id,vest);
 assert.equal(ownedEquipmentCards(a,actor).some(x=>Object.hasOwn(x,'armorReserve')),false);
 assert.equal(ownedEquipmentCards(a,actor).some(x=>x.id===helmet),false);
});

class Element{
 constructor(tag='div'){
  this.tag=tag;this.children=[];this.dataset={};this.style={};this.attributes=new Map();
  this.textContent='';this.hidden=false;this.open=false;
 }
 get firstElementChild(){return this.children[0]??new Element()}
 setAttribute(k,v){this.attributes.set(k,v)}
 hasAttribute(k){return this.attributes.has(k)}
 toggleAttribute(k,value){if(value)this.attributes.set(k,'');else this.attributes.delete(k)}
 append(...items){this.children.push(...items)}
 replaceChildren(...items){this.children=items;this.textContent=''}
 addEventListener(){}
 querySelector(){return null}
 querySelectorAll(){return this.children}
 showModal(){this.open=true}
 scrollIntoView(){}
 getContext(){
  const no=()=>{},gradient={addColorStop:no};
  return new Proxy({createLinearGradient:()=>gradient,createRadialGradient:()=>gradient,measureText:()=>({width:0})},
   {get:(target,key)=>Reflect.get(target,key)??no});
 }
}
const descendant=(node,id)=>{
 if(node?.dataset?.model===id)return node;
 for(const child of node?.children??[]){const found=descendant(child,id);if(found)return found}
 return null;
};

test('armory render on a DOM fixture uses committed zero, refreshes the same panel, and clears on disconnect',async t=>{
 const priorDoc=globalThis.document, priorOn=globalThis.addEventListener,priorPath=globalThis.Path2D;
 t.after(()=>{globalThis.document=priorDoc;globalThis.addEventListener=priorOn;globalThis.Path2D=priorPath});
 globalThis.Path2D=class {};
 const nodes=new Map(),get=id=>{if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id)};
 globalThis.document={getElementById:get,createElement:t=>new Element(t),querySelector:()=>null,addEventListener(){},hidden:false};
 globalThis.addEventListener=()=>{};
 const armorTab=new Element('button');armorTab.dataset.kitTab='armor';get('kitCategoryTabs').append(armorTab);
 const catalogTab=new Element('button');catalogTab.dataset.armoryTab='catalog';get('armoryTabs').append(catalogTab);
 let snapshot={me:body(),paused:false,armoryDrops:[],visualReturnScope:'fixture-1'};
 const sent=[];
 const ui=armoryUI({snapshot:()=>snapshot,clock:()=>10000,position:()=>({x:-90000,y:-90000,room:'fixture'}),
  submit:async c=>{sent.push(c);return {me:{history:['完成']}}},available:()=>false,clear(){},notice(){},
  aimPoint:()=>null,walkable:()=>false,ordinary:()=>false,facing:()=>0,solid:()=>true,lockPoint:()=>null,
  refreshWorld(){},firstPerson:()=>false});
 get('armoryOpen').onclick();
 armorTab.onclick();
 const card=()=>descendant(get('ownedGear'),helmet);
 const caption=el=>el.children.find(x=>x.tag==='small');
 const button=el=>el.children.find(x=>x.tag==='button');
 assert.match(caption(card()).textContent,/已装备 · 耐久 0\/10/);
 assert.equal(button(card()).textContent,'卸下');
 const initial=card();
 ui.update();assert.strictEqual(card(),initial);
 snapshot={...snapshot,me:{...body(),sceneCondition:{shieldDetails:{head:{value:2,max:10}}}}};
 ui.update();assert.match(caption(card()).textContent,/耐久 2\/10/);
 await button(card()).onclick();
 assert.deepEqual(sent,[{type:'armory',op:'stow',model:helmet}]);
 catalogTab.onclick();
 const other=descendant(get('combatCatalog'),helmet);
 assert.match(caption(other).textContent,/已装备 · 耐久 2\/10/);
 assert.doesNotMatch(caption(other).textContent,/未拥有/);
 snapshot={paused:false};
 ui.update();
 assert.equal(get('ownedGear').children.length,0);
 assert.equal(get('combatCatalog').children.length,0);
 assert.equal(get('equippedSlots').children.length,0);
 assert.equal(sent.length,1);
});
