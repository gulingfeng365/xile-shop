// Replays original game renderers with isolated, reproducible poses.
// No data returned from live accounts is included.
import {createRequire} from 'node:module';
import {writeFileSync,mkdirSync} from 'node:fs';
import {once} from 'node:events';
import {join} from 'node:path';
import {automobile} from '../../../../site/city2d-vehicles.js';
import {drawConfirmedFlight} from '../../../../site/city2d-armory-ui.js';
import {measuredBuilding} from '../../../../site/city2d-orbit.js';
import {catalogItem} from '../../../../site/city2d-gear-catalog.js';
import {groundPitch,upright} from '../../../../site/city2d-projection.js';
import {surfaceConsequence,noise} from '../../../../site/city2d-rebuild-damage.js';
import {createImpactDisplay,drawCase,drawWallDamage,drawStrike} from '../../../../site/city2d-rebuild-impact-art.js';
const {createCanvas,Path2D}=createRequire(import.meta.url)('@napi-rs/canvas');
globalThis.Path2D=Path2D;
const dest=process.argv[2];mkdirSync(dest,{recursive:true});
const ink='#153a36',green='#145d4e',sand='#f8f4e9',paper='#fffcf4',gold='#f8c071',grey='#49635f';
const fill=(c,x,y,w,h,k)=>{c.fillStyle=k;c.fillRect(x,y,w,h)};
const label=(c,x,y,t,n,color=ink,weight=700)=>{
 c.fillStyle=color;c.font=weight+' '+n+'px "Noto Sans CJK SC"';c.fillText(t,x,y);
};
const line=(c,x,y,u,v,k,n)=>{c.strokeStyle=k;c.lineWidth=n;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()};
const mix=(x,y,a)=>x+(y-x)*a;
const ease=t=>.5-.5*Math.cos(Math.max(0,Math.min(1,t))*Math.PI);
const building={id:'demo-test',name:'演练场',rect:[247,-159,250,284],threshold:[360,125],
 facing:'S',spec:{kind:'nonresidential',levels:3,use:'industrial',type:'factory',label:'器材库'}};
const shot={kind:'shot',key:'shell-105',room:'street',x:0,y:0,dx:247,dy:25,at:12000,
 impact:{kind:'metal',x:247,y:25},item:{model:'pt91-twardy'}};
