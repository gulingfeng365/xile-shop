import assert from 'node:assert/strict';
import test from 'node:test';
import {createRoadClearance,footFollowingGap} from '../site/city2d-traffic.js';

function approach(fps,axis,d,extra={}){
 const step=createRoadClearance();
 const c=axis?0:d,s=axis?d:0,angle=Math.atan2(s,c);
 const footprint=v=>({...v,c,s,halfLength:30,halfWidth:12,kind:'car',level:'surface'});
 const foot={id:'crossing',kind:'pedestrian',roadPlace:'zebra',level:'surface',
  x:130*c,y:130*s,c:1,s:0,halfWidth:7,halfLength:7,...extra};
 let min=Infinity,last=0,braked=false;
 for(let i=0;i<8*fps;i++){
  const t=i/fps;
  const car={x:85*t*c,y:85*t*s,axis,d,angle,route:(axis?'v':'h')+'1/1/'+d};
  const [p]=step([car],t<4?[foot]:[],t*1000,footprint);
  const along=p.x*c+p.y*s;
  assert.ok(along>=last-.001);
  if(t<4)min=Math.min(min,130-along-37);
  if(p.brake)braked=true;
  last=along;
 }
 assert.ok(last>200);
 return {min,braked};
}
test('straight ordinary traffic holds the same distance to a crossing in all four directions and resumes',()=>{
 for(const fps of [15,30,60,120])for(const axis of [0,1])for(const d of [-1,1]){
  const {min,braked}=approach(fps,axis,d);
  assert.ok(braked);
  assert.ok(Math.abs(min-footFollowingGap)<.01);
 }
});
test('adjacent lane and separate level are not blocked by a crossing',()=>{
 assert.equal(approach(60,1,1,{x:55}).braked,false);
 assert.equal(approach(60,1,1,{level:'underpass'}).braked,false);
});
