// Leased-home artwork from team/build-v1 62cfb73; plot and suite rendering excluded.
import {catalog,rect,wallRects,rooms} from './city2d-build-model.js';

const cream='#fff5d6', walnut='#764532', honey='#e9a85e', ink='#2e4847', shade='#673c2933';
const floorUnder=['#cf925f','#945740','#d3af8f','#7ba49b'],floorTiles=['#efb97f','#b77751','#f6dfb8','#add3bc'];

function brushes(c){
  function box(x,y,w,h,color,r=0){
    c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
  }
  function oval(x,y,w,h,color,angle=0){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,angle,0,Math.PI*2);c.fill();
  }
  function poly(color,...points){
    c.fillStyle=color;c.beginPath();
    for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
    c.closePath();c.fill();
  }
  function label(s,x,y,size,color,max){
    c.textAlign='center';c.textBaseline='middle';c.font='bold '+size+'px "Noto Sans CJK SC",sans-serif';
    c.fillStyle=color;c.fillText(s,x,y,max);
  }
  return {box,oval,poly,label};
}

// Draw each sprite in its unrotated footprint. Keep shadows in world space.
function furniture(c,b,item){
  const {box,oval,poly}=b;
  const [x,y,w,h]=rect(item), base=catalog[item.kind];
  box(x+4,y+6,w,h,shade,6);box(x+1,y+3,w,h,'#552d2544',5);
  c.save();c.translate(x+w/2,y+h/2);c.rotate(item.r*Math.PI/2);c.translate(-base.w/2,-base.h/2);
  switch(item.kind){
    case 'sofa':
      box(0,0,72,32,'#275e57',7);box(1,1,70,27,'#458477',6);
      for(const u of [9,37]){
        box(u,8,26,20,'#77bd9f',4);box(u,8,26,17,'#a2d4ac',4);
        box(u-2,0,30,13,'#326e62',5);box(u-2,0,30,10,'#72b89c',5);
        box(u+1,1,23,2,'#aff0c555',1);
      }
      for(const u of [1,63])box(u,7,8,20,'#83cba8',4);
      c.translate(17,14);c.rotate(-.23);box(-7,-7,14,14,'#c87a42',3);box(-7,-8,14,13,'#ffcb59',3);
      poly(cream,-4,-2,0,-6,4,-2,0,2);
      break;
    case 'bed':
      box(0,0,52,68,walnut,5);box(2,1,48,63,honey,4);box(4,5,44,57,cream,4);
      for(const u of [6,27]){
        box(u,7,19,14,'#dec5a8',4);box(u,6,19,12,'#fffef0',4);
      }
      box(2,21,48,43,'#a54332',5);box(2,21,48,39,'#e47957',5);
      for(let i=0;i<3;i++)for(let j=0;j<4;j++){
        const u=8+j*11,v=34+i*10;
        poly('#ffc679',u-3,v,u,v-3,u+3,v,u,v+3);
      }
      box(2,20,48,10,'#b35040',4);box(2,19,48,9,'#ffb287',4);box(5,20,42,2,'#ffdfbc',1);
      break;
    case 'table':
      box(0,0,48,32,walnut,5);box(1,0,46,28,'#bc7040',5);box(1,-1,46,26,'#f2b668',5);
      for(const v of [5,13,21])box(4,v,40,1,'#9b492b35');
      box(8,6,13,16,'#39746a',2);box(9,17,12,3,cream,1);box(10,8,8,2,'#ffdb87');
      oval(34,12,6,6,shade);oval(37,10,3,2,cream);oval(33,10,5,5,cream);oval(33,10,3,3,walnut);
      break;
    case 'chair':
      box(1,1,18,19,walnut,4);box(2,2,16,15,honey,3);box(4,4,12,11,'#ef835a',3);
      box(0,0,20,6,walnut,3);box(1,0,18,4,'#f8bf73',2);
      break;
    case 'tv':
      box(0,0,52,16,walnut,3);box(1,0,50,12,honey,2);box(16,6,20,5,ink,2);
      box(3,-7,46,16,'#222d33',2);box(5,-5,42,11,'#385569');
      poly('#679199',5,-5,29,-5,18,6,5,6);poly('#90b9bc',33,-5,38,-5,27,6,22,6);
      oval(44,7,1,.7,'#ff916d');
      break;
    case 'plant':
      oval(12,13,11,11,'#ac5639');oval(12,11,11,10,'#fcaa67');oval(12,11,9,8,walnut);
      for(let j=0;j<9;j++){
        const a=j*2.4,d=9-j*.75;
        oval(12+d*Math.cos(a),10+d*Math.sin(a),7,3.8,['#28654f','#4d9957','#91bb50'][Math.floor(j/3)],a);
      }
      oval(11,9,4,2,'#d3e677',-.8);
      break;
    case 'lamp':
      oval(8,9,8,7,walnut);oval(8,7,7,6,honey);box(6,0,4,10,walnut);
      poly('#db8a31',-2,5,2,-7,14,-7,18,5);
      poly('#ffdb66',1,5,4,-7,11,-7,14,5);
      oval(8,5,10,3,cream);oval(8,-7,6,2,cream);
      break;
  }
  c.restore();
}

