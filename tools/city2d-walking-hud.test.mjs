import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
process.env.CITY_NATIONAL='1';
const {region,simulate,originY,width,column,row}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {blocker}=await import('../site/city2d-geometry.js');
const {pedestrianRoadPlace}=await import('../site/city2d-streets.js');
const {outdoorFarmTrial}=await import('../site/city2d-farm-sites.js');
const {installCompactMapTools}=await import('../site/city2d-pocket.js');
const world=expand(region(simulate(0)),0,()=>{});
const text=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const destinationSource=text.slice(text.indexOf('function destinations(){'),text.indexOf('function refresh(){'));

function borders(){
 const {x,y}=outdoorFarmTrial,result=[];
 for(let i=column(x)-4;i<=column(x)+4;i++)for(let j=row(y)-4;j<=row(y)+4;j++){
  for(let q=30;q<680;q+=4){
   const edge=i*width,cy=originY(j)+q;
   const segment=Array.from({length:25},(_,k)=>[edge-24+k*2,cy]);
   if(!segment.every(([a,b])=>!blocker('street',a,b,world,true)&&pedestrianRoadPlace(world.at(a,b),a,b)!=='road'))continue;
   const from=world.at(...segment[0]),to=world.at(...segment.at(-1));
   if(!from.key||!to.key||from.stops===to.stops)continue;
   result.push(segment);break;
  }
  if(result.length>=8)return result;
 }
 return result
}
function harness(){
 let mutations=0,replacements=0,actions=[];
 function node(){
  let value=false;const set=new Set(),attributes=new Map(),listeners=new Map();
  return {children:[],dataset:{},textContent:'',
   get firstElementChild(){return this.children[0]??null},
   get hidden(){return value},
   set hidden(v){mutations++;value=v},
   classList:{contains:k=>set.has(k),toggle(k,v){mutations++;if(v)set.add(k);else set.delete(k)}},
   append(...children){mutations++;this.children.push(...children)},
   replaceChildren(...items){mutations++;replacements++;this.children=items},
   setAttribute(k,v){attributes.set(k,String(v))},
   getAttribute:k=>attributes.get(k),hasAttribute:k=>attributes.has(k),
   toggleAttribute(k,on){if(on)attributes.set(k,'');else attributes.delete(k)},
   addEventListener(k,fn){listeners.set(k,fn)},
   fire(k,e){listeners.get(k)?.(e)},
   getClientRects(){return this.hidden?[]:[{width:44}]},
   contains(child){return child===this||this.children.some(n=>n.contains(child))}

  }
 }
 const ids={};
 const context=vm.createContext({
  $:id=>ids[id]??=node(),document:{createElement:node},
  indoor:()=>context.inside,local:()=>context.inside?{desk:[5,5,'站厅问询台']}:world.at(context.x,context.y).stops,
  inDetention:()=>false,inside:false,national:true,job:null,world63OwnerPlay:true,waypoint:{name:'步行中'},
  buttons:new Map(),society:{tradeSnapshot:()=>null,officialFarm:()=>context.farm},farm:null,
  outdoorFarmTrial,button(label,fn){return {...node(),textContent:label,onclick:fn}},
  outdoorFarmNearby:()=>false,outdoorFarmDialog:()=>actions.push('read'),walkToOutdoorFarm:()=>actions.push('farm'),
  plan:id=>actions.push(id)
 });
 vm.runInContext(destinationSource,context);
 const step=point=>{[context.x,context.y]=point;context.destinations()};
 return {ids,context,step,actions,node,mutations:()=>[mutations,replacements]};
}
test('same real outdoor cross-block walk leaves the hidden destination HUD untouched',t=>{
 const walks=borders();
 assert.equal(walks.length,8,'eight real, collision-free district sidewalk boundary segments');
 const game=harness();
 let edges=0;
 const delta=[0,0];
 for(const walk of walks){
  game.step(walk[0]); // Starting each patch is not counted as crossing it.
  let previous=world.at(...walk[0]).stops;
  for(const point of walk.slice(1)){
   const stops=world.at(...point).stops;
   if(stops!==previous){
    const before=game.mutations();
    game.step(point);edges++;
    game.mutations().forEach((value,i)=>delta[i]+=value-before[i])
   }
   previous=stops
  }
 }
 assert.equal(edges,8);
 t.diagnostic(JSON.stringify({edges,duringWalkDomWrites:delta[0],duringWalkListResets:delta[1]}));
 assert.deepEqual(delta,[0,0],'current tile changes do not write identical official outdoor HUD');
 assert.equal(game.ids.places.hidden,true);
});
test('the real farm button stays mounted across walking boundaries but updates for capability or room changes',()=>{
 const game=harness(),walk=borders()[0],[from,to]=[walk[0],walk.at(-1)];
 game.context.farm={status:'recorded'};
 game.step(from);
 const places=game.ids.places,button=places.firstElementChild;
 assert.equal(button.textContent,outdoorFarmTrial.name);
 assert.equal(places.hidden,false);
 game.step(to);
 assert.equal(places.firstElementChild,button,'same focused button remains mounted');
 button.onclick();assert.deepEqual(game.actions,['farm']);
 places.replaceChildren();game.step(to);
 assert.equal(places.firstElementChild.dataset.place,'farm-trial-outdoor','deliberate external clear can recover');
 game.context.farm=null;game.step(to);
 assert.equal(places.children.length,0);assert.equal(places.hidden,true);
 game.context.inside=true;game.step(to);
 assert.equal(places.firstElementChild.textContent,'站厅问询台');assert.equal(places.hidden,false);
 places.firstElementChild.onclick();assert.deepEqual(game.actions,['farm','desk']);
 game.context.inside=false;game.step(to);
 assert.equal(places.children.length,0);
 assert.equal(game.context.buttons.size,0);
 assert.equal(game.ids.bearing.hidden,false,'no change to existing walking navigation state');
});

