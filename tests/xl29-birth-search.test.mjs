import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {searchDestinations} from '../site/city2d-destination-search.js';
import {residentialUnits} from '../site/city2d-residential-units.js';
const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const select=Function('ctx','with(ctx){'+src.slice(src.indexOf('function birthLandmark()'),src.indexOf('let destinationEntryCache='))+';return birthLandmark()}');
function setup(){
 const lot={name:'杏花旧坊花园32号楼',plotId:'road-1',use:'residential',levels:6};
 const b={...residentialUnits(lot).next().value,x:1590,y:2880};
 const ctx={visualScope:'same',world63OwnerPlay:true,book:{},walkable:()=>true,residentialUnits,world:{at:()=>({lots:[lot],stops:{'road-1':[1550,2880]}})},
 society:{sessionRejected:()=>false,visualReturnScope:()=> 'same',tradeSnapshot:()=>({me:{birthHome:b}})}};
 return {ctx,b,lot};
}
test('full name, personal shortcut and public frontage only',()=>{
 const {ctx,b,lot}=setup(),e=select(ctx);
 for(const term of [lot.name,'出生住宅','回家'])assert.deepEqual(searchDestinations([e],term,[0,0])[0].point(),[1550,2880]);
 ctx.book.home={id:'moved'};assert.equal(searchDestinations([select(ctx)],'回家',[0,0]).length,0);
});
for(const change of ['session','scope','room','floor','door','closed','blocked','relocated'])test('reject stale '+change,()=>{
 const {ctx,b,lot}=setup(),e=select(ctx);
 if(change==='scope')ctx.visualScope='other';
 if(change==='session')ctx.society.sessionRejected=()=>true;
 if(change==='closed')lot.closed=true;
 if(change==='blocked')ctx.walkable=()=>false;
 if(change==='relocated')b.x++;
 if(['room','floor','door'].includes(change))b[change]='bad';
 assert.equal(e.point(),null);
});
test('missing or changed entrance never falls back to sidewalk spawn',()=>{
 const {ctx,lot}=setup(),e=select(ctx);
 assert.deepEqual(e.near,[1550,2880]);
 ctx.world.at=()=>({lots:[lot],stops:{'road-1':[1570,2880]}});
 assert.equal(e.point(),null);
 ctx.world.at=()=>({lots:[lot]});assert.equal(select(ctx),null)
});
