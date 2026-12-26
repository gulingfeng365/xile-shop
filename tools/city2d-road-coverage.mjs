import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {streetTop,national,blockKey} from '../site/city2d-grid.js';
import {routes,seats} from '../site/city2d-nation-data.js';
import {urbanFootprint} from '../site/city2d-nation.js';
if(!national)throw Error('Set CITY_NATIONAL=1');
const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
const count=()=>({total:0,wide:0,collector:0,special:0,narrow:0,doors:0,blocked:0});
const urban=seats.map(count),highways=[count(),count(),count(),count()];
function check(i,j,c){
 const t=w.at(i*840+420,streetTop(j)+280);
 if(!t||t.lake||t.water||t.area==='境外水域')return;
 c.total++;
 if(t.fourLane)c.wide++;
 else if(t.network?.spine||t.avenue)c.collector++;
 else if(t.network?.closed||t.busCourt||t.harbor||t.portBasin)c.special++;
 else c.narrow++;
 if(t.fourLane)for(const l of t.lots){
  if(!l.use)continue;
  c.doors++;
  const p=t.stops[l.plotId];
  if(!p||Math.abs(p[0]-t.x-420)<144||Math.abs(p[1]-t.y-440)<144)c.blocked++;
 }
}
const visited=new Set();
for(const [level,,path] of routes){
 for(let n=1;n<path.length;n++){
  const [x,y]=path[n-1],[a,b]=path[n];
  const steps=Math.ceil(Math.hypot(x-a,y-b)/.012);
  for(let k=0;k<=steps;k++){
   const i=Math.floor((x+(a-x)*k/(steps||1))/.035),j=Math.floor((y+(b-y)*k/(steps||1))/.030);
   const key=blockKey(i,j);if(visited.has(key))continue;
   visited.add(key);check(i,j,highways[level])
  }
 }
}
console.log(JSON.stringify({highways}));
visited.clear();
for(const [city,{area,center:[x,y]}] of seats.entries()){
 const r=Math.sqrt(area/Math.PI)*1.76+.05;
 for(let j=Math.floor((y-r)/.03);j<=(y+r)/.03;j++)for(let i=Math.floor((x-r)/.035);i<=(x+r)/.035;i++){
  if(urbanFootprint(i,j)?.city===city)check(i,j,urban[city])
 }
 console.log(JSON.stringify({city,...urban[city]}))
}
console.log(JSON.stringify(urban.reduce((a,c)=>{for(const k in a)a[k]+=c[k];return a},count())))
