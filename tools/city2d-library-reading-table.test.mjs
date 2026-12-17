import assert from 'node:assert/strict';
import test from 'node:test';
import {simulate,region,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {schools} from '../site/city2d-schools.js';
import {findFootPath} from '../site/city2d-journey-guide.js';
import {blocker} from '../site/city2d-geometry.js';
import {libraryFloor,libraryTable,tableReader,librarySpread,paintLibraryReadingBook,volume} from '../site/city2d-reading.js';

test('real mapped school: the actual rendered third-floor table is solid and reachable from the landing',()=>{
 const world=expand(region(simulate(0)),0,()=>{});
 const school=schools.find(s=>s.city===0&&s.stage===1);
 world.at(school.i*width,originY(school.j));
 const lot=world.venues.get(school.id);
 assert.equal(lot.schoolIndex,school.index);
 assert.equal(libraryFloor(lot,3),true);
 assert.equal(libraryFloor(lot,2),false);
 const room=school.id+':3';
 const walking=(x,y)=>!blocker(room,x,y,world,true);
 assert.equal(blocker(room,420,355,world,true),'wood');
 assert.notEqual(blocker(school.id+':2',420,355,world,true),'wood');
 assert.equal(walking(libraryTable.x,libraryTable.y),true);
 const result=findFootPath([420,490],[libraryTable.x,libraryTable.y],{width:840,cell:4,maxNodes:1400,passable:walking});
 assert.ok(result.length);
 for(const p of result)assert.ok(walking(...p));
 assert.ok(Math.hypot(result.at(-1)[0]-libraryTable.x,result.at(-1)[1]-libraryTable.y)<libraryTable.radius);
});

test('public contents change as four bounded spreads turn; previous study quiz is unmodified',()=>{
 const state=tableReader(),own={scope:'reader-a',room:'school:3'};
 assert.equal(state.open(null),false);
 assert.equal(state.open(own),true);
 assert.equal(state.open(own),false);
 assert.equal(state.turn(own,-1),false);
 const extracts=[librarySpread(state.current(own))];
 for(let i=1;i<=3;i++){
  assert.equal(state.turn(own,1),true);
  extracts.push(librarySpread(state.current(own)))
 }
 assert.equal(state.turn(own,1),false);
 assert.deepEqual(extracts.map(q=>q.section),['城市','自然','经营','人文']);
 assert.ok(extracts.every(q=>q.extracts.every(p=>p.text.length>12)));
 assert.match(extracts[0].extracts[0].text,/斑马线|路宽/);
 assert.equal(volume(0,0,0).title,extracts[0].extracts[0].title);
 assert.equal(state.turn(own,-1),true);
 state.close();
 assert.equal(state.current(own),null);
 assert.equal(state.open(own),true);
 assert.equal(state.current(own),0);
});

test('expiry, lost scope, movement away and changed room leave no active page',()=>{
 const state=tableReader(),own={scope:'reader-a',room:'school:3'};
 for(const other of [null,{scope:'reader-a',room:'school:2'},{scope:'reader-b',room:'school:3'}]){
  assert.equal(state.open(own),true);
  assert.equal(state.turn(own,1),true);
  assert.equal(state.turn(other,1),false);
  assert.equal(state.current(other),null);
  assert.equal(state.current(own),null);
 }
});

test('map renderer paints a closed book, opens two physical pages, and redraws page numbers on turn',()=>{
 const probes=[];
 const ctx={save(){},restore(){},beginPath(){},roundRect(){},fill(){},fillRect(){},
  fillText(txt,x,y){probes.push([txt,x,y])}};
 paintLibraryReadingBook(ctx);
 assert.deepEqual(probes.splice(0),[['馆内选读',423,355]]);
 paintLibraryReadingBook(ctx,0);
 assert.deepEqual(probes.splice(0),[['1',414,373],['2',451,373]]);
 paintLibraryReadingBook(ctx,1);
 assert.deepEqual(probes.splice(0),[['3',414,373],['4',451,373]]);
});
