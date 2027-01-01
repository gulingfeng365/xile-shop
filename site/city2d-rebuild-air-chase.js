// Rigid three-axis exterior model in the same 24 units/m frame as the
// stand, runway, cockpit and cabin. The mesh never defines a flight pose.
import {metre as m} from './city2d-grid.js';
import {jet} from './city2d-rebuild-air-plane.js';
import {drawFlightScene} from './city2d-rebuild-air-cockpit.js';
import {offsetM,terrainCell} from './city2d-rebuild-air-space.js';
import {dot,line,poly,ivory,ink,gold} from './city2d-rebuild-air-art.js';

const vertices=[],faces=[],wheels=[],lights=[];
const π=Math.PI;
const vertex=(x,y,z)=>vertices.push([x,y,z])-1;
const face=(color,...idx)=>faces.push({color,idx});
const ring=(x,y,z,ry,rz,count)=>Array.from({length:count},(_,i)=>{
  const angle=i*2*π/count;
  return vertex(x,y+ry*Math.sin(angle),z+rz*Math.cos(angle));
});
function loft(rows,colors,capColor){
  for(let k=0;k<rows.length-1;k++){
    const a=rows[k],b=rows[k+1];
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length;
      face(colors[i],a[i],b[i],b[j],a[j]);
    }
  }
  if(capColor){
    face(capColor,...rows[0]);face(capColor,...rows.at(-1));
  }
}
const teal='#126565',cream='#fcf8da',tealLight='#309e91',tealDeep='#143e4d',sand='#d7e6d7';
function assemble(){
  const hull=[[-150,41,2,2],[-122,41,7,9],[-89,39,15,14],[-59,37,19,18],
    [50,37,19,18],[82,37,18,18],[111,36,14,15],[132,34,9,9],[jet.nose,33,1,1]];
  const shades=[cream,ivory,sand,tealLight,teal,tealDeep];
  loft(hull.map(([x,z,a,b])=>ring(x,0,z,a,b,12)),[...shades,...shades.slice().reverse()],ink);
  for(const side of [-1,1]){
    const v=(x,y,z)=>vertex(x,y*side,z);
    const tip=v(-92,jet.wing,33);
    const trail=v(-101,jet.wing,33),rib=v(-76,86,30),tipBase=v(-69,96,31);
    const root=v(31,11,27),aft=v(-82,17,26),joint=v(-55,21,29);
    face('#bacbc8',root,joint,rib,tipBase);
    face('#e8e9d8',root,tipBase,tip);
    face('#708a96',joint,aft,trail,rib);
    face(cream,tipBase,rib,trail,tip);
    face(teal,tipBase,tip,trail,v(-91,96,32));
    face(gold,v(-74,98,33),v(-93,99,34),v(-92,96,34),v(-70,96,32));
    face('#315763',trail,tip,v(-94,112,46),v(-98,112,45));
    lights.push([v(-94,112,45),side>0?'#75fbbe':'#ff725c']);
    // Stabiliser, tailplane trim and vertical fin.
    face(teal,v(-98,4,45),v(-144,43,47),v(-jet.tail,43,47),v(-140,4,45));
    face(tealLight,v(-104,8,46),v(-143,41,48),v(-147,41,48),v(-126,8,46));
    face('#0d555d',v(-80,2,47),v(-137,2,jet.height),v(-150,2,jet.height),v(-143,2,42));
    face(gold,v(-105,2.1,62),v(-132,2.1,86),v(-144,2.1,86),v(-117,2.1,61));
    face(tealLight,v(-120,2.2,64),v(-136,2.2,80),v(-144,2.2,80),v(-124,2.2,64));
    // The two fan pods are outside the aisle and below the wings.
    const nacelle=[[-30,7],[-24,9.5],[11,9.5],[15,8]];
    loft(nacelle.map(([x,r])=>ring(x,51*side,20,r,r,10)),
      [tealLight,tealLight,teal,'#174c56',ink,ink,'#174c56',teal,tealLight,tealLight],'#1e3b4a');
    face('#7b9d98',...ring(-30.2,51*side,20,6,6,10));
    face('#102938',...ring(-30.4,51*side,20,4.8,4.8,10));
    face('#718e8e',...ring(-31,51*side,20,2.4,2.4,8));
    for(const x of [-48,-26,-4,18,40])face('#355467',
      v(x,19.5,42),v(x+7,19.5,42),v(x+7,19,48),v(x,19,48));
    face('#3d5965',v(94,16,44),v(113,13,42),v(109,12,47),v(98,14,50));
    wheels.push([-17,16*side,22]);
  }
  wheels.push([91,0,20]);
  face('#274b53',vertex(-151,-2,jet.height),vertex(-151,2,jet.height),
    vertex(-143,2,42),vertex(-143,-2,42));
  lights.push([vertex(-132,0,92),'#ffda80']);
}
assemble();
const silhouette=[[jet.nose,0],[65,17],[26,17],[-92,jet.wing],[-101,jet.wing],
  [-82,17],[-119,8],[-146,43],[-jet.tail,43],[-145,4],[-145,-4],[-jet.tail,-43],
  [-146,-43],[-119,-8],[-82,-17],[-101,-jet.wing],[-92,-jet.wing],[26,-17],[65,-17]];

