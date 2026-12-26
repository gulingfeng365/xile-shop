import {registerTestLine} from '../tests/xl32-catalog.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {lines,officialTransitPresentation,transitServiceDirectory} from '../site/city2d-transit.js';

test('actual Apricot and Silver catalogue entries retain real directions and only unresolved segments',t=>{
 const apricot=lines.find(l=>l.name==='杏花北苑 6 路')??registerTestLine(t,'杏花北苑 6 路');
 const silver=lines.find(l=>l.name==='银杏 1 路');
 const g102=lines.find(l=>l.mode==='高铁'&&l.name==='G102');
 assert.ok(apricot&&silver&&g102);
 const apricotLine={...apricot,route:'apricot-north-bus:06'};
 const [from,to]=apricot.path;
 const silverLine={...silver,route:'silver'};
 const forward={line:apricotLine,from,to},reverse={line:apricotLine,from:to,to:from};
 const tracked=[{...forward,line:apricot},forward,{...forward,line:{...apricotLine}},reverse,
  {line:silverLine,from:'银杏路',to:'大学路'}];
 const p=officialTransitPresentation([],()=>true,tracked);
 const full=transitServiceDirectory(p.operating,[...lines,apricot]);
 assert.deepEqual(full.operating,[forward,reverse,tracked.at(-1)]);
 assert.equal(full.planned.some(r=>r.line===apricot),false,'verified directions must not appear as planned too');
 assert.equal(full.planned.some(r=>r.line===g102),false,'rail gate is not placed in the ground planning section');
 assert.ok(full.planned.find(r=>r.line===silver).remaining.some(leg=>leg.from==='大学路'&&leg.to==='银杏路'));
 assert.equal(full.planned.find(r=>r.line===silver).remaining.some(leg=>leg.from==='银杏路'&&leg.to==='大学路'),false);
 const oneDirection=transitServiceDirectory([forward],[apricot]);
 assert.deepEqual(oneDirection.planned[0].remaining,[{from:to,to:from}]);
 assert.equal(transitServiceDirectory([forward,{...forward,line:{...apricotLine,route:'different-real-route'}}],[]).operating.length,2);
 const plannedOnly=transitServiceDirectory([], [apricot,{...apricot,path:apricot.path.slice().reverse()}]);
 assert.equal(plannedOnly.planned.length,1);
 assert.equal(plannedOnly.planned[0].remaining.length,2);
});
