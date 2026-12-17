import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorldSceneClock,nightLighting} from '../site/city2d-world-calendar.js';
test('official scene twilight is gradual, while integer world hour still rolls at 50x',()=>{
 const c=createWorldSceneClock();const h=3600000;
 assert.equal(c.preciseHour(0),null);
 c.observe({worldMs:10*h,paused:false},null,2000);
 assert.equal(c.preciseHour(2000),18);
 assert.equal(c.preciseHour(2000+54000),18.75);
 assert.equal(nightLighting(c.preciseHour(2000+54000)),.5);
 assert.equal(c.hour(2000+54000),18);
 assert.equal(c.hour(2000+72000),19);
 assert.equal(nightLighting(c.preciseHour(2000+108000)),1);
 for(const t of [5,18,19.5,6.5]){
  assert.ok(Math.abs(nightLighting(t-.001)-nightLighting(t+.001))<.001);
 }
 assert.equal(nightLighting(23.999),nightLighting(0));
 c.observe({worldMs:10*h+2700000,paused:true},null,0);
 assert.equal(c.preciseHour(0),c.preciseHour(999999));
 assert.equal(nightLighting(c.preciseHour(999999)),.5)
});
