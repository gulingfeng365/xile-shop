// The rotated camera can see beyond the original west street. Continue the
// tarmac through a covered terminus and draw the harbour at the waterline.
import {groundPitch, upright} from './city2d-projection.js';
import {transitVehicle} from './city2d-vehicles.js';
function rect(c,k,x,y,w,h,r=0){
 c.fillStyle=k;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
}
function stroke(c,k,w,x,y,u,v){
 c.strokeStyle=k;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
}
function canopy(c,y){
 const a=c.orbit,s=Math.sin(a),k=Math.cos(a);
 const project=(u,v,z)=>[u*k-v*s,(u*s+v*k)*groundPitch-z];
 c.save();c.translate(-57,y);upright(c);
 const shape=(color,...points)=>{
  c.beginPath();for(const p of points)c.lineTo(...project(...p));
  c.closePath();c.fillStyle=color;c.fill();c.strokeStyle='#73523b';c.lineWidth=.9;c.stroke()
 };
 const corners=[[-77,-60],[77,-60],[77,60],[-77,60]];
 for(const [u,v] of corners.slice().sort(([x,y],[j,l])=>s*(x-j)+k*(y-l))){
  const [i,j]=project(u,v,0);
  rect(c,'#694532',i-4,j-71,8,73);
  rect(c,'#cb824a',i-3,j-71,3,70);
  rect(c,'#f8d48a',i-6,j-10,12,10,2)
 }
 const base=corners.map(([x,y])=>[x,y,70]),top=corners.map(([x,y])=>[x,y,78]);
 for(let j=0;j<4;j++){
  const n=(j+1)%4;
  if([-k,s,k,-s][j]>0)shape('#ffd192',base[j],base[n],top[n],top[j])
 }
 for(const sign of k>0?[-1,1]:[1,-1]){
  shape(sign===1?'#438576':'#35675d',[-77,sign*60,78],[77,sign*60,78],[77,0,97],[-77,0,97]);
  for(let x=-72;x<77;x+=9)stroke(c,'#77a990',1,...project(x,sign*60,78),...project(x,0,97))
 }
 stroke(c,'#e8b663',5,...project(-79,0,97),...project(79,0,97));
 c.restore()
}
export function quay(c,tile,actors,t){
 if(tile.x!==0||!c.orbit)return;
 const y=tile.y+tile.dy+280,h=560+tile.dy;
 c.save();c.translate(0,tile.y);
 rect(c,'#74b8b1',-219,0,219,h);
 rect(c,'#64a397',-194,0,194,h);
 rect(c,'#886448',-183,0,184,h);
 rect(c,'#dfbf89',-176,0,177,h);
 rect(c,'#ede0b4',-144,0,145,h);
 for(let j=0;j<h;j+=20){
  stroke(c,'#bc955e',1.5,-178,j,-145,j);
  stroke(c,'#d5c598',.9,-144,j,0,j)
 }
 for(let j=0;j<h;j+=40){
  rect(c,'#675545',-185,j,12,12,4);rect(c,'#ffe1a7',-183,j,9,8,3);
  stroke(c,'#bce4d088',2,-206,j+5,-197,j+5)
 }
 c.restore();
 rect(c,'#998c6b',-152,y-74,152,148,11);
 rect(c,'#f9e8bf',-148,y-70,148,140,9);
 rect(c,'#717a73',-142,y-46,142,92,8);
 rect(c,'#cabc86',-139,y-2,138,3);
 for(const d of [-1,1]){
  rect(c,'#6d954b',-133,y+d*128-30,119,60,24);
  rect(c,'#aabb60',-130,y+d*128-28,113,53,23);
  for(let n=0;n<11;n++)rect(c,n%2?'#fff3cd':'#ed9f43',-118+n*9,y+d*128+8*Math.sin(n*2),5,6,3)
 }
 actors.push({x:-57,y,rx:77,ry:60,range:238,draw:()=>canopy(c,y)});
 const jetty=y+195;
 rect(c,'#5d877c',-316,jetty-26,142,68,8);
 rect(c,'#875a40',-310,jetty-32,133,65,5);
 for(let i=0;i<13;i++)rect(c,i%3?'#cb9159':'#d8aa6a',-308+i*10,jetty-30,9,61);
 for(const u of [-306,-245,-183])for(const d of [-1,1]){
  rect(c,'#624939',u-6,jetty+27*d-7,12,14,5);
  rect(c,'#f9d794',u-4,jetty+27*d-7,8,8,4)
 }
 if(tile.y===0){
  actors.push({x:-354,y:jetty,draw:()=>transitVehicle(c,-354+2*Math.sin(t/900),jetty,-Math.PI/2,'渡轮','#368877',t)})
 }
}
