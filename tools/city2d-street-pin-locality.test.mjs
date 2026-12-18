import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
process.env.CITY_NATIONAL='1';
const {region,simulate,column,row}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const nearExpr=source.match(/^const near=([\s\S]+?);\nfunction target/m)[1];
const fn=source.slice(source.indexOf('function destinations(){'),source.indexOf('function stop(){'));
const labels={},hints={},registry={};
const world=expand(region(simulate(0)),0,(tile,add)=>{
 for(const [id,stop] of Object.entries(tile.stops))if(add){registry[id]=stop;labels[id]=stop[2];hints[id]=stop[3]+'。';}
 else{delete registry[id];delete labels[id];delete hints[id];}
});
for(const tile of world.tiles.values())for(const [id,stop] of Object.entries(tile.stops)){
 registry[id]=stop;labels[id]=stop[2];hints[id]=stop[3]+'。';
}
const nodes=new Map();
const by=id=>{
 if(!nodes.has(id))nodes.set(id,{children:[],dataset:{},hidden:false,textContent:'',classList:{toggle:()=>{}},
  replaceChildren(){this.children=[]},toggleAttribute:()=>{}});return nodes.get(id);
};
const route=Function('world','$','locNames','guideLines','column','row',
 `let x,y,nav='',waypoint=null,path=[],job=null,car=false;
 const world63OwnerPlay=true,national=true,officialHomeBuild=null,buttons=new Map();
 const indoor=()=>false,inStore=()=>false,inDetention=()=>false,here=()=>'street',canLookupFromRoom=()=>false;
 const local=()=>world.at(x,y).stops,pois=local,near=`+nearExpr+`;
 const target=()=>near()||Object.keys(local())[0],outdoorFarmNearby=()=>false,hasWalkingGuide=()=>false,
  walkingRouteHint=()=>'',freightPickupCounter=()=>null,streetInspectionAction=()=>{},society={tradeSnapshot:()=>({}),officialFarm:()=>false},canvas={dataset:{}};
 `+fn+`
 return (point)=>{[x,y]=point;destinations();refresh();return {pin:$('pin').textContent,near:canvas.dataset.near,
 action:$('action').textContent,places:$('places').children.length,visible:!$('places').hidden};};
 `)(world,by,labels,hints,column,row);
test('street pin and nearby actions use live tile stops while the old Joy City places remain globally registered',()=>{
 const joy=route([7844099,8347480]);assert.equal(joy.pin,'石桥邮局');assert.equal(joy.action,'进入石桥邮局');
 assert.ok(registry['plot-ginkgo-006']);
 // Seed a leftover visible list node, without making it a destination or moving a real account.
 by('places').children.push({textContent:'石桥邮局'});by('places').hidden=false;
 const yun=route([8932356.5,7697160]),next=route([8932226,7696836]),tide=route([4844915,2396840]);
 assert.deepEqual(yun,{pin:'潮生公馆',near:'road-890730573',action:'进入潮生公馆',places:0,visible:false});
 assert.ok(next.pin.startsWith('潮生渔市 · 潮生西路'));assert.equal(next.action,'靠近入口互动');assert.equal(next.near,'');
 assert.deepEqual(tide,{pin:'盐浦渔家盐铺',near:'road-277338719',action:'进入盐浦渔家盐铺',places:0,visible:false});
 assert.ok(registry['plot-ginkgo-006'],'old city remains loaded in global registry, but is not the active tile');
});
