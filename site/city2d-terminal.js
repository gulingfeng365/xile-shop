import {upright} from './city2d-projection.js';

const ink='#204944',cream='#fff1cb',sun='#e6a344',teal='#287574';
function box(c,x,y,w,h,fill,r=0){
 c.fillStyle=fill;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
}
function poly(c,color,...pts){
 c.beginPath();for(let j=0;j<pts.length;j+=2)c.lineTo(pts[j],pts[j+1]);
 c.closePath();c.fillStyle=color;c.fill()
}
function label(c,x,y,value,size=14,color=cream){
 c.font='bold '+size+'px sans-serif';c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';c.fillText(value,x,y)
}
function dot(c,x,y,r,fill){c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
function sky(c,t){
 const g=c.createLinearGradient(0,0,0,128);
 g.addColorStop(0,'#75bbd3');g.addColorStop(1,'#fbe9c8');box(c,0,0,450,128,g);
 dot(c,367,38,20,'#fff1bd');
 for(let n=0;n<7;n++){
  const x=(n*95+610-t*.017%665)%665-95,y=14+n%3*15;
  box(c,x,y,56,9,'#fff9e4',6);dot(c,x+19,y,9,'#fff9e4');dot(c,x+34,y,6,'#fff9e4')
 }
 for(let i=0;i<16;i++){
  const x=i*36-t*.04%36;
  box(c,x,99-i%5*6,34,50,'#9cbcaf',3);
  box(c,x,99-i%5*6,10,50,'#819f99');
  box(c,x+14,105-i%5*6,14,4,'#eed7a5')
 }
}
function plane(c,x,y){
 c.save();c.translate(x,y);
 poly(c,'#7299ac',-58,-5,-110,-50,-88,-50,17,-6);
 poly(c,'#236560',-128,0,-153,-44,-130,-44,-89,-3);
 poly(c,sun,-143,-31,-118,-27,-111,-20,-141,-24);
 c.beginPath();c.moveTo(-151,-5);c.lineTo(89,-13);c.quadraticCurveTo(111,-14,127,1);
 c.bezierCurveTo(158,10,138,21,100,21);c.lineTo(-86,19);c.quadraticCurveTo(-128,15,-151,-5);c.fillStyle='#fffae8';c.fill();
 poly(c,'#b4cccf',-127,8,137,10,122,18,91,22,-84,19);
 poly(c,teal,-147,-4,109,7,134,9,128,12,-117,9);
 poly(c,ink,95,-10,108,-9,122,0,99,-2);
 for(let i=0;i<19;i++)box(c,-83+i*9,-5,5,7,'#356578',2);
 box(c,78,-7,9,15,'#d7dbcf',2);
 poly(c,'#6b91a4',-19,10,34,11,-61,53,-88,51);
 poly(c,'#e5eadf',-16,9,34,9,-63,48,-86,47);
 poly(c,teal,-86,47,-92,36,-83,39,-68,48);
 box(c,2,19,36,14,teal,7);box(c,27,19,10,14,ink,6);box(c,29,21,6,10,'#7ab2ac',4);
 c.restore()
}
function train(c,t){
 for(const y of [98,110])box(c,0,y,450,4,'#4f5954');
 for(let x=-270;x<230;x+=238){
  box(c,x,48,236,46,'#f7f2df',9);box(c,x,60,236,18,'#264957');
  for(let k=0;k<10;k++)box(c,x+6+k*23,63,19,12,'#83babb',3);
  box(c,x,81,236,7,teal);box(c,x,91,236,9,'#6c8885');
  box(c,x+10,97,200,5,'#354943');
 }
 c.beginPath();c.moveTo(203,48);c.lineTo(282,48);c.bezierCurveTo(346,48,350,72,412,84);
 c.quadraticCurveTo(443,101,386,103);c.lineTo(203,99);c.fillStyle='#fff9e9';c.fill();
 poly(c,'#244853',208,60,289,60,296,76,208,78);
 poly(c,'#285060',300,52,328,57,367,77,320,70);
 poly(c,'#a3d4d5',315,56,328,59,353,72,325,67);
 poly(c,teal,202,81,319,81,408,90,301,88,202,88);
 poly(c,'#6b8786',202,91,423,95,388,104,202,101);
 for(let i=0;i<3;i++)box(c,218+i*24,63,19,12,'#83babb',3);
 box(c,382,84,19,4,'#ffda73',2);
 for(let i=0;i<24;i++)box(c,i*20-t*.45%20,111,11,4,'#a78161');
 for(let i=0;i<7;i++)box(c,i*80-t*.74%80,120,55,3,'#eeddb3')
}
export function distanceScene(canvas,t,mode){
 const c=canvas.getContext('2d');c.setTransform(2,0,0,2,0,0);
 sky(c,t);
 if(mode==='航空')plane(c,221,60+Math.sin(t*.0015)*4);
 else{box(c,0,96,450,32,'#887864');train(c,t)}
}
export function terminalHall(c,station,t){
 const air=station.mode==='航空',accent=air?'#277884':'#336494';
 c.save();box(c,0,0,840,560,'#e8d5b3');
 for(let j=180;j<560;j+=32)for(let i=0;i<840;i+=42)box(c,i,j,41,31,(j+i)%4?'#f7e7c8':'#f0dfbe');
 c.save();c.beginPath();c.rect(0,49,840,130);c.clip();c.translate(0,49);c.scale(1.9,1.04);sky(c,t);
 if(air){
  box(c,0,99,450,40,'#849396');box(c,0,117,450,3,cream);
  plane(c,(t*.014)%810-180,69)
 }else{
  box(c,0,96,450,32,'#87725d');
  c.translate(Math.sin(t*.0003)*65,0);train(c,t)
 }
 c.restore();
 for(let i=0;i<9;i++){box(c,i*105,46,7,137,ink);box(c,i*105,46,2,137,'#86a597')}
 box(c,0,0,840,52,ink);box(c,0,47,840,5,sun);
 label(c,420,24,station.name+'  ·  '+(air?'国内出发':'高速铁路'),23);
 for(const x of [70,469]){
  box(c,x+5,317,301,30,'#795a3844',8);
  for(let n=0;n<7;n++){
   const u=x+n*43;
   box(c,u+6,321,6,20,ink);box(c,u+28,321,6,20,ink);
   box(c,u,298,39,34,'#9b673e',5);box(c,u,294,39,30,'#dfa668',5);
   box(c,u,290,39,15,'#c48048',4);box(c,u,290,39,3,'#f5c892',2)
  }
 }
 for(const x of [145,535]){
  c.save();c.translate(0,-47);
  box(c,x,222,142,21,'#613e2e33',9);box(c,x,198,142,34,ink,4);box(c,x,190,142,32,accent,6);
  label(c,x+71,206,air?'值机服务':'问询服务',15);c.restore()
 }
 for(const x of [311,516]){
  box(c,x,175,12,60,ink,4);box(c,x+2,175,6,59,'#88aba5',2);dot(c,x+6,181,4,sun)
 }
 box(c,302,124,236,50,ink,8);box(c,304,124,232,4,sun);
 label(c,420,150,air?'A  登机口  ↑':'01  检票口  ↑',20);
 box(c,105,421,146,48,accent,8);label(c,178,445,'换乘查询  →',17);
 for(const y of [258,300,344,388])poly(c,'#c59659',407,y+9,420,y,433,y+9,420,y+5);
 box(c,338,505,164,41,ink,9);label(c,420,526,'出口  ↓',17);c.restore()
}
export function stationSign(c,tile){
 const entry=tile.stops['metro-'+tile.key],q=tile.terminal||tile.subway;
 if(!entry||!q||tile.terminal&&!c.orbit)return;
 const [x,y]=entry;
 c.save();c.translate(x,y);upright(c);
 const wide=tile.terminal?176:108;
 for(const n of [-1,1]){
  box(c,n*(wide/2-7)-3,-52,6,43,ink);box(c,n*(wide/2-7)-2,-52,2,43,'#94b2a5')
 }
 box(c,-wide/2,-60,wide,31,ink,6);box(c,2-wide/2,-58,wide-4,24,q.mode==='高铁'?'#326299':'#24756d',4);
 label(c,0,-46,(tile.terminal?(q.mode==='航空'?'✈  ':'G  '):'M  ')+q.name,14);
 box(c,-wide/2+8,-34,wide-16,2,sun);
 c.restore()
}
