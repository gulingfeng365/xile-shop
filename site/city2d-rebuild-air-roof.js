// Shared by the two outdoor cameras and the aerial approach view. The
// caller has placed the origin at the measured roof's NW corner. No stamp,
// random source, DOM, or camera-specific offset is used here.
import {metre} from './city2d-grid.js';
import {toFloor} from './city2d-rebuild-block.js';
import {padRadiusM} from './city2d-rebuild-air-geometry.js';
import {airLocality} from './city2d-rebuild-air-place.js';
import {roofAt} from './city2d-rebuild-air-sites.js';

const ivory='#fff6cf',ink='#264953',apron='#267f7d',gold='#ffd568';
function box(c,k,x,y,w,h){
  c.fillStyle=k;c.fillRect(x,y,w,h);
}
function spot(c,k,x,y,r){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=k;c.fill();
}
function stripe(c,k,w,x,y,x1,y1){
  c.beginPath();c.moveTo(x,y);c.lineTo(x1,y1);
  c.strokeStyle=k;c.lineWidth=w;c.stroke();
}
function label(c,text,x,y,size,width,color){
  c.font='bold '+size+'px "Noto Sans CJK SC","Microsoft YaHei",sans-serif';
  c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;
  c.fillText(text,x,y,width);
}
function pad(c,[x,y],medical){
  c.save();c.translate(x,y);
  const r=padRadiusM*metre;
  spot(c,ink,0,0,r);spot(c,ivory,0,0,r-3);
  spot(c,medical?'#93494a':apron,0,0,r-9);
  // Painted non-slip radial panels and recessed perimeter lighting.
  for(let i=0;i<24;i++){
    c.rotate(Math.PI/12);
    stripe(c,'#0b313b43',2,0,0,0,r-10);
    if(!(i%2)){
      spot(c,'#153837',0,r-6,6);
      spot(c,medical?'#ffbd88':'#a3ffe8',0,r-6,4);
    }else box(c,ivory,-10,r-29,20,5);
  }
  for(const [radius,color,width] of [[176,'#184f5744',2],[131,medical?ivory:gold,9],[113,'#10394448',2]]){
    c.strokeStyle=color;c.lineWidth=width;
    c.beginPath();c.arc(0,0,radius,0,Math.PI*2);c.stroke();
  }
  if(medical){
    box(c,ivory,-40,-104,80,208);box(c,ivory,-104,-40,208,80);
  }
  const color=medical?'#ba443c':ivory,q=medical ? .59 : 1;
  c.save();c.scale(q,q);
  box(c,color,-62,-81,25,162);box(c,color,37,-81,25,162);box(c,color,-38,-11,76,22);
  c.restore();
  label(c,medical?'救援专用':'通航',0,162,21,110,ivory);
  c.restore();
}
function elevator(c,x,y){
  box(c,'#26424b40',x-21,y-52,61,56);
  box(c,ink,x-28,y-62,56,54);box(c,'#658180',x-25,y-59,50,47);
  box(c,ivory,x-24,y-57,48,33);box(c,'#adc1af',x-22,y-55,44,29);
  box(c,ink,x-18,y-24,36,15);box(c,'#a9e1d5',x-14,y-21,28,12);
  box(c,ink,x-1,y-21,2,12);
  for(let j=0;j<3;j++)box(c,'#638c8b',x-16,y-51+j*7,32,3);
}
function wind(c,x,y){
  spot(c,ink,x,y,11);spot(c,ivory,x,y,6);
  c.save();c.translate(x,y);c.rotate(.24);
  for(let k=0;k<6;k++)box(c,k%2?ivory:'#e15c39',k*10,-10+k,10,20-2*k);
  stripe(c,ink,3,0,-14,0,14);
  c.restore();
}
export function drawHelideck(c,site){
  c.save();
  const [,,w,h]=site.rect;
  switch(site.facing){
    case 'N':c.transform(-1,0,0,-1,w,h);break;
    case 'E':c.transform(0,-1,1,0,0,h);break;
    case 'W':c.transform(0,1,-1,0,w,0);break;
  }
  const W=Math.max(w,h),D=Math.min(w,h);
  const local=p=>toFloor(site,p);
  const [u,v]=local(site.ramp[0]),[hx,hy]=local(site.holding);
  const [cx,cy]=local(site.center),clinic=!!site.reserve;
  c.lineCap='butt';c.setLineDash([]);
  box(c,ink,0,0,W,D);box(c,ivory,2,2,W-4,D-4);box(c,'#a8b5a9',5,5,W-10,D-10);
  for(let i=12;i<W-5;i+=48)stripe(c,'#36555232',1.5,i,5,i,D-5);
  for(let j=12;j<D-5;j+=48)stripe(c,'#36555232',1.5,5,j,W-5,j);
  // Walk from the existing shaft to the public hold line. The aircraft
  // must be stopped before the passenger is permitted beyond this point.
  box(c,'#395e62',u-16,v-8,32,hy-v+24);
  for(const dx of [-13,13])stripe(c,gold,3,u+dx,v,u+dx,hy);
  for(let j=v+21;j<hy-18;j+=25){
    stripe(c,ivory,3,u-6,j,u,j+5);stripe(c,ivory,3,u,j+5,u+6,j);
  }
  pad(c,[cx,cy],false);
  if(clinic)pad(c,local(site.reserve),true);
  for(let i=hx-24;i>cx+145;i-=24)box(c,gold,i-13,hy-2,13,4);
  spot(c,ink,hx,hy,13);spot(c,gold,hx,hy,9);
  elevator(c,u,v);
  const middle=clinic?W/2:(u+W)/2;
  const width=clinic?278:264;
  box(c,'#22384344',middle-width/2+4,D-124,width,70);
  box(c,ink,middle-width/2,D-128,width,70);
  box(c,'#63d3c1',middle-width/2,D-128,8,70);
  label(c,clinic?'医院 · 通航入口':'文化馆 · 通航入口',middle,D-104,22,width-28,ivory);
  label(c,airLocality(site)+'  /  '+site.levels+'F ↑',middle,D-78,15,width-24,'#a6ded5');
  wind(c,clinic?u+66:W-95,62);
  c.restore();
}

export function drawAirRoof(c,lot,pin){
  const site=roofAt(lot,pin);
  if(!site)return false;
  drawHelideck(c,site);
  return true;
}