function windowBay({box,poly,oval},x){
  box(x-65,25,130,54,shade,4);box(x-62,23,124,52,walnut,4);
  box(x-59,26,118,46,'#94d8e5');
  oval(x+25,42,12,12,'#fffac0');
  for(let i=0;i<9;i++){
    oval(x-53+i*13,62+Math.sin(i)*5,13,10,'#99b45d');
    oval(x-54+i*13,59+Math.sin(i)*5,10,8,'#dfcf55');
  }
  for(const u of [-28,0,28])box(x+u-2,25,4,48,cream);
  box(x-60,46,120,3,cream);box(x-67,70,134,6,cream,2);
  for(const d of [-1,1]){
    const u=x+d*61;
    poly('#b44e38',u+d*6,23,u-d*22,23,u-d*7,53,u-d*14,78,u+d*7,78);
    poly('#ec8058',u,23,u-d*16,23,u-d*5,53,u-d*9,78,u,78);
    box(u-8,52,16,4,'#ffce63',2);
  }
  box(x-72,19,144,5,walnut,2);
  for(const u of [-72,72])oval(x+u,21,4,4,honey);
}

function floorPattern({box,oval,poly},plan,left,top,w,h){
  const wood=plan.floor<2, dy=wood?22:40, dx=wood?130:40;
  box(left,top,w,h,floorUnder[plan.floor]);
  for(let i=0;i*dy<h;i++){
    const y=top+i*dy;
    for(let x=left-6-(wood?i*53%dx:0);x<left+w;x+=dx){
      box(x,y,dx-1,dy-1,floorTiles[plan.floor],wood?1:3);
      box(x,y,dx-1,2,'#ffefc639');
      if(wood){
        const n=(x*13+i*27+2000)%47;
        box(x+4+n,y+6,24+n,1.5,'#ffeccc45',1);
        box(x+62-n,y+15,53,1,'#89372324');
        if(n<9)oval(x+86,y+13,6,2,'#7a41172b');
      }else poly('#fffde375',x-5,y,x,y-5,x+5,y,x,y+5);
    }
  }
}

function interior(c,b,plan,trim,paper){
  const {box,poly,oval}=b;
  box(0,0,840,560,ink);box(6,4,828,551,walnut,10);box(10,7,820,542,trim,8);
  box(23,15,794,77,paper,3);
  for(let i=26;i<815;i+=14)box(i,16,4,71,'#fff9d84f');
  box(22,80,796,10,walnut);box(22,80,796,4,honey);
  c.save();c.beginPath();c.rect(26,90,788,435);c.clip();
  floorPattern(b,plan,26,90,788,435);
  box(26,90,788,13,shade);box(26,90,12,435,shade);box(804,90,10,435,shade);
  for(const x of [136,704]){
    for(const u of [-49,3]){
      poly('#fff9c750',x+u,90,x+u+45,90,x+u+78,158,x+u+33,158);
      poly('#fff9c740',x+u+36,165,x+u+81,165,x+u+101,207,x+u+56,207);
    }
  }
  c.restore();
  for(const x of [136,704])windowBay(b,x);
  // Framed landscape and small brass clock.
  box(368,25,104,48,shade,4);box(366,22,104,48,walnut,4);box(369,25,98,42,cream);
  box(373,29,90,34,'#ffcd87');oval(432,41,8,8,'#fff8ba');
  poly('#689b85',373,58,397,34,426,63,373,63);
  poly('#357565',390,63,417,46,433,55,452,42,463,51,463,63);
  oval(544,47,22,22,shade);oval(542,44,21,21,walnut);oval(542,44,17,17,cream);
  poly(ink,532,37,542,42,551,33,543,47,540,47);oval(542,44,2,2,honey);
  for(const x of [10,812])box(x,83,18,448,trim,3);
  box(18,525,804,6,walnut);box(18,531,804,3,'#ffffff66');
  box(371,475,98,53,walnut,6);box(373,475,94,49,'#418271',5);
  box(377,479,86,41,'#f9d484',4);box(379,481,82,37,'#357162',3);
  b.label('出 门 ↓',420,500,16,cream,78);
}

function materials(plan){
  const trim=['#ac6a44','#f8e7bf','#417761','#405676'][plan.ceiling];
  const paper=['#ffda93','#a7dac2','#ffc2ac','#accce3'][plan.paper];
  return {trim,paper};
}

