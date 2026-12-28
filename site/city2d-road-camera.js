import {cameraAt,cameraFoot,directions} from './city2d-junction.js';
import {streetSurface} from './city2d-streets.js';
import {roadDetails} from './city2d-network.js';
import {boulevard} from './city2d-boulevard.js';
import {automobile} from './city2d-vehicles.js?v=w63owner2-r338-r849-transport-qa-v1';
import {colors} from './city2d-fleet.js';
import {upright,groundPitch} from './city2d-projection.js';

function box(c,x,y,w,h,color,r=0){
 c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
}
export function drawCameras(c,node,actors){
 for(let dir=0;dir<4;dir++){
  const {x,y}=cameraAt(node,dir);
  actors.push({x,y,range:90,draw(){
   c.save();c.translate(x,y);upright(c);
   const angle=dir*Math.PI/2+(c.orbit||0);
   const d=Math.cos(angle)>=0?1:-1;
   c.scale(d,1);
   box(c,...cameraFoot,'#54635e',2);
   box(c,-2,-71,4,68,'#42595a',1);
   box(c,-14,-70,16,4,'#465959',1);
   box(c,-20,-80,22,12,'#284044',3);
   box(c,-19,-80,21,9,'#f6ecd1',2);
   box(c,-21,-81,24,3,'#c4cbbb',1);
   box(c,-21,-78,7,8,'#142f36',2);
   box(c,-20,-77,3,4,'#6cbecc',1);
   box(c,-9,-76,3,3,'#df583e',1);
   c.restore()
  }})
 }
}

// Immutable event frame, rasterised from server-captured street geometry and
// vehicle poses. Never read the player canvas, a live clock or a local camera.
export function cameraImage(frame){
 const {node,dir,at,vehicles,lights}=frame,road=node.road;
 const mount=frame.mount??cameraAt(node,dir);
 const axis=dir%2,d=dir<2?1:-1;
 const side=(node.widths[axis]+(axis?0:node.median))/2;
 const cx=node.x+(axis?-side:-node.bars[axis])*d;
 const cy=node.y+(axis?-node.bars[axis]:side)*d;
 const angle=Math.atan2(mount.x-cx,mount.y-cy);
 const img=document.createElement('canvas');img.width=800;img.height=476;
 const c=img.getContext('2d');
 box(c,0,0,800,476,'#a7c680');
 const tile={x:road.x,y:road.y,area:road.area,roadTier:road.roadTier,dy:road.dy,place:{bend:road.bend,city:road.city},
  avenue:road.avenue,network:road.spine?{spine:{name:road.name||'城市主干道',number:road.number||0},edge:road.edge}:null};
 const scale=axis||!road.avenue?3.35:2.65;
 c.save();c.translate(400,260);c.scale(scale,scale*groundPitch);c.rotate(angle);c.orbit=angle;
 c.translate(road.x-cx,road.y-cy);
 if(road.avenue)boulevard(c,tile,true);else streetSurface(c,tile);
 roadDetails(c,tile);
 const depth=v=>v.x*Math.sin(angle)+v.y*Math.cos(angle);
 for(const v of [...vehicles].sort((a,b)=>depth(a)-depth(b))){
  automobile(c,v.x-road.x,v.y-road.y,v.angle,colors[v.paint]||colors[0],v.brake,v.style,
   {time:at/50,livery:v.livery,spin:v.x/8,working:v.working})
 }
 c.restore();
 box(c,0,0,800,54,'#123632ed');
 box(c,0,424,800,52,'#123632ed');
 c.fillStyle='#fff6db';c.font='bold 22px system-ui';
 c.fillText('固定机位  '+mount.id,18,35);
 c.fillText(directions[dir]+'  ·  停止线',592,35);
 for(let i=0;i<3;i++){
  c.fillStyle=lights[axis]===i?['#ff6147','#ffc936','#76ed89'][i]:'#486159';
  c.beginPath();c.arc(713+32*i,451,11,0,Math.PI*2);c.fill()
 }
 c.fillStyle='#fff6db';c.font='bold 21px monospace';
 c.fillText('世界第 '+(1+Math.floor((at+28800000)/86400000))+' 天  '+new Date(at+28800000).toISOString().slice(11,23),18,458);
 c.fillText(frame.mode+' · 红灯',505,458);
 return img.toDataURL('image/png')
}
