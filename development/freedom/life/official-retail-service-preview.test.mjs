import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {create,view} from '../../society/model.mjs';
import {newBlankPlayer} from '../../society/player-shape.mjs';
import {address} from '../../../site/city2d-jobs.js';
import {national} from '../../../site/city2d-grid.js';
import {region,simulate,width,originY} from '../../../site/city2d-region.js';
import {expand} from '../../../site/city2d-roam.js';
import {shopDoorNotice,showRetailServicePreview} from '../../../site/city2d-enterprise.js';
const source=readFileSync(new URL('../../../site/city2d.js',import.meta.url),'utf8');
const start="  if(world63OwnerPlay&&floor===1&&near()==='service'&&lot.use==='retail'&&society?.live()===true){";
const end="  if(lot.sector===1&&society.live())";
assert.equal(source.split(start).length,2);
assert.match(source,/else if\(k==='service'\)desk\(\);/);
const open=new Function('ctx','with(ctx){'+source.slice(source.indexOf(start),source.indexOf(end))+'}');
(national?test:test.skip)('an existing bakery entrance opens the current business preview from its original service desk without a purchase',()=>{
 const world=expand(region(simulate(0)),0,()=>{},true),home=address(0,6),id=home.id;
 const stop=world.at(home.i*width,originY(home.j)).stops[id],lot=world.venues.get(id);
 assert.equal(stop[2],'喜乐城面包房');assert.equal(lot.plotId,'district-0-6');assert.equal(lot.use,'retail');
 const game=create(0),actor='isolated-ordinary-reader';game.people[actor]=newBlankPlayer();
 const real=view(game,actor,[0]),first=real.firms[6],price=first.price;
 assert.ok(price>0&&first.stock>0&&first.open===true);
 const panel={title:{textContent:''},body:{textContent:''},rides:{children:[],replaceChildren(...nodes){this.children=nodes}}};
 let scope='isolated-view',room=id,location='service',back=0,data=real;
 const actions=[],menu=(label,click)=>({label,click});
 const ctx={floor:1,lot,world,world63OwnerPlay:true,document:{hidden:false},modal:{open:true},near:()=>location,
  here:()=>room,$:id=>panel[id],desk:()=>back++, shopDoorNotice,showRetailServicePreview,button:menu,
  add:(...args)=>actions.push(menu(...args)),society:{live:()=>true,sessionRejected:()=>false,
   visualReturnScope:()=>scope,tradeSnapshot:()=>data,
   compete:()=>assert.fail('opening the preview must not order or pay'),
   open:()=>assert.fail('opening the preview must not open a checkout') }};
 open(ctx);
 assert.deepEqual(actions.map(x=>x.label),['查看本店营业信息']);
 const preview=actions[0];
 preview.click();
 assert.equal(panel.title.textContent,'喜乐城面包房 · 营业信息');
 assert.match(panel.body.textContent,new RegExp('营业中.*营养餐.*标价 '+price+' 联邦币.*不购买或扣费'));
 assert.deepEqual(panel.rides.children.map(x=>x.label),['返回服务台']);
 panel.rides.children[0].click();assert.equal(back,1);
 const projected=(patch)=>({...real,firms:real.firms.map((row,i)=>i===6?{...row,...patch}:row)});
 data=projected({stock:0});preview.click();assert.match(panel.body.textContent,/当前售罄/);assert.doesNotMatch(panel.body.textContent,/标价/);
 data=projected({open:false});preview.click();assert.match(panel.body.textContent,/店铺停业/);assert.doesNotMatch(panel.body.textContent,/标价/);
 data=projected({stock:undefined});preview.click();assert.match(panel.body.textContent,/余量未核实/);
 data=projected({open:undefined});preview.click();assert.match(panel.body.textContent,/尚未核实/);
 data=real;location='stairs';preview.click();assert.equal(panel.rides.children.length,0);
 location='service';scope='a-new-login';preview.click();assert.equal(panel.rides.children.length,0);
 actions.length=0;room='road-invalid';open(ctx);assert.equal(actions.length,0);
 room=id;ctx.world63OwnerPlay=false;open(ctx);assert.equal(actions.length,0);
 assert.equal(game.firms[6].stock,first.stock);
});