// Lightweight eye-view profiles sit inside the exact collision footprints.
// Dimensions and physical doors are always from the confirmed room layout.
const eyeProfiles={
 sofa:[[0,0,1,1,0,15,'#458477'],[0,0,1,.24,15,28,'#326e62']],
 bed:[[0,0,1,1,0,12,'#764532'],[0,.30,1,.70,12,17,'#e47957'],[0,0,1,.30,12,18,cream]],
 table:[[.08,.08,.84,.84,0,17,'#9c5935'],[0,0,1,1,17,22,honey]],
 chair:[[.12,.12,.76,.76,0,11,'#764532'],[0,0,1,1,11,15,'#ef835a'],[0,0,1,.24,15,27,'#f8bf73']],
 lamp:[[0,0,1,1,0,5,'#764532'],[.38,.38,.24,.24,5,33,'#a75e33'],[.07,.07,.86,.86,33,44,'#ffdb66']],
 plant:[[0,0,1,1,0,11,'#ac5639'],[.06,.06,.88,.88,11,28,'#4d9957']],
 tv:[[0,0,1,1,0,13,'#764532'],[.06,.22,.88,.56,13,33,'#385569']]
};
function turnedBox([x,y,w,h],width,height,turn){
 switch(turn){
  case 1:return [height-y-h,x,h,w];
  case 2:return [width-x-w,height-y-h,w,h];
  case 3:return [y,width-x-w,h,w];
  default:return [x,y,w,h]
 }
}
export function homeEyeLayout(plan){
 const {trim,paper}=materials(plan);
 return {floor:floorTiles[plan.floor],floorEdge:floorUnder[plan.floor],paper,trim,
  walls:plan.walls.flatMap(wallRects),
  objects:plan.items.filter(o=>!o.stored).map(o=>{
   const {w,h}=catalog[o.kind];
   const parts=eyeProfiles[o.kind].map(([x,y,width,height,base,top,color])=>{
    const [u,v,d,e]=turnedBox([w*x,h*y,w*width,h*height],w,h,o.r);
    return {box:[o.x+u,o.y+v,d,e],base,top,color}
   });
   return {id:o.id,kind:o.kind,box:rect(o),parts}
  })
 }
}

export function paintHome(ctx,plan,off=new Set()){
  ctx.save();
  const b=brushes(ctx),finish=materials(plan);
  interior(ctx,b,plan,finish.trim,finish.paper);
  furnish(ctx,b,plan,off,finish);
  ctx.restore();
}

function furnish(ctx,b,plan,off,{trim,paper}){
  const {box,label}=b;
  for(const wall of plan.walls){
    if(wall.door!=null){
      const {x,y,door,vertical}=wall;
      if(vertical)box(x,y+door-30,8,60,'#fff2b777');
      else box(x+door-30,y,60,8,'#fff2b777');
    }
    for(const [x,y,w,h] of wallRects(wall)){
      box(x+4,y+6,w,h,shade,2);box(x,y-3,w,h+4,walnut,2);
      box(x+1,y-2,w-2,h+1,paper,1);box(x,y-6,w,h,trim,2);
      box(x+1,y-6,w-2,2,'#ffffff88',1);
    }
  }
  for(const item of plan.items){
    if(item.stored)continue;
    if(item.kind==='lamp'&&!off.has(item.id)){
      const [x,y]=rect(item), light=ctx.createRadialGradient(x+8,y,2,x+8,y,66);
      light.addColorStop(0,'#fffdb4cc');light.addColorStop(1,'#ffdc6300');
      box(x-58,y-66,132,132,light);
    }
    furniture(ctx,b,item);
  }
  if(Object.keys(plan.labels).length){
    const occupied=plan.items.filter(item=>!item.stored).map(rect).concat(plan.walls.flatMap(wallRects));
    for(const {id,x,y} of rooms(plan)){
      const name=plan.labels[id];
      if(!name)continue;
      const width=Math.min(142,24+14*name.length);
      // Leave nearby furniture visible without crossing a partition.
      const offsets=[[0,0],[0,28],[0,-28],[0,56],[0,-56]];
      if(suite)for(const dx of [30,-30,60,-60,90,-90])offsets.push([dx,0]);
      const [dx,dy]=offsets.find(([a,d])=>{
        const cx=x+a,cy=y+d;
        if(cy<104||cy>511)return false;
        if(occupied.some(([u,v,w,h])=>cx+width/2>u&&cx-width/2<u+w&&cy+16>v&&cy-16<v+h))return false;
        return !plan.walls.some(w=>w.vertical
          ? a&&y>=w.y&&y<=w.y+w.length&&Math.min(x,cx)<w.x+8&&Math.max(x,cx)>w.x
          : x>=w.x&&x<=w.x+w.length&&Math.min(y,cy)<w.y+8&&Math.max(y,cy)>w.y);
      })??[0,0];
      box(x+dx-width/2,y+dy-12,width,24,'#254c44db',10);
      label(name,x+dx,y+dy,14,cream,width-12);
    }
  }
}