const struck=surfaceConsequence(shot,{lots:[building]});
const bearing=Math.atan2(shot.dy,shot.dx);
function release(age){
 const f=createImpactDisplay();
 const e={...shot,surface:struck,age};
 f.frame(age,shot.at+Math.floor(age),'street',age<0?[]:[struck],false,age<0?[]:[e]);
 return f;
}
function asphalt(c){
 fill(c,-2000,-840,4000,1680,'#abb5a5');
 for(let x=-1280;x<=960;x+=70){
  for(let y=-440;y<=420;y+=70)fill(c,x,y,69,69,['#d3d0bb','#d2cfb9','#d9d5bf'][Math.floor(3*noise(x+70,y))]);
 }
 fill(c,-1280,-166,1450,330,'#938f83');
 fill(c,-1280,-164,1450,325,'#efe0bd');
 fill(c,-1280,-152,1438,300,'#697371');
 for(let n=0;n<510;n++){
  const x=noise(100,n)*1180-1030,y=noise(909,n)*286-147;
  fill(c,x,y,.5+noise(42,n)*1.9,.6,n%2?'#b7c2ad7f':'#2b424077');
 }
 for(let i=-9;i<2;i++){
  const x=i*98;
  for(const y of [-127,127])fill(c,x,y,55,2.5,'#e5dfbc');
 }
 for(let i=-2;i<8;i++){
  const x=i*23;
  line(c,x,-151,x-18,-135,'#f0b350',5);
 }
 for(const d of [-20,20])for(let i=-56;i<0;i++){
  c.save();c.translate(i*7-48,d);c.rotate(.23);fill(c,0,-5,3.7,10,'#36454546');c.restore();
 }
 for(const y of [-122,94]){
  for(let x=190;x<238;x+=17)fill(c,x,y,12,3,'#faf2d5');
  fill(c,166,y-6,4,15,'#c98d45');
 }
}
function scene(c,x,y,w,h,age,{angle=-.47,zoom=1,focus=[104,0]}={}){
 c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
 c.translate(x+w/2,y+h*.56);c.scale(zoom,zoom);c.scale(1,groundPitch);c.rotate(angle);c.translate(-focus[0],-focus[1]);
 c.orbit=angle;
 const field=release(age);
 asphalt(c);
 field.drawGround(c,null,false);
 c.save();c.translate(372,125);upright(c);
 measuredBuilding(c,{measured:building},angle,0,[]);
 drawWallDamage(c,building,0,0,angle,c.fieldDamage?.get(building.id));c.restore();
 const vehicle=catalogItem(shot.item.model);
 const turret=bearing-(age<0?.56*(1-ease((age+940)/850)):0);
 automobile(c,0,0,.26,'#6c8156',false,vehicle.garageStyle,{spin:1.03,turretYaw:turret,cannonAge:age});
 if(age>=0&&age<680)drawConfirmedFlight(c,{...shot,age},upright);
 field.drawAir(c,false);
 c.restore();c.orbit=0;c.fieldDamage=null;
 return field;
}
function plate(c,x,y,w,text,n=16){
 fill(c,x,y,w,33,'#143b36ed');label(c,x+11,y+23,text,n,'#fdf9ea');
}
function materials(c,x,y,w,h){
 const items=[['stone','石材','#b1aca1'],['brick','砖墙','#b77455'],['metal','金属','#687e80'],['wood','木板','#b48050'],['glass','玻璃','#659da3']];
 for(const [i,[kind,name,color]] of items.entries()){
  c.save();c.translate(x+i*w/items.length,y);
  const span=w/items.length-10;
  fill(c,0,0,span,h,color);
  c.beginPath();c.rect(0,0,span,h);c.clip();
  if(kind==='wood')for(let j=0;j<28;j++){
   line(c,0,j*4,span,j*4+Math.cos(j)*3,'#79472880',.82+noise(j,5)*2.3);
  }
  if(kind==='glass')for(let j=0;j<9;j++)line(c,j*80,0,j*80-70,h,'#b5dde024',12);
  if(kind==='brick')for(let j=0;j<h/32;j++){
   fill(c,0,j*32,span,2.5,'#e3c9a6');
   for(let k=-1;k<5;k++)fill(c,k*62+j%2*31,j*32,2.5,32,'#e3c9a6');
  }
  if(kind==='metal')for(let k=0;k<6;k++)fill(c,k*39,0,2,h,'#243b4461');
  const q=surfaceConsequence({...shot,key:'chip'+kind,item:{model:'ak47'}});
  c.translate(span*.61,h*.5);c.scale(4.3,4.3);drawStrike(c,q,kind);c.restore();
  plate(c,x+i*w/items.length,y,51,name,14);
 }
}
function shells(c,x,y,w){
 for(const [i,[kind,title]] of [['short','手枪'],['rifle','步枪'],['long','长弹壳'],['hull','霰弹'],['tube','40 mm'],['tank120','120 mm'],['tank125','125 mm']].entries()){
  c.save();c.translate(x+w*(i+.5)/7,y);
  c.save();c.scale(8.1,8.1);drawCase(c,kind,-.18,0);c.restore();
  c.textAlign='center';label(c,0,57,title,16,grey);c.restore();
 }
}
function sheet(z=1){
 const canvas=createCanvas(1320*z,1160*z),c=canvas.getContext('2d');c.scale(z,z);
 fill(c,0,0,1320,1160,sand);fill(c,0,0,1320,86,ink);
 label(c,30,56,'抛壳、弹痕和战损',32,paper);label(c,993,52,'喜乐全国版   /   隔离场景回放',18,gold);
 scene(c,0,86,1320,408,345,{angle:-.47,zoom:2.26,focus:[100,-34]});
 plate(c,30,109,319,'PT-91 Twardy    ·    125 mm 坦克炮弹');
 const panels=[
  [75,[19,2],1.70,'01   炮管后坐'],[705,[-33,33],2.68,'02   炮塔抛壳'],[3850,[235,25],1.77,'03   弹坑与外墙受损']
 ];
 for(const [i,[age,focus,zoom,title]] of panels.entries()){
  const x=30+425*i;
  scene(c,x,512,410,228,age,{zoom,focus,angle:i===2?-.79:-.31});
  plate(c,x,512,i===0?132:i===1?153:188,title);
 }
 label(c,30,791,'五种表面上的步枪弹痕',22);
 label(c,1083,789,'局部放大   /   角色无血迹',15,grey);
 materials(c,30,808,1270,112);
 label(c,30,968,'七种弹壳',22);
 label(c,933,966,'气枪、火箭筒和投掷物不会生成弹壳',16,grey);
 fill(c,30,984,1260,148,paper);shells(c,30,1050,1260);
 writeFileSync(join(dest,z===1?'战损预览.png':'抛壳和战损.png'),canvas.toBuffer('image/png'));
}
function renderFrame(t){
 const c=film.getContext('2d');
 fill(c,0,0,1440,900,ink);
 let age,focus,angle,zoom,title,hint;
 if(t<5300){
  age=t-1130;focus=[105,-22];angle=mix(-.36,-.6,ease(t/5300));zoom=mix(2.61,2.93,ease(t/5300));
  title='主炮发射';hint=age<0?'已装填    5 / 5':age<164?'主炮后坐    4 / 5':age<2200?'发生爆炸    4 / 5':'外墙受损，弹坑区域减速';
 }else if(t<11100){
  age=(t-5720)*.25;focus=[-28,mix(-18,80,ease((age-200)/1240))];angle=mix(-.16,-.3,ease(age/1450));zoom=5.9;
  title='抛壳慢放';hint=age<60?'炮塔后部特写':age<180?'开启舱盖':age<860?'抛出空壳':'弹壳触地、翻滚后停下';
 }else{
  age=3650+t-11100;angle=mix(-1.03,-.72,ease((t-11100)/3600));zoom=mix(5,3.4,ease((t-11100)/3600));focus=[224,19];
  title='战损留痕';hint='修复前保留墙面裂损和地面弹坑';
 }
 const slow=t>=5300&&t<11100;
 scene(c,0,84,1440,714,age,{focus,angle,zoom});
 label(c,37,54,'喜乐    /    装备测试',26,paper);label(c,1127,52,'PT-91 Twardy    /    125 mm',21,gold);
 label(c,38,862,title,32,paper);label(c,253,861,hint,24,gold);
 label(c,1194,859,slow?'四分之一速  ·  回放':'隔离场景  ·  回放',18,sand);
 fill(c,0,794,1440*t/14700,4,gold);
 return film.data();
}
const film=createCanvas(1440,900);
if(process.argv[3]==='--film'){
 for(let n=0;n<441;n++){
  if(!process.stdout.write(renderFrame(n*1000/30)))await once(process.stdout,'drain');
 }
}else {sheet();if(process.argv[3]!=='--quick')sheet(2)}
