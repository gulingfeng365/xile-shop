import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {wards,villages} from '../site/city2d-atlas.js';
import {streetTop,national,across,deep} from '../site/city2d-grid.js';
import {onRoad} from '../site/city2d-streets.js';
import {inland} from '../site/city2d-nation.js';
if(!national)throw Error('Set CITY_NATIONAL=1');
const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
const rows=new Map(),bad=[];
function check(i,j,label){
 const t=w.at(i*840+420,streetTop(j)+280);
 if(!t||t.lake||t.water||t.area==='境外水域')return;
 const r=rows.get(label)??{total:0,wide:0,spine:0,avenue:0,closed:0,canal:0,yard:0,other:0,buildings:0,door:0,box:0,noDoor:0};
 rows.set(label,r);
 r.total++;
 if(!t.fourLane){
  r[t.avenue?'avenue':t.network?.spine?'spine':t.network?.closed?'closed':t.place?.canal?'canal':t.busCourt?'yard':'other']++;
  return;
 }
 r.wide++;
 for(const l of t.lots){
  if(!l.use)continue;
  r.buildings++;
  const p=t.stops[l.plotId];
  if(!p){r.noDoor++;continue}
  if(onRoad(t,p[0],p[1])){r.door++;if(bad.length<5)bad.push([t.key,l.plotId,'door'])}
  const [x,y,width,height]=p[4];
  if(x<t.x+564&&x+width>t.x+276||y<t.y+584&&y+height>t.y+296){
   r.box++;if(bad.length<5)bad.push([t.key,l.plotId,'box'])
  }
 }
}
if(process.argv[2]==='grid'){
 const stride=Number(process.argv[3]||101);
 for(let j=0;j<deep;j+=stride)for(let i=(j*17+19)%stride;i<across;i+=stride){
  if(inland((i*840+420)/24000,(j*720+200)/24000))check(i,j,'grid')
 }
}else{
 for(const a of [...wards,...villages]){
  const n=a.village?5:12,h=Math.floor(n/2);
  for(let y=-h;y<n-h;y++)for(let x=-h;x<n-h;x++)check(a.i+x,a.j+y,a.village?'villages':'wards')
 }
}
console.log(JSON.stringify({rows:Object.fromEntries(rows),bad}))
