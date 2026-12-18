import {upright} from './city2d-projection.js';
import {industries} from './city2d-jobs.js';

export const closeStall=(list,x,y)=>list?.find(q=>Math.hypot(q.x-x,q.y-y)<150);
// Only the cart that was painted over the player needs to yield. Its sign
// can move above their head independently of the awning.
export function cartOverlap(screen){
 return !!screen&&Math.abs(screen.dx)<43&&screen.dy>=0&&screen.dy<54
}
export function drawStall(c,q,screen){
 c.save();c.translate(q.x,q.y);upright(c);
 const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
 const ball=(x,y,r,color)=>{
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
 };
 c.fillStyle='#44361940';c.beginPath();c.ellipse(2,1,37,10,0,0,Math.PI*2);c.fill();
 c.save();
 if(cartOverlap(screen))c.globalAlpha*=.32;
 const ink='#573d32',warm='#ffe8ad',red=q.item===6?'#c24e35':q.item===7?'#387577':'#678441';
 for(const x of [-24,21]){
  rect(x,-46,4,39,ink);rect(x+1,-44,1,30,warm);
  ball(x+1,0,6,ink);ball(x+1,0,3,'#e7b966')
 }
 rect(-27,-22,54,20,ink);rect(-25,-18,50,14,'#bc7645');
 rect(-29,-22,58,5,warm);
 for(let i=-3;i<=3;i++){
  ball(i*7,-25,4,ink);ball(i*7,-25,3.3,q.left?['#efa844','#91b566','#ff7652'][Math.abs(i)%3]:'#856351');
  if(q.left)ball(i*7-1,-26,1,'#fff2c1')
 }
 rect(-34,-53,68,14,ink);
 for(let i=0;i<8;i++){
  const color=i%2?warm:red;
  rect(-32+i*8,-52,8,12,color);ball(-28+i*8,-40,4,color)
 }
 c.font='bold 10px system-ui';c.textAlign='center';
 const priceLabel=q.left?q.price+' 联邦币':'售罄';
 if(q.left){
  const priceBoardWidth=Math.ceil(c.measureText(priceLabel).width)+8;
  if(priceBoardWidth>54)rect(-priceBoardWidth/2,-22,priceBoardWidth,20,ink);
 }
 c.fillStyle='#fff7cc';c.fillText(priceLabel,0,-7);
 c.restore();
 if(screen&&Math.abs(screen.dx)<59&&screen.dy>12&&screen.dy<76)c.translate(0,12-screen.dy);
 rect(-48,-76,96,20,'#163f38ed');c.fillStyle='#fff4cd';c.font='bold 12px system-ui';
 c.fillText('E · '+(q.produce||industries[q.item].product),0,-62);c.restore()
}
