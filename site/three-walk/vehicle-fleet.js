// Procedural civilian vehicle fleet for the open-world street layer.
// Dimensions are in metres and use the same gameplay coordinates as geometry.js.
import * as T from './vendor/three.module.min.js';

const styles={
  sedan:{width:1.82,length:4.55,height:.72,cabin:2.18,roof:1.48},
  hatchback:{width:1.76,length:4.05,height:.70,cabin:1.86,roof:1.46},
  suv:{width:2.02,length:4.92,height:.91,cabin:2.42,roof:1.58},
  van:{width:2.04,length:5.18,height:1.04,cabin:2.82,roof:1.72},
  bus:{width:2.48,length:9.35,height:1.20,cabin:6.1,roof:2.05}
};
export const VEHICLE_TYPES=Object.freeze(Object.keys(styles));
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const paint=(color,roughness=.62,metalness=.16)=>new T.MeshStandardMaterial({color,roughness,metalness});
const glass=()=>new T.MeshStandardMaterial({color:0x253b47,roughness:.16,metalness:.28,transparent:true,opacity:.91});
const rubber=()=>new T.MeshStandardMaterial({color:0x15191a,roughness:.9,metalness:.02});
const chrome=()=>new T.MeshStandardMaterial({color:0xb7c1c0,roughness:.24,metalness:.78});
const lamp=(color)=>new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:0});

function mesh(geometry,material,group,position=[0,0,0],rotation=[0,0,0]){
  const item=new T.Mesh(geometry,material);item.position.set(...position);item.rotation.set(...rotation);
  item.castShadow=true;item.receiveShadow=true;group.add(item);return item;
}

function wheel(group,x,z,r=.34,width=.19){
  return mesh(new T.CylinderGeometry(r,r,width,18),rubber(),group,[x,.38,z],[0,0,Math.PI/2]);
}

function createVehicle({type='sedan',color=0x718895,accent=0x25363d,position=[0,0],yaw=0,id='vehicle'}={}){
  const spec=styles[type]||styles.sedan,group=new T.Group();group.name='xile-vehicle-'+id;
  const body=paint(color,.48,.30),trim=paint(accent,.55,.25),dark=glass(),metal=chrome();
  const head=lamp(0xffe7ad),tail=lamp(0xff4a3f);
  const z0=0;
  mesh(new T.BoxGeometry(spec.width,.50,spec.length),body,group,[0,.55,z0]);
  mesh(new T.BoxGeometry(spec.width*.91,.16,spec.length*.78),body,group,[0,.83,type==='bus'?-.08:.11]);
  const cabinLength=spec.cabin;
  if(type==='bus'){
    mesh(new T.BoxGeometry(spec.width*.9,1.18,cabinLength),body,group,[0,1.19,.12]);
    for(let i=0;i<7;i++){
      const z=-cabinLength/2+.58+i*.82;
      mesh(new T.BoxGeometry(.035,.53,.57),dark,group,[-spec.width*.46,1.31,z],[0,0,0]);
      mesh(new T.BoxGeometry(.035,.53,.57),dark,group,[spec.width*.46,1.31,z],[0,0,0]);
    }
    mesh(new T.BoxGeometry(spec.width*.72,.52,.035),dark,group,[0,1.34,cabinLength/2+.02]);
    for(const x of [-.72,0,.72])mesh(new T.BoxGeometry(.12,.14,.22),metal,group,[x,1.83,-.16]);
  }else{
    const cabinHeight=type==='van'?1.16:type==='suv'?1.1:.98;
    mesh(new T.BoxGeometry(spec.width*.84,cabinHeight,cabinLength),trim,group,[0,1.03,.12],[type==='hatchback'?.04:0,0,0]);
    const sideWindowLength=cabinLength*.40;
    for(const side of [-1,1]){
      mesh(new T.BoxGeometry(.028,.43,sideWindowLength),dark,group,[side*spec.width*.426,1.16,-.25]);
      mesh(new T.BoxGeometry(.028,.43,sideWindowLength*.74),dark,group,[side*spec.width*.426,1.16,.70]);
      mesh(new T.BoxGeometry(.08,.08,cabinLength*.92),metal,group,[side*spec.width*.45,1.56,.10]);
    }
    mesh(new T.BoxGeometry(spec.width*.68,.32,.035),dark,group,[0,1.19,-cabinLength*.5]);
    mesh(new T.BoxGeometry(spec.width*.68,.30,.035),dark,group,[0,1.19,cabinLength*.5]);
  }
  mesh(new T.BoxGeometry(spec.width*.64,.06,.035),metal,group,[0,.56,-spec.length/2-.018]);
  mesh(new T.BoxGeometry(spec.width*.52,.07,.035),metal,group,[0,.56,spec.length/2+.018]);
  const frontLights=[];
  for(const side of [-1,1]){
    frontLights.push(mesh(new T.BoxGeometry(.30,.12,.045),head,group,[side*spec.width*.29,.72,-spec.length/2-.035]));
    mesh(new T.BoxGeometry(.30,.12,.045),tail,group,[side*spec.width*.29,.70,spec.length/2+.035]);
    mesh(new T.BoxGeometry(.10,.09,.28),metal,group,[side*spec.width*.54,.77,-.10],[0,0,0]);
    wheel(group,side*spec.width*.53,-spec.length*.31,type==='bus'?.43:.34,type==='bus'?.23:.19);
    wheel(group,side*spec.width*.53,spec.length*.31,type==='bus'?.43:.34,type==='bus'?.23:.19);
  }
  if(type==='van')mesh(new T.BoxGeometry(spec.width*.60,.10,.23),metal,group,[0,1.91,-.15]);
  if(type==='bus'){
    mesh(new T.BoxGeometry(.62,.11,.35),metal,group,[0,2.01,-.20]);
    mesh(new T.BoxGeometry(.46,.16,.12),head,group,[0,1.55,-spec.length/2-.03]);
  }
  if(id.includes('taxi')){
    const sign=mesh(new T.BoxGeometry(.43,.12,.23),paint(0xf2d75e,.45,.15),group,[0,1.62,.12]);
    sign.name='taxi-roof-sign';
  }
  group.position.set(position[0],.015,-position[1]);group.rotation.y=yaw;group.userData.vehicleType=type;group.userData.lamps=frontLights;
  return group;
}

