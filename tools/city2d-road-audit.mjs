// Offline QA only. Compare the street networks in a common local frame.
import {avenues} from '../site/city2d-corridors.js';
import {spines} from '../site/city2d-network.js';
import {cityNames,expansion} from '../site/city2d-cities.js';
import {expand} from '../site/city2d-roam.js';
import {region,simulate,originY,width} from '../site/city2d-region.js';
const world=expand(region(simulate(0)),0,()=>{});
const out=['<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="780" font-family="Noto Sans CJK SC,sans-serif" fill="#21463d">',
 '<rect width="1440" height="780" fill="#faf4e5"/>',
 '<text x="39" y="53" font-weight="bold" font-size="30">十城街道规划</text>',
 '<text x="39" y="89" font-size="18">各取 72 × 60 街区，北向朝上。白点表示电车站，细线表示成对的步行街端点。</text>'];
const line=(x,y,u,v,color,w)=>out.push('<path d="M'+x+' '+y+'L'+u+' '+v+'" stroke="'+color+'" stroke-width="'+w+'"/>');
for(const [i,label] of ['南北干道','快速路','电车大道','沿河地段','步行街'].entries()){
 const x=640+i*150;
 line(x,46,x+27,46,['#37685a','#b45130','#b4881d','#6eacc3','#834a7a'][i],5);
 out.push('<text x="'+(x+35)+'" y="52" font-size="17">'+label+'</text>')
}
for(const [city,name] of cityNames.entries()){
 const axes=spines.filter(s=>s.city===city),[tram,fast]=avenues.filter(a=>a.city===city);
 const {left}=tram,{top}=axes[0],layout=expansion[city-3]?.layout??['文教街区','港埠货运','茶山湖岸'][city];
 out.push('<g transform="translate('+(39+city%5*279)+' '+(150+Math.floor(city/5)*318)+')">',
  '<text font-size="22" font-weight="bold">'+name+'</text><text x="91" font-size="16">'+layout+'</text>',
  '<rect y="18" width="252" height="210" rx="6" fill="#ede3c9"/>');
 const x=n=>(n-left+.5)*3.5,y=n=>18+(n-top+.5)*3.5;
 for(let i=left;i<left+72;i++)for(let j=top;j<top+60;j++){
  const b=world.at(i*width,originY(j));
  if(b.place?.canal&&!b.avenue)line(x(i)-1.75,y(j),x(i)+1.75,y(j),'#6eacc3',1.8);
  if(b.network?.closed===1)line(x(i),y(j),x(i),y(j+1),'#834a7a',1.6)
 }
 for(const axis of axes)line(x(axis.i),18,x(axis.i),228,'#37685a',4);
 line(0,y(fast.j),252,y(fast.j),'#b45130',5);
 line(0,y(tram.j),252,y(tram.j),'#b4881d',6);
 for(const s of tram.stops)out.push('<circle cx="'+x(s.i)+'" cy="'+y(tram.j)+'" r="1.9" fill="white"/>');
 out.push('<text y="256" font-size="16">'+axes.length+' 条干道 · '+tram.road+' / '+fast.road+'</text></g>')
}
console.log(out.join('\n')+'\n</svg>');