function drawAirframe(c,plane,field,{world,screen,scale}){
  const {heading:h,pitch,bank,point:[x,y],elevationM:z}=plane;
  const ca=Math.cos(h),sa=Math.sin(h),cb=Math.cos(bank),sb=Math.sin(bank);
  const cp=Math.cos(pitch),sp=Math.sin(pitch);
  const project=([u,v,w])=>{
    const right=v*cb+(w-36)*sb,top=(w-36)*cb-v*sb;
    const forward=cp*u-sp*top;
    const point=[x+ca*forward-sa*right,y+sa*forward+ca*right];
    const q=world(point,z+(36+sp*u+cp*top)/m);
    return [...screen(q),q[2]];
  };
  const over=Math.abs(field.center[0]-x)<field.lengthM*m/2&&Math.abs(field.center[1]-y)<16*m;
  const ground=over?field.deckM:terrainCell(plane.point);
  const height=z-ground;
  if(height>=0&&height<48){
    const shadow=silhouette.flatMap(([u,v])=>screen(world([x+ca*u-sa*v+13,y+sa*u+ca*v+14],ground)));
    c.save();c.globalAlpha=.35*(1-height/48);poly(c,'#112a32',...shadow);c.restore();
  }
  if(plane.gear>.05){
    for(const [u,v,d] of wheels){
      const a=project([u,v,d]),b=project([u,v,d-(d-4)*plane.gear]),r=scale/b[2]/m;
      line(c,'#153442',Math.max(1,3.5*r),a[0],a[1],b[0],b[1]);
      line(c,'#b0bdb2',Math.max(.5,r),a[0],a[1],b[0],b[1]);
      dot(c,'#122833',b[0],b[1],r*3.1,r*4.3);
    }
  }
  const image=vertices.map(project);
  const order=faces.map(f=>({f,depth:f.idx.reduce((n,i)=>n+image[i][2],0)/f.idx.length}));
  order.sort((a,b)=>b.depth-a.depth);
  c.lineWidth=.55;
  for(const {f:{idx,color}} of order){
    c.beginPath();c.moveTo(image[idx[0]][0],image[idx[0]][1]);
    for(let i=1;i<idx.length;i++){
      const p=image[idx[i]];c.lineTo(p[0],p[1]);
    }
    c.closePath();c.fillStyle=c.strokeStyle=color;c.fill();c.stroke();
  }
  for(const [i,color] of lights){
    const [u,v,d]=image[i],r=scale/d*.085;
    dot(c,color+'70',u,v,r*2.4);dot(c,color,u,v,r);
  }
}

export function drawChase(c,{w,h,field,plane,overlay}){
  const heading=plane.heading+.24+.1*plane.bank;
  const scale=Math.min(w*.94,h*1.75),back=24;
  const view={point:offsetM(plane.point,heading,-back),heading,
    elevationM:plane.elevationM+1.5+back*.33,pitch:plane.pitch*.35-.18,bank:plane.bank*.14,
    origin:h*.36,scale};
  drawFlightScene(c,{w,h,field,plane,view,overlay(projection){
    overlay?.(projection);drawAirframe(c,plane,field,projection);
  }});
}
