// North-up navigation display. Range, coastline, relief cells, city centres,
// course and aircraft point share the national frame. Aircraft and destination
// symbols stay legible at chart scale; they do not define landing clearances.
import {metre as m,pixelsPerKm} from './city2d-grid.js';
import {land,seats} from './city2d-nation-data.js';
import {cityNames} from './city2d-cities.js';
import {airGap} from './city2d-rebuild-air-geometry.js';
import {terrainCell,vectorBearing} from './city2d-rebuild-air-space.js';
import {box,dot,line,type,poly,ink,jade,ivory,gold,fade,clamp,distanceText} from './city2d-rebuild-air-art.js';

const swatches=['#4f9384','#599886','#67a384','#7cb087','#93b887','#a6bb86',
  '#bcc18b','#c7bb8c','#d0b28d','#cc9e7f','#b58873','#a47c6d','#af9686','#bcb3a4','#e0d8c4'];
function relief(c,xy,boxM,ppm){
  const [x0,y0,x1,y1]=boxM;
  const n=4000*m,L=Math.floor(x0/n)-1,R=Math.ceil(x1/n)+1,U=Math.floor(y0/n)-1,B=Math.ceil(y1/n)+1;
  const h=(i,j)=>terrainCell([(i+.5)*n,(j+.5)*n]);
  const ramp=v=>swatches[clamp(Math.round(Math.sqrt(Math.max(0,v)/18)),0,swatches.length-1)];
  const scale=4000*ppm;
  for(let j=U;j<=B;j++)for(let i=L;i<=R;i++){
    const top=h(i,j),low=h(i+1,j+1);
    const [x,y]=xy((i+.5)*n,(j+.5)*n);
    const east=h(i+1,j),south=h(i,j+1);
    const field=fade(c,x,y,x+scale,y+scale,ramp(top),ramp((east+south+top+low)/4),ramp(low));
    box(c,field,x-.5,y-.5,scale+1,scale+1);
    // Interpolated contour marks aid orientation only. Collision protection
    // always uses the conservative maximum, not the display interpolation.
    const z=[top,east,low,south,top],v=[[x,y],[x+scale,y],[x+scale,y+scale],[x,y+scale],[x,y]];
    for(let t=Math.ceil(Math.min(...z)/100)*100;t<Math.max(...z);t+=100){
      const crossings=[];
      for(let k=0;k<4;k++){
        if((z[k]>t)===(z[k+1]>t))continue;
        const q=(t-z[k])/(z[k+1]-z[k]);
        for(const dim of [0,1])crossings.push(v[k][dim]+q*(v[k+1][dim]-v[k][dim]));
      }
      if(crossings.length===4)line(c,'#214e4c4d',.8,...crossings);
      else if(crossings.length===8){
        line(c,'#214e4c4d',.8,...crossings.slice(0,4));
        line(c,'#214e4c4d',.8,...crossings.slice(4));
      }
    }
  }
}

export function drawAirChart(c,{w,h,p,route,fromName,toName,radiusM=500,focusM,courseColor=gold}){
  const a=route[0],b=route.at(-1);
  const metres=airGap(a,b);
  const span=focusM??clamp(metres*.73,8000,26000),ppm=Math.min(w,h)/span;
  const x0=p[0]-w*m/(2*ppm),y0=p[1]-h*m/(2*ppm);
  const x1=p[0]+w*m/(2*ppm),y1=p[1]+h*m/(2*ppm);
  const xy=(x,y)=>[(x-x0)*ppm/m,(y-y0)*ppm/m];
  c.save();
  c.beginPath();c.rect(0,0,w,h);c.clip();
  box(c,'#468994',0,0,w,h);
  c.save();
  c.beginPath();
  for(const polygon of land)for(const ring of polygon){
    for(let k=0;k<ring.length;k++){
      const [px,py]=ring[k],[x,y]=xy(px*pixelsPerKm,py*pixelsPerKm);
      if(!k)c.moveTo(x,y);else c.lineTo(x,y);
    }
    c.closePath();
  }
  c.strokeStyle='#c8efe4';c.lineWidth=4;c.stroke();
  c.clip('evenodd');
  relief(c,xy,[x0,y0,x1,y1],ppm);
  c.restore();
  const pitch=ppm*1000>=24?1000:5000;
  for(let x=Math.ceil(x0/(m*pitch))*m*pitch;x<=x1;x+=m*pitch){
    const u=xy(x,y0)[0];
    line(c,'#173f4524',.9,u,0,u,h);
  }
  for(let y=Math.ceil(y0/(m*pitch))*m*pitch;y<=y1;y+=m*pitch){
    const v=xy(x0,y)[1];
    line(c,'#173f4524',.9,0,v,w,v);
  }
  for(const [i,seat] of seats.entries()){
    const [x,y]=xy(...seat.center.map(q=>q*pixelsPerKm));
    if(x<48||x>w-48||y<20||y>h-20)continue;
    dot(c,ivory,x,y,4.5);dot(c,ink,x,y,3);
    type(c,cityNames[i],x,y+15,11,ink,'center',84);
  }
  const axis=route.flatMap(q=>xy(...q));
  c.lineCap='round';c.lineJoin='round';
  line(c,'#103e4c3b',Math.max(8,2*radiusM*ppm),...axis);
  line(c,'#153f48',5,...axis);
  c.setLineDash([10,6]);line(c,courseColor,2,...axis);c.setLineDash([]);
  for(const [q,label,color] of [[a,fromName,ivory],[b,toName,gold]]){
    const [x,y]=xy(...q);
    if(x<-30||y<-30||x>w+30||y>h+30||Math.hypot(x-w/2,y-h/2)<30)continue;
    dot(c,ink,x,y,13);dot(c,color,x,y,10);dot(c,ink,x,y,4);
    const u=clamp(x,64,w-64),v=clamp(y-29,34,h-29);
    box(c,'#153d43f2',u-60,v-11,120,22,7);type(c,label,u,v,12,color,'center',110);
  }
  if(airGap(p,b)>400){
    c.save();c.translate(w/2,h/2);c.rotate(vectorBearing(p,b));
    const r=Math.min(h*.27,w*.27,122);
    poly(c,ink,r+10,0,r-6,8,r-6,-8);poly(c,gold,r+6,0,r-4,5,r-4,-5);c.restore();
  }
  const ruler=pitch*ppm,name=distanceText(pitch);
  if(h>230&&ruler<w*.35){
    box(c,'#153d43d9',12,h-94,Math.max(74,ruler+16),32,8);
    line(c,jade,1.6,20,h-75,20,h-71,20+ruler,h-71,20+ruler,h-75);
    type(c,name,20,h-84,10,ivory,'left',64);
  }
  c.restore();
}
