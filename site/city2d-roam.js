import {column,row,width,height,offset,makeBlock} from './city2d-region.js?v=r62';

// A permanent address is independent of exploration order and cache eviction.
export const across=3360,deep=1300;
export const speed=660;
export const districts=[
  ['银杏路',0,0,'urban','银杏路站'],
  ['湖畔公园',1,1,'lake','湖心桥'],
  ['风车原',64,6,'field','麦田风车'],
  ['青松岭',210,82,'forest','山林瞭望塔'],
  ['南湾港',420,176,'coast','白帆灯塔'],
  ['红枫谷',1050,330,'forest','红枫山庄'],
  ['星野城',1715,42,'urban','星野天文台'],
  ['向阳农场',2200,792,'field','向阳牧场'],
  ['云港市',2795,410,'urban','云港天象馆'],
  ['杏仁镇',3110,865,'field','杏仁磨坊'],
  ['东海岸',3358,1298,'coast','日出灯塔']
];
function hash(n){
  n=Math.imul(n^(n>>>16),0x7feb352d);
  n=Math.imul(n^(n>>>15),0x846ca68b);
  return (n^(n>>>16))>>>0
}
export function district(i,j){
  if(i===1&&j===1)return districts[1];
  let found=0,best=Infinity;
  for(let n=0;n<districts.length;n++){
    if(n===1)continue;
    const [,a,b]=districts[n],d=(i-a)**2+(j-b)**2;
    if(d<best){best=d;found=n}
  }
  return districts[found]
}
const uses=['residential','retail','civic','office','education','residential','healthcare','retail'];
export function expand(world,years,register){
  const core=world.at,coreW=world.w,coreH=world.h,cache=new Map();
  function at(x,y){
    if(x<0||y<0||x>=world.w||y>=world.h)return;
    if(x<coreW&&y<coreH)return core(x,y);
    const i=column(x),j=row(y),key=10000+j*across+i;
    if(cache.has(key))return cache.get(key);
    const [name,a,b,zone,title]=district(i,j);
    const distance=Math.hypot(i-a,j-b);
    const center=distance===0;
    const dense=distance<(zone==='urban'?32:5)||(i%37<5&&j%23<5);
    const terrain=dense?'urban':zone==='urban'?'forest':zone==='coast'?'waterfront':zone==='forest'?'forest':'farmland';
    const plots=Array.from({length:4},(_,n)=>{
      const id=key*4+n,r=hash(id),plot={plotId:'road-'+id,terrain};
      const developed=r%100<(dense?84:17)+Math.min(12,years)||center;
      const use=uses[(r>>>8)%uses.length];
      return {plot,id,b:developed?{use,floors:2+r%7}:null}
    });
    if(!dense&&!plots.some(p=>p.b)&&hash(key)%3===0){
      plots[1].b={use:'retail',floors:1,name:zone==='field'?'田边小铺':zone==='coast'?'海鲜小铺':'林间驿站'}
    }
    if(center){
      plots[0].b={use:'civic',floors:1,name:title,height:240};
      plots[1].b={use:'retail',floors:2,name:name+'集市'};
      plots[2].b={use:'residential',floors:3,name:name+'民宿'};
    }
    const harbor=zone==='coast'&&j===b&&Math.abs(i-a)<=2;
    if(harbor)for(const plot of plots.slice(0,2))if(plot.b&&!plot.b.height)plot.b.floors=1;
    const tile=makeBlock(i,j,key,plots,world.venues);
    tile.rural=!dense;tile.zone=zone;tile.center=center;tile.area=name;
    if(harbor){
      tile.harbor=true;
      tile.trees=tile.trees.filter(([,v])=>v>190);
      tile.boxes=tile.boxes.filter(([,v,w])=>v>170||w>100);
      tile.boxes.push([0,0,337,154],[496,0,344,154]);
    }
    for(const lot of tile.lots)lot.zone=zone;
    if(cache.size>=256){
      const oldest=cache.keys().next().value,block=cache.get(oldest);
      cache.delete(oldest);
      register(block,false);
      for(const lot of block.lots)world.venues.delete(lot.plotId);
    }
    cache.set(key,tile);register(tile,true);
    return tile
  }
  return Object.assign(world,{w:across*width,h:deep*height-offset,at})
}