function nightLamps(group,intensity){
  for(const item of group.userData.lamps||[])item.material.emissiveIntensity=clamp(intensity,0,1)*3.2;
}

export function mountVehicleFleet(scene,{night=0}={}){
  const parked=[
    ['sedan',0x536f82,0x24343e,[-3.18,4.15],Math.PI,'north-sedan'],
    ['hatchback',0xb65b45,0x44312e,[3.08,12.95,],0,'north-hatchback'],
    ['suv',0x65745c,0x26332e,[-2.65,-22.3],Math.PI,'south-suv'],
    ['van',0xd2b86c,0x534534,[2.62,-31.8],0,'south-van'],
    ['bus',0x4d7e78,0x263e45,[19.0,-49.8],Math.PI/2,'south-bus'],
    ['sedan',0x8e4c58,0x362630,[-19.0,-61.0],-Math.PI/2,'south-sedan']
  ].map(([type,color,accent,pos,yaw,id])=>createVehicle({type,color,accent,position:pos,yaw,id}));
  const traffic=[
    {group:createVehicle({type:'taxi',color:0xd4b34f,accent:0x443722,position:[0,-17],yaw:0,id:'traffic-taxi'}),lane:0,start:-17,speed:2.5,span:54},
    {group:createVehicle({type:'hatchback',color:0x6b8aa2,accent:0x253440,position:[19,-25],yaw:Math.PI,id:'traffic-east'}),lane:19,start:-25,speed:1.9,span:49}
  ];
  for(const item of parked)scene.add(item);
  for(const item of traffic)scene.add(item.group);
  function update(time=0){
    const t=time/1000;
    for(const item of traffic){
      const z=item.start+((t*item.speed)%item.span);
      item.group.position.z=-z;
      nightLamps(item.group,night);
    }
    for(const item of parked)nightLamps(item,night);
  }
  function setNight(value){
    night=clamp(Number(value)||0,0,1);
    for(const item of parked)nightLamps(item,night);
    for(const item of traffic)nightLamps(item.group,night);
  }
  return {parked,traffic,update,setNight,dispose(){for(const item of [...parked,...traffic.map(x=>x.group)])item.removeFromParent();}};
}
