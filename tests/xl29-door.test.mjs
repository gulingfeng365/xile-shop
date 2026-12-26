import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {destinationDistanceLabel} from '../site/city2d-destination-search.js';
import {metresFor} from '../site/city2d-grid.js';
const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const display=Function('destinationDistanceLabel','metresFor',src.slice(src.indexOf('function distinguishMapDoors'),src.indexOf('function* indexPlanningRoutes'))+';return distinguishMapDoors')(destinationDistanceLabel,metresFor);
const home={name:'同名楼',key:'birth:entrance',doorKey:'door:road-5',near:[2400,0],detail:'我的出生住宅',point:()=>true};
const publicDoor={name:home.name,key:home.doorKey,near:[2400,0,home.name]};
const other={...publicDoor,key:'door:road-6'};
test('same frontage contributes one verified personal action with distance',()=>{
 const out=display([publicDoor,home],[0,0]);
 assert.equal(out.length,1);assert.equal(out[0].point,home.point);assert.match(out[0].detail,/出生住宅.*100 米/)
});
test('different frontage same name remains accessible',()=>assert.deepEqual(display([home,publicDoor,other],null),[home,other]));
test('public door remains without birth registration',()=>assert.deepEqual(display([publicDoor],[0,0]),[publicDoor]));
