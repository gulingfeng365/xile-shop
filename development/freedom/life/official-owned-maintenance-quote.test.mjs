import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {create,view} from '../../society/model.mjs';
import {newBlankPlayer} from '../../society/player-shape.mjs';
import {fleetPlate,parseFleetPlate,quoteCar,usedValue,yuan,specialPermit} from '../../../site/city2d-fleet.js';

const source=readFileSync(new URL('../../../site/city2d-society.js',import.meta.url),'utf8');
const at=source.indexOf("     const {service}=quoteCar(car.model)");
const end=source.indexOf("     if(offer===car.plate){",at);
assert.ok(at>=0&&end>at);
const ownedStart=source.indexOf("   const [name,,,,,seats,boxes]=fleet[car.model];");
const notOwned=source.indexOf("   if(!car){");
const rentalGate=source.indexOf("    if(rental)action(intro,'还车，不退当日租金'",ownedStart);
assert.ok(notOwned<ownedStart&&ownedStart<rentalGate&&rentalGate<at,'quote belonging to the original owned, non-rental vehicle branch');
const render=new Function('ctx','with(ctx){'+source.slice(at,end)+'}');
const id='isolated-registered-ordinary-owner',city=0,model=0;
function fixture(){
 const state=create(Date.UTC(1995,0,2)),registered=fleetPlate(city,1);
 state.people[id]=newBlankPlayer();
 state.people[id].caravan={city,plate:registered,model,condition:69,deliveries:0,income:0,
  purchased:state.now,insuredUntil:state.now+86400000,invoice:quoteCar(model)};
 function open({trial=false,paused=false,worldOverride}={}){
  const data=worldOverride??view(state,id,[0]);data.paused=paused;
  const car=data.me.caravan,firms=data.firms,results=[];
  const ctx={car,firms,data,world63OwnerPlay:!trial,world63ReadOnly:false,specialPermit,parseFleetPlate,
   insurance:false,yuan,quoteCar,usedValue,intro:{},action(_row,text,command,args,disabled){results.push({text,command,args,disabled})}};
  render(ctx);return results.find(x=>x.command==='serviceCar')
 }
 return {state,registered,open};
}
test('the original private fleet service reads the registered ordinary owner quote, never another account or a new purchase',()=>{
 const {state,registered,open}=fixture(),p=state.people[id],workshop=state.firms[7],before=structuredClone(workshop);
 assert.equal(view(state,'another-isolated-actor',[0]).me.caravan,undefined);
 const q=quoteCar(model).service;
 assert.deepEqual(open(),{text:'保养 · '+q.toLocaleString('zh-CN')+' 联邦币',
  command:'serviceCar',args:{plate:registered,price:q},disabled:false});
 assert.deepEqual(workshop,before);assert.equal(p.caravan.condition,69,'read is not a repair');
 const trial=open({trial:true});assert.equal(trial.text,'保养 '+yuan(q));
 assert.deepEqual(trial.args,{plate:registered,price:q});
});
test('the same owned vehicle has no actionable or invented price when the existing workshop cannot accept it',()=>{
 const {state,open}=fixture();const shop=state.firms[7];
 const assertBlocked=(reason,opts)=>{const a=open(opts);assert.equal(a.disabled,true);assert.equal(a.text,reason);assert.doesNotMatch(a.text,/\d|联邦币|元/);};
 shop.stock=0;assertBlocked('本市养护物资暂缺');
 shop.open=false;assertBlocked('本市养护单位暂停营业');
 shop.open=true;shop.sealed=1;assertBlocked('本市养护单位暂停营业');
 shop.sealed=0;const absent=view(state,id,[0]);absent.firms[7]=undefined;
 assertBlocked('本市养护与报价状态未核实',{worldOverride:absent});
 shop.stock=8;assertBlocked('世界已暂停，暂不可办理',{paused:true});
 state.people[id].caravan.condition=100;assertBlocked('当前无需保养');
});
