import test from 'node:test';
import assert from 'node:assert/strict';
import {streetBearing,facadeFocus} from '../site/city2d-orbit.js';

test('West station wall stays behind the player and pedestrians at the street entrance',()=>{
 const a=streetBearing(0),lot={w:288,h:150,footprint:144};
 const player=[0,0,0,0],passer=[40,0,40,0],behind=[0,-160,0,-200];
 assert.deepEqual(facadeFocus(lot,0,-102,a,[player,passer]),[]);
 assert.deepEqual(facadeFocus(lot,0,-102,a,[player,passer,behind]),[behind]);
 assert.deepEqual(facadeFocus(lot,0,-102,streetBearing(8),[player]),[player]);
 assert.deepEqual(facadeFocus(lot,0,-102,a,[]),[]);
});
test('All sixteen camera bearings keep an intervening wall transparent only from its far side',()=>{
 const lot={w:160,h:130,footprint:120},player=[0,0,0,0];
 for(let n=0;n<16;n++){
  const a=streetBearing(n),x=175*Math.sin(a),y=175*Math.cos(a);
  assert.deepEqual(facadeFocus(lot,x,y,a,[player]),[player]);
  assert.deepEqual(facadeFocus(lot,-x,-y,a,[player]),[]);
 }
});
