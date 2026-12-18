import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {create,view} from '../../society/model.mjs';
import {shopDoorNotice} from '../../../site/city2d-enterprise.js';
import {address} from '../../../site/city2d-jobs.js';
import {region,simulate,width,originY} from '../../../site/city2d-region.js';
import {expand} from '../../../site/city2d-roam.js';

const source=readFileSync(new URL('../../../site/city2d.js',import.meta.url),'utf8');
function snippet(start,end){
 const a=source.indexOf(start),b=source.indexOf(end,a+start.length);
 assert.ok(a>=0&&b>a,'original map function slice not found');
 return source.slice(a,b)
}
const guard=new Function('ctx','with(ctx){'+snippet('function formalClosedRetailDoor','// This panel belongs')+'return formalClosedRetailDoor}');
const interact=new Function('ctx','with(ctx){'+snippet('  if(lot?.rebuilt&&lot.site)','  else if(k===\'stairs\'&&world.venues')+'}');
const label=new Function('ctx','with(ctx){'+snippet("  if(job&&k===job.id&&!indoor())","  streetInspectionAction(action,k);")+'}');
test('the existing official bakery door honors closure although its stable geometry has no closed flag',()=>{
 const state=create(Date.UTC(1995,0,2)), world=expand(region(simulate(0)),0,()=>{},true);
 const {id,i,j,name}=address(0,6),tile=world.at(i*width,originY(j)),lot=world.venues.get(id);
 assert.equal(id,'district-0-6');
 assert.ok(tile.stops[id]?.[0]>0&&tile.stops[id]?.[1]>0);
 assert.equal(lot.name,name);assert.equal(lot.closed,undefined,'primary physical doors are not dynamically stamped');
 const actions=[];
 let currentScope='ordinary-isolated', current=()=>view(state,'isolated-reader',[0]);
 const society={visualReturnScope:()=>currentScope,live:()=>true,sessionRejected:()=>false,tradeSnapshot:()=>current()};
 const ctx={lot,world,society,shopDoorNotice,k:id,byDoor:new Map(),world63OwnerPlay:true,indoor:()=>false,
  job:null,freightPickupCounter:()=>null,showClosedShopNotice:(key)=>{actions.push(['notice',key]);return true},
  enterFloor:(venue,n)=>actions.push(['enter',venue.plotId,n]),tell:x=>actions.push(['tell',x])};
 ctx.formalClosedRetailDoor=guard(ctx);
 function observed(){
  ctx.action={textContent:tile.stops[id][3]};actions.length=0;
  label(ctx);interact(ctx);return [ctx.action.textContent,[...actions]]
 }
 state.firms[6].open=false;
 assert.deepEqual(observed(),['查看店门告示',[['notice',id]]]);
 state.firms[6].open=true;state.firms[6].stock=0;
 assert.deepEqual(observed(),['进入'+name,[['enter',id,1]]],'sold out does not mean the door is closed');
 state.firms[6].sealed=1;
 assert.deepEqual(observed(),['查看店门告示',[['notice',id]]],'seal has priority over the open flag');
 currentScope=null;
 assert.equal(ctx.formalClosedRetailDoor(id),false,'no stale authorization projected');
 currentScope='ordinary-isolated';current=()=>({firms:[]});
 assert.equal(ctx.formalClosedRetailDoor(id),false,'unknown firm state is not called closed');
 current=()=>({firms:{6:{...state.firms[6],open:undefined}}});
 assert.equal(ctx.formalClosedRetailDoor(id),false,'malformed state is not a closure');
 ctx.world63OwnerPlay=false;
 assert.deepEqual(observed(),['进入'+name,[['enter',id,1]]],'trial keeps its default entry');
});