test('R107 pocket focus survives a real outdoor tile crossing while navigation remains active',()=>{
 const game=harness(),cross=borders()[0],[from,to]=[cross[0],cross.at(-1)];
 assert.notEqual(world.at(...from).stops,world.at(...to).stops);
 const waypoint=game.context.waypoint,viewport=game.node(),doc=game.node();
 viewport.ownerDocument=doc;
 doc.body=game.node();doc.querySelector=()=>null;
 const toggle=game.node(),pocket=game.node(),inventory=game.node();
 pocket.id='pocket';let restored=0;
 toggle.focus=options=>{assert.deepEqual(options,{preventScroll:true});restored++;doc.activeElement=toggle};
 game.step(from);game.ids.tools.append(toggle,pocket);
 installCompactMapTools(viewport,game.ids.tools,toggle,inventory);
 toggle.fire('click');assert.equal(toggle.getAttribute('aria-expanded'),'true');
 // Actual target ordering: #pocket synchronously opens #inventory before
 // the bubbling listener closes its parent tray.
 inventory.open=true;const item=game.node();inventory.append(item);doc.activeElement=item;
 game.ids.tools.fire('click',{target:{closest:()=>pocket}});
 assert.equal(toggle.getAttribute('aria-expanded'),'false');
 assert.equal(doc.activeElement,item);
 const before=game.mutations();
 game.step(to);
 assert.deepEqual(game.mutations(),before,'R107 navigation tile refresh avoids rebuilding the shared panel');
 assert.equal(game.context.waypoint,waypoint);
 assert.equal(game.ids.bearing.hidden,false);
 assert.equal(doc.activeElement,item,'the open dialog keeps focus while the map progresses');
 inventory.open=false;doc.activeElement=doc.body;inventory.fire('close');
 assert.equal(doc.activeElement,toggle);assert.equal(restored,1);
 assert.equal(game.context.waypoint,waypoint);
 assert.equal(game.ids.bearing.hidden,false);
});
