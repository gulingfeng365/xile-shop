// CITY_NATIONAL=1 node tools/city2d-team4-door-survey.mjs
// 单独绘制各真实地块，排除邻栋遮挡；相机从停靠点正后方朝向入口。
import assert from 'node:assert/strict';
import {region,simulate,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {schools} from '../site/city2d-schools.js';
import {buildingSolid,perspectiveView} from '../site/city2d-perspective.js';

assert.equal(process.env.CITY_NATIONAL,'1','请设置 CITY_NATIONAL=1');
const map=expand(region(simulate(0)),0,()=>{});
const sides={S:0,N:0,W:0,E:0};
const angles={W:0,N:Math.PI/2,E:Math.PI,S:-Math.PI/2};
let doors=0,scanned=0,disagreed=0;
const brush={
 beginPath(){},lineTo(){},closePath(){},stroke(){},fillRect(){},setTransform(){},
 fill(){if(this.fillStyle==='#407165')doors++},
 createLinearGradient(){return {addColorStop(){}}}
};
const canvas={dataset:{},getContext:()=>brush,getBoundingClientRect:()=>({width:720,height:410})};
for(const q of schools){
 const left=q.i*840,top=originY(q.j),tile=map.at(left,top);
 for(const lot of tile.lots){
  if(!lot.use)continue;
  const stop=tile.stops[lot.plotId];
  // 独立用碰撞矩形判断停靠点所在边，不读取绘制代码中的方向换算。
  const solid=buildingSolid(tile,lot),x=stop[0]-solid.x,y=stop[1]-solid.y;
  const side=x<0?'W':x>solid.width?'E':y<0?'N':y>solid.depth?'S':null;
  assert.ok(side,'停靠点不应落入建筑 '+lot.plotId);
  scanned++;sides[side]++;
  if(lot.facing&&side!==lot.facing)disagreed++;
  const initial=angles[side],isolated={...tile,lots:[lot],trees:[],water:undefined};
  const world={at:(a,b)=>a===left&&b===top?isolated:null};
  doors=0;
  const view=perspectiveView(canvas,{initial,figure:()=>{},canSee:()=>true});
  view.frame({room:'street',x:stop[0]-Math.cos(initial)*95,y:stop[1]-Math.sin(initial)*95,
   people:[],props:[],night:false,t:100,world});
  view.dispose();
  assert.equal(doors,1,'入口缺失或重复 '+lot.plotId+' '+side)
 }
}
assert.ok(Object.values(sides).every(n=>n>0),'四个朝向都应有实测建筑');
console.log('通过 · 校园街区',schools.length,'地块',scanned,'朝向',sides,'停靠点与旧标记不一致',disagreed);
