// South of Ginkgo Street. Points are in street space (+Z north) until uploaded.
// The whole extension is batched by surface, including doors and address plates.
import * as T from './vendor/three.module.min.js';
import {lots, furniture, rows} from './lots.js?v=south1';

const cream=0xe6decb, brass=0xd3a662, iron=0x37474b;
const finishes=[
  [0xe8d6b8,0x546b5a,0x40614f],
  [0xc18669,0x644438,0x3a5867],
  [0xe3decf,0x54657a,0x485876],
  [0xacc2b3,0x475455,0x6e463a],
  [0xd8b299,0x9a5942,0x914f3a],
  [0xccc6b2,0x615247,0x356460],
];
const grid=(i,cols,rows,gap=.008)=>[
  (i%cols+gap)/cols,1-(Math.floor(i/cols)+1-gap)/rows,
  (i%cols+1-gap)/cols,1-(Math.floor(i/cols)+gap)/rows
];

function sheet(width,height,paint){
  const image=document.createElement('canvas');
  image.width=width;image.height=height;
  paint(image.getContext('2d'),width,height);
  const map=new T.CanvasTexture(image);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}

// Stagger the room lights independently from sun direction. Reflected
// buildings, open curtains, blinds and potted plants vary by pane.
function glazing(){
  return sheet(1024,1024,c=>{
    c.scale(2,2);
    for(let i=0;i<16;i++){
      c.save();c.translate(i%4*128,Math.floor(i/4)*128);
      c.beginPath();c.rect(0,0,128,128);c.clip();
      const lobby=i>=12,blind=i%4===1;
      const tint=['#b39b76','#a8a090','#738985','#aa927a','#a99993'][i%5];
      const sky=c.createLinearGradient(0,0,0,128);
      sky.addColorStop(0,lobby?'#b8ae92':'#8eafbf');
      sky.addColorStop(.63,lobby?'#6a6659':'#475d69');
      sky.addColorStop(1,'#202f38');
      c.fillStyle=sky;c.fillRect(0,0,128,128);
      c.fillStyle='#27363d';c.fillRect(0,101,128,27);
      c.fillStyle=tint;c.fillRect(9,12,110,2);
      c.fillStyle='#493f39';c.fillRect(39,65,49,4);c.fillRect(39,84,49,4);
      c.fillStyle='#191f27';c.fillRect(34,67,6,35);c.fillRect(83,67,6,35);
      for(let j=0;j<6;j++){
        c.fillStyle=['#a98568','#405a5c','#58637b','#b2a68b'][(j+i)%4];
        const h=6+(j*i)%8;c.fillRect(41+j*4,83-h,3.4,h);
      }
      c.fillStyle='#928a77';c.fillRect(26,100,78,3);
      c.fillStyle='#4a565d';c.fillRect(22,95,87,7);
      c.fillStyle='#39474f';c.fillRect(17,96,9,13);c.fillRect(104,96,9,13);
      const bulb=39+i*17%49;
      c.fillStyle='#554b40';c.fillRect(bulb,0,1,29);
      c.fillStyle=i<7||lobby?'#ffe9a9':'#a5a19a';
      c.beginPath();c.moveTo(bulb-6,27);c.lineTo(bulb+6,27);
      c.lineTo(bulb+12,36);c.lineTo(bulb-12,36);c.fill();
      if(!lobby){
        const left=7+i*37%46, right=121-i*19%39;
        c.fillStyle=['#ccc0a9','#939d9d','#d8c7a5','#8596a1'][i%4];
        c.fillRect(0,0,left,128);c.fillRect(right,0,64,128);
        for(let x=0;x<128;x+=1)if(x<left||x>right){
          c.fillStyle='rgba(32,36,48,'+(.15+Math.sin(x*1.09)*.1)+')';c.fillRect(x,0,1,128);
        }
        if(blind){
          for(let j=1;j<4+i*.97;j++){
            c.fillStyle='#38505a';c.fillRect(0,j*7,128,6);
            c.fillStyle='#bdc2ba';c.fillRect(0,j*7,128,4);
          }
        }
        if(i%3===0){
          c.fillStyle='#926c53';c.fillRect(42,94,19,18);
          for(let n=0;n<12;n++){
            c.fillStyle=n%2?'#33483f':'#405c43';
            c.beginPath();c.ellipse(52+Math.sin(n)*11,86+Math.cos(n)*6,3,10,n,0,7);c.fill();
          }
        }
      }
      // Soft skyline reflecting on the outside of a pane.
      const ref=c.createLinearGradient(0,0,0,128);
      ref.addColorStop(0,'#c2d9e2a0');ref.addColorStop(.45,'#c2d9e227');ref.addColorStop(1,'#28465666');
      c.fillStyle=ref;c.fillRect(0,0,128,128);
      c.fillStyle='#2234414c';
      for(let j=0;j<6;j++)c.fillRect(j*24-5,24+(j+i*7)%5*7,25,86);
      c.fillStyle='#192c36a0';c.fillRect(0,0,128,8);
      if(!lobby){
        const divider=i%3?60:82;
        c.fillStyle='#2e4147';c.fillRect(divider,0,5,128);c.fillRect(0,23,128,4);
        c.fillStyle='#f0e5ca';c.fillRect(divider,0,1.25,128);c.fillRect(0,26,128,1.25);
      }else{
        c.fillStyle='#c2cac3a3';c.fillRect(0,64,128,6);
        c.fillStyle='#d3ba90';c.fillRect(0,70,128,.8);
        c.fillStyle='#fbf7e7';c.font='bold 4px sans-serif';c.textAlign='center';
        c.fillText('G I N K G O   /   S O U T H',64,68.3);
      }
      c.fillStyle='#deefef18';c.transform(1,0,-.45,1,0,0);
      c.fillRect(47,0,22,130);c.fillRect(75,0,5,130);
      c.restore();
    }
  });
}

// A neutral, repeating matrix of grain and runoff for painted metal, wood
// and stone trim. Faces keep the underlying street's authored colour palette.
function weathering(){
  const map=sheet(256,256,c=>{
    const data=c.createImageData(256,256);
    let seed=195;
    for(let x=0;x<256;x++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const drip=(seed%47===0?25:4)*Math.abs(Math.sin(x));
      for(let y=0;y<256;y++){
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        const n=4*(y*256+x);
        const d=242+(seed>>>28)-drip*(1-y/256)-(seed%37===0?30:0);
        data.data[n]=d;data.data[n+1]=d;data.data[n+2]=d;data.data[n+3]=255;
      }
    }
    c.putImageData(data,0,0);
  });
  map.wrapS=map.wrapT=T.MirroredRepeatWrapping;
  return map;
}

function plates(){
  return sheet(2048,1024,c=>{
    const streets=['WUTONG','LUXI','JINGUI','QINGSHI','XIAMU','NANQI'];
    const labels=lots.map(b=>[b.name,(b.kind==='tower'?'RESIDENCE':'HOUSE')+'   /   '+b.id.toUpperCase()]);
    rows.forEach((name,i)=>labels.push([name,streets[i]+'   LANE']));
    labels.push(['银杏南路','SOUTH GINKGO RD'],['银杏路 ↑','GINKGO ST']);
    const terminal=labels.length+4; // Reserve the lower-left rectangle for the map.
    labels[terminal]=['道路终点','ROAD ENDS'];
    labels.push(['可回收物','RECYCLING'],['厨余垃圾','FOOD WASTE'],['其他垃圾','GENERAL WASTE']);
    labels.forEach(([name,tag],i)=>{
      const x=i%8*256,y=Math.floor(i/8)*96;
      c.fillStyle=i===terminal?'#903f2e':i<lots.length?'#184840':'#1b5860';
      c.fillRect(x,y,256,96);
      c.strokeStyle='#c9b885';c.lineWidth=2;c.strokeRect(x+5,y+5,246,86);
      c.fillStyle='#fff2d2';c.textAlign='center';c.font='bold 41px "Noto Sans CJK SC",sans-serif';
      c.fillText(name,x+128,y+53,226);
      c.fillStyle='#f6d79e';c.font='bold 15px sans-serif';c.fillText(tag,x+128,y+78);
    });
    // The printed directory is generated from the actual lots, not a second
    // set of invented street directions. A red pin is added on each board.
    c.save();c.translate(0,480);
    c.fillStyle='#efe8d0';c.fillRect(0,0,960,544);
    c.fillStyle='#194940';c.fillRect(0,0,960,86);
    c.textAlign='left';c.font='bold 41px "Noto Sans CJK SC",sans-serif';
    c.fillStyle='#fff6d8';c.fillText('银杏南路   |   住宅区导览',35,58);
    c.font='bold 22px sans-serif';c.fillText('SOUTH GINKGO',650,53);
    c.fillText('北 ↑',865,53);
    c.fillStyle='#d9d9bd';c.fillRect(120,105,804,345);
    for(const x of [-19,0,19]){
      c.fillStyle='#fbfaed';c.fillRect(522+12*x-20,105,40,345);
    }
    for(const [i,street] of rows.entries()){
      c.textAlign='left';c.font='bold 21px "Noto Sans CJK SC",sans-serif';
      c.fillStyle='#24463f';c.fillText(street,31,141+57*i);
      c.fillStyle='#fbfaed';c.fillRect(120,104+57*i,804,11);
    }
    c.textAlign='center';
    for(const b of lots){
      const x=522+b.x*12,y=105-(b.z+15)*5.88;
      c.fillStyle=b.kind==='tower'?'#2a695f':'#ac6b44';
      c.fillRect(x-b.w*6,y-14,b.w*12,28);
      c.fillStyle='#fff6dc';c.font='bold 19px sans-serif';c.fillText(b.name.slice(-2),x,y+7);
    }
    c.font='bold 24px "Noto Sans CJK SC",sans-serif';c.textAlign='left';
    for(const [i,text] of ['高层公寓','低层住宅','你在这里'].entries()){
      const x=43+223*i;c.fillStyle=['#2a695f','#ac6b44','#cb3928'][i];c.fillRect(x,479,23,23);
      c.fillStyle='#24463f';c.fillText(text,x+35,500);
    }
    c.fillStyle='#6b6b56';c.fillText('各栋入口均朝北',741,500);
    c.restore();
  });
}

export function addSouth(scene,materials=new Map()){
  const batches=new Map();
  const groups=new T.Group();
  groups.name='银杏南路 · 六里住宅街';
  scene.add(groups);
  const glass=glazing();
  // Share the asphalt and the original street’s wet-track shader across the seam.
  const road=materials.get('asphalt');
  const spill=new T.MeshBasicMaterial({map:sheet(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'#ffd08faa');g.addColorStop(.3,'#ffbe6b66');g.addColorStop(1,'#ffaa5500');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  }),transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending});
  const light=new T.MeshStandardMaterial({map:glass,emissiveMap:glass,emissive:0xffac62,emissiveIntensity:0,metalness:.16,roughness:.29});
  const lamps=new T.MeshStandardMaterial({color:0xffe3b8,emissive:0xffb452,emissiveIntensity:0});
  const standard={vertexColors:true,roughness:.89};
  const surface={
    masonry:new T.MeshStandardMaterial({...standard,map:materials.get('limestone')?.map||null}),
    road:road||new T.MeshStandardMaterial(standard),spill,
    paving:new T.MeshStandardMaterial({...standard,map:materials.get('pavement')?.map||null}),
    trim:new T.MeshStandardMaterial({...standard,map:weathering()}),
    glass:new T.MeshStandardMaterial({map:glass,roughness:.25,metalness:.21}),
    light,lamps,
    plates:new T.MeshBasicMaterial({map:plates(),toneMapped:false}),
    shade:new T.MeshBasicMaterial({map:sheet(128,128,c=>{
      const g=c.createRadialGradient(64,64,0,64,64,64);
      g.addColorStop(0,'#172022a0');g.addColorStop(.63,'#20292468');g.addColorStop(1,'#1b201e00');
      c.fillStyle=g;c.fillRect(0,0,128,128);
    }),transparent:true,depthWrite:false}),
  };
  const color=new T.Color();
  // Indexed faces retain hard corners. The normal follows the observer's
  // right-hand axis on each wall; back faces are culled, including window panes.
  function face(kind,tint,points,[u,v,U,V]=[0,0,1,1]){
    if(!batches.has(kind))batches.set(kind,{xyz:[],rgb:[],uv:[],ix:[]});
    const b=batches.get(kind),n=b.xyz.length/3;
    color.set(tint);
    for(const [x,y,z] of points){
      b.xyz.push(x,y,-z);
      if(surface[kind].vertexColors)b.rgb.push(color.r,color.g,color.b);
    }
    b.uv.push(u,v,U,v,U,V);b.ix.push(n,n+1,n+2);
    if(points.length===4){b.uv.push(u,V);b.ix.push(n,n+2,n+3);}
  }
  function ground(x,z,w,d,y,tint,kind='trim'){
    const l=x-w/2,r=x+w/2,a=z-d/2,b=z+d/2;
    face(kind,tint,[[l,y,a],[r,y,a],[r,y,b],[l,y,b]],
      kind==='shade'||kind==='spill'?[0,0,1,1]:[l/2.85,a/2.85,r/2.85,b/2.85]);
  }
  function shadow(x,z,w,d){ground(x,z,w,d,.067,0xffffff,'shade');}
  function box(x,z,w,d,y,h,tint,kind='trim'){
    const l=x-w/2,r=x+w/2,a=z-d/2,b=z+d/2,H=y+h;
    const lo=[l,y,a],ro=[r,y,a],li=[l,y,b],ri=[r,y,b];
    const L=[l,H,a],R=[r,H,a],I=[l,H,b],J=[r,H,b];
    face(kind,tint,[lo,ro,R,L],[0,0,w/2.85,h/2.85]);
    face(kind,tint,[ri,li,I,J],[0,0,w/2.85,h/2.85]);
    face(kind,tint,[li,lo,L,I],[0,0,d/2.85,h/2.85]);
    face(kind,tint,[ro,ri,J,R],[0,0,d/2.85,h/2.85]);
    face(kind,tint,[L,R,J,I]);
    if(y>.11)face(kind,tint,[li,ri,ro,lo]);
  }
  // u follows the viewer's right. t is the outward projection of a detail.
  function wall(x,z,nx,nz){
    const pt=(u,y,t)=>[x+nz*(-u)+nx*t,y,z+nx*u+nz*t];
    return (u,y,w,h,t,tint,kind='trim',uv)=>{
      const a=u-w/2,b=u+w/2;
      face(kind,tint,[pt(a,y,t),pt(b,y,t),pt(b,y+h,t),pt(a,y+h,t)],uv);
    };
  }
  function plate(panel,index,w,y,t){
    const x=index%8*256,v=Math.floor(index/8)*96;
    panel(0,y,w,w*.375,t,0xffffff,'plates',[(x+2)/2048,1-(v+94)/1024,(x+254)/2048,1-(v+2)/1024]);
  }

  // Continue all three north-south avenues and stitch them with shared lanes.
  ground(0,-45,66,60,.018,0x99af72,'masonry');
  for(const side of [-1,1]){
    ground(side*10.5,-45,12.5,60,.022,0x96b176,'masonry');
    for(const x of [3.39,16.87,21.44,32.16]){
      ground(side*x,-44.9,x===3.39?1.85:1.61,60.2,.034,cream,'paving');
    }
    for(const x of [2.48,17.35,20.65]){
      ground(side*x,-44.9,.11,60.2,.043,0xd7ceba);
    }
    for(let i=0;i<58;i++)ground(side*3.44,-15.5-i*1.03,1.76,.016,.038,0xbdb7a4);
  }
  for(const x of [-19,0,19]){
    const w=x?3.2:4.84,end=x?-13.84:-14.62;
    ground(x,(-75+end)/2,w,75+end,.032,0xc4c8ca,'road');
    for(let z=-15.2;z>-75;z-=1.82){
      if(rows.some((_,i)=>i%2===0&&Math.abs(z+17.04+i*9.7)<1.6))continue;
      ground(x,z,.059,.73,.044,x?0xd3d2bb:0xf0dda0);
    }
  }
  rows.forEach((_,i)=>{
    const front=-19.3-i*9.7;
    for(const side of [-1,1]){
      ground(9.94*side,front+.95,14.86,2.06,.046,0xd5c8ad,'paving');
      ground(26.79*side,front+.95,12.35,2.06,.046,0xd5c8ad,'paving');
    }
    const z=front+2.26;
    if(i%2){
      ground(0,z,65,.92,.048,0xc2b7a3,'paving');
    }else{
      ground(0,z,65,1.96,.048,0xb1b6b5,'road');
    }
    for(const x of [-19,0,19]){
      const n=x?6:8;
      for(let j=0;j<n;j++)ground(x+(j-(n-1)/2)*.515,z,.27,.85,.055,0xf1ebd8);
    }
    for(const s of [-1,1]){
      const x=s*2.20;
      ground(x,front-3,.24,.52,.047,0x434b49);
      for(let j=0;j<6;j++)ground(x,front-3.21+j*.079,.18,.024,.051,0x899089);
    }
  });

  // Recessed utility covers with concentric rings, curb reflectors and a
  // continuous accessible paving stripe on either side of the boulevard.
  for(let j=0;j<6;j++){
    const z=-22.5-9.7*j,x=j%2?1.09:-1.09;
    for(const [r,y,tint] of [[.313,.044,0x354449],[.284,.046,0x8b8d82],[.252,.048,0x414e4c]]){
      for(let i=0;i<18;i++){
        const p=a=>[x+Math.cos(a)*r,y,z+Math.sin(a)*r];
        face('trim',tint,[[x,y,z],p(i*Math.PI/9),p((i+1)*Math.PI/9)]);
      }
    }
    for(let n=-3;n<=3;n++)ground(x,z+n*.056,Math.sqrt(.19-(n*.12)**2),.018,.052,0x788278);
    for(const s of [-1,1]){
      ground(s*3.22,z,.21,6.39,.051,0xd6b270);
      for(const dx of [-.063,0,.063])ground(s*3.22+dx,z,.023,6.37,.053,0xb78b4a);
      for(let n=0;n<7;n++)ground(s*3.22,z+3.12-n,.221,.018,.054,0x967d54);
      for(const dz of [-1.71,2.49]){
        ground(s*2.434,z+dz,.103,.27,.055,0x485050);
        ground(s*2.434,z+dz,.078,.121,.058,0xe8b65b);
      }
    }
  }

  function entrance(b,i,panel,accent){
    const {x,front:z,kind}=b,tower=kind==='tower';
    const width=tower?2.42:1.58,door=width-.25;
    box(x,z+.068,width,.16,.05,2.53,iron);
    panel(0,.11,door,2.35,.157,accent);
    // A raised threshold, a brushed kick plate and paired lobby doors.
    box(x,z+.27,width+.26,.54,.052,.072,0xb1ac9f);
    panel(0,.15,door,.088,.17,brass);
    const count=tower?2:1;
    for(let j=0;j<count;j++){
      const u=door*((j+.5)/count-.5);
      panel(u,.42,door/count-.15,1.84,.165,0x243338);
      panel(u,.49,door/count-.22,1.71,.176,0xffffff,'light',grid(12+(i+j)%4,4,4));
      box(x-u+(j?1:-1)*(door/count*.5-.18),z+.203,.036,.055,.79,.58,brass);
      if(!tower)panel(u,.83,door/count-.12,.09,.179,accent);
    }
    box(x,z+.33,width+.47,.74,2.49,.11,accent);
    box(x,z+.68,width+.51,.09,2.58,.043,brass);
    box(x,z+.45,.46,.11,2.467,.028,0xffffff,'lamps');
    box(x,z+.188,1.206,.075,1.883,.474,brass);
    plate(panel,i,1.17,1.90,.232);
    panel(-width*.5-.125,1.18,.15,.31,.025,iron);
    panel(-width*.5-.125,1.36,.09,.07,.036,0x96c4b4);
    panel(-width*.5-.125,1.24,.063,.063,.037,brass);
    shadow(x,z+.24,width*1.65,1.66);
  }

  function gable(x,z,w,d,y,tint,roof){
    const peak=y+Math.min(1.38,w*.23),a=z-d/2,b=z+d/2;
    face('trim',tint,[[x-w/2,y,a],[x+w/2,y,a],[x,peak,a]]);
    face('trim',tint,[[x+w/2,y,b],[x-w/2,y,b],[x,peak,b]]);
    const l=x-w/2-.19,r=x+w/2+.19;
    for(const [u,v,U,V] of [[l,y-.042,x,peak+.065],[x,peak+.065,r,y-.042]]){
      face('trim',roof,[[u,v,a-.19],[U,V,a-.19],[U,V,b+.19],[u,v,b+.19]]);
      face('trim',cream,[[U,V-.12,b+.19],[u,v-.12,b+.19],[u,v,b+.19],[U,V,b+.19]]);
      face('trim',cream,[[u,v-.12,a-.19],[U,V-.12,a-.19],[U,V,a-.19],[u,v,a-.19]]);
      for(let j=1;j<8;j++){
        const m=u+(U-u)*j/8,h=v+(V-v)*j/8;
        face('trim',0x52473d,[[m,h+.012,a-.19],[m+.044,h+.012,a-.19],
          [m+.044,h+.012,b+.19],[m,h+.012,b+.19]]);
      }
    }
    box(x,z,.16,d+.51,peak+.05,.078,roof);
    box(x+w*.23,z-.46,.42,.49,y+.18,1.27,tint,'masonry');
    box(x+w*.23,z-.46,.52,.59,y+1.43,.105,iron);
    const panel=wall(x,b,0,1);
    panel(0,y+.18,.51,.43,.02,iron);
    for(let j=0;j<4;j++)panel(0,y+.21+j*.094,.47,.026,.03,cream);
  }

  const blooms=[];
  lots.forEach((b,i)=>{
    const {x,z,w,d,floors}=b,tower=b.kind==='tower',h=floors*3;
    const [tint,roof,accent]=finishes[(i*5+2*Math.floor(i/3)+(tower?3:0))%finishes.length];
    box(x,z,w,d,0,h,tint,'masonry');
    box(x,z,w+.076,d+.076,.04,.32,accent);
    box(x,z,w+.15,d+.15,.35,.051,cream);
    shadow(x+1.05,z-.78,w*1.88,d*1.79);
    shadow(x,z,w*1.56,d*1.54);
    for(const [nx,nz] of [[0,1],[1,0],[0,-1],[-1,0]]){
      const span=nx?d:w,panel=wall(x+nx*w/2,z+nz*d/2,nx,nz);
      const cols=tower?(nx?3:4):span>6?3:2;
      const step=span/cols;
      for(const s of [-1,1]){
        panel(s*(span/2-.13),.395,.24,h-.395,.009,tower?accent:cream);
        panel(s*(span/2-.265),.395,.03,h-.395,.013,roof);
      }
      for(let level=0;level<floors;level++){
        const base=level*3,isDoor=nz===1&&level===0;
        if(level){
          panel(0,base-.16,span,.19,.013,tower?accent:roof);
          panel(0,base+.025,span,.047,.016,cream);
        }
        if(isDoor)entrance(b,i,panel,accent);
        for(let j=0;j<cols;j++){
          if(isDoor&&j>0&&j<cols-1)continue;
          const u=(isDoor&&!tower?Math.sign(j-.5)*span*.34:(j-(cols-1)/2)*step);
          const ww=isDoor&&!tower?Math.min(1.26,span*.19):step*(tower?.75:.61);
          const y=base+(tower?.54:.78),hh=tower?2.04:1.55;
          const k=(i*13+j*3+level*7+nx*5+nz+12)%12;
          panel(u,y-.069,ww+.14,hh+.14,.021,0x354348);
          panel(u,y,ww,hh,.033,0xffffff,k<5?'light':'glass',grid(k,4,4));
          if(!tower||level===0){
            panel(u,y+hh+.05,ww+.24,.095,.04,cream);
            panel(u,y-.22,ww+.19,.15,.01,roof);
            if(nz)box(x-nz*u,z+nz*(d/2+.078),ww+.25,.18,y-.12,.087,cream);
            else box(x+nx*(w/2+.078),z+nx*u,.18,ww+.25,y-.12,.087,cream);
          }
          // Sloped awnings at side windows, drip strips, and upper-floor
          // air-conditioning cabinets are clear of eye height and door paths.
          if(nx&&level<3&&!isDoor&&k%7===1){
            const length=ww/2+.07,p=x+nx*(w/2+.05),a=z+nx*u,r=y+hh+.1;
            const l=[p,r,a-nx*length],m=[p,r,a+nx*length];
            const A=[p+nx*.38,r-.22,a-nx*length],B=[p+nx*.38,r-.22,a+nx*length];
            face('trim',accent,[A,B,m,l]);face('trim',accent,[l,m,B,A]);
            const edge=wall(p+nx*.38,a,nx,0);
            edge(0,r-.33,2*length,.11,.003,accent);
            for(let q=-4;q<=4;q+=2)edge(q*length/5,r-.33,length/5,.11,.008,cream);
          }
          if(nx&&level>0&&level<5&&k%6===0){
            const xc=x+nx*(w/2+.15),zc=z+nx*u;
            box(xc,zc,.32,.81,base+.13,.46,0xc0c1b8);
            const panel=wall(xc+nx*.163,zc,nx,0);
            panel(-.12,base+.18,.43,.35,.005,0x434f54);
            panel(.241,base+.23,.095,.08,.006,0x6f897b);
            for(let t=-4;t<=4;t++)panel(-.12+t*.051,base+.179,.013,.35,.012,0x9ca79e);
            for(let t=0;t<5;t++)panel(-.12,base+.204+t*.068,.43,.009,.013,0x9ca79e);
            for(const s of [-1,1])box(xc,zc+s*.31,.34,.044,base+.085,.046,iron);
          }
        }
        // Stepped balconies with solid fascias, rails, privacy screens.
        if(level&&nz&&(tower||level===1&&nz===1&&i%3!==0)){
          const width=tower?w*.53:w*.58;
          const cx=x+(tower&&i%2?.82:0);
          box(cx,z+nz*(d/2+.34),width,.74,base-.06,.145,cream);
          box(cx,z+nz*(d/2+.68),width,.064,base+.13,.69,accent);
          box(cx,z+nz*(d/2+.68),width+.045,.068,base+.96,.062,iron);
          for(const side of [-1,1]){
            box(cx+side*(width/2-.034),z+nz*(d/2+.35),.068,.71,base+.08,.93,cream);
          }
          const rail=wall(cx,z+nz*(d/2+.722),0,nz);
          for(let j=-3;j<=3;j++)rail(j*width/8,base+.08,.037,.9,0,iron);
          rail(0,base+.77,width,.049,.004,brass);
          if(level<7&&(level+i+nz)%3){
            const bx=cx+width*((level+i)%2?.24:-.24),bz=z+nz*(d/2+.77);
            box(bx,bz,.92,.263,base+.59,.26,0x995b41);
            box(bx,bz,.98,.281,base+.83,.048,0xd4a482);
            for(const s of [-1,1])box(bx+s*.31,bz,.044,.28,base+.575,.266,iron);
            blooms.push([bx,base+.93,bz,(i+level)%2?0xdb8175:0xeec256]);
          }
        }
      }
    }
    box(x,z,w+.26,d+.26,h-.17,.22,roof);
    if(!tower&&i%3!==1){
      gable(x,z,w,d,h+.05,tint,roof);
    }else{
      box(x,z,w+.32,d+.32,h+.036,.098,cream);
      box(x,z,w-.23,d-.24,h+.13,.33,roof);
      box(x+w*.12,z-.3,w*.5,d*.58,h+.44,tower?1.65:.68,tint,'masonry');
      box(x+w*.12,z-.3,w*.5+.2,d*.58+.16,h+(tower?2.09:1.12),.09,iron);
      if(tower){
        box(x-w*.28,z+.92,.085,.085,h+.45,3.53,iron);
        box(x-w*.28,z+.92,.17,.17,h+3.91,.23,brass,'lamps');
      }
    }
  });

  // One instanced canopy pass and one merged batch of opaque street furniture.
  let seed=187;
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const leaves=sheet(128,128,c=>{
    for(let i=0;i<220;i++){
      const a=rnd()*Math.PI*2,r=Math.sqrt(rnd())*55;
      const v=Math.floor(153+102*rnd());c.fillStyle='rgb('+v+','+v+','+v+')';
      c.beginPath();c.ellipse(64+r*Math.cos(a),64+r*Math.sin(a),2+3*rnd(),4+5*rnd(),a,0,7);c.fill();
    }
  });
  const clusters=[],pose=new T.Object3D();
  function spray(x,y,z,r,tint,count){
    for(let j=0;j<count;j++){
      const a=rnd()*Math.PI*2,s=.49*r*Math.sqrt(rnd()),b=rnd()-.5;
      pose.position.set(x+Math.sin(a)*s,y+b*r*.94,-z+Math.cos(a)*s);
      pose.rotation.set(rnd()*2-1,a,rnd()*3);
      pose.scale.setScalar(r*(.66+rnd()*.47));pose.updateMatrix();
      clusters.push([pose.matrix.clone(),new T.Color(tint).multiplyScalar(.96+.37*b+.32*rnd())]);
    }
  }

  // Tapered rods serve as trunks, branching stems and the frames of cycles.
  function rod(start,end,r,R,tint,n=6){
    const a=new T.Vector3(...start),b=new T.Vector3(...end);
    const axis=b.clone().sub(a).normalize();
    const u=new T.Vector3(Math.abs(axis.x)<.8?1:0,0,Math.abs(axis.x)<.8?0:1).cross(axis).normalize();
    const v=axis.clone().cross(u);
    let p,q;
    for(let j=0;j<=n;j++){
      const angle=j*2*Math.PI/n;
      const d=u.clone().multiplyScalar(Math.cos(angle)).addScaledVector(v,Math.sin(angle));
      const P=a.clone().addScaledVector(d,r).toArray(),Q=b.clone().addScaledVector(d,R).toArray();
      if(j)face('trim',tint,[p,q,Q,P]);
      p=P;q=Q;
    }
  }

  function bike(x,z,tint){
    const tire=0x2e3332,silver=0xa4a8a1;
    for(const dz of [-.56,.56]){
      const centre=[x,.39,z+dz];
      const p=(a,r,dx=0)=>[x+dx,.39+Math.sin(a)*r,z+dz+Math.cos(a)*r];
      for(let j=0;j<20;j++){
        const a=j*Math.PI/10,b=a+Math.PI/10;
        rod(p(a,.321),p(b,.321),.026,.026,tire,5);
        rod(p(a,.286),p(b,.286),.011,.011,silver,4);
        if(j%2===0)rod(centre,p(a,.285),.004,.004,silver,3);
      }
      rod([x-.05,.39,z+dz],[x+.05,.39,z+dz],.034,.034,iron);
    }
    const back=[x,.39,z-.56],top=[x,.86,z-.23],low=[x,.35,z-.06];
    const stem=[x,.89,z+.34],fork=[x,.39,z+.56];
    for(const [a,b] of [[back,low],[back,top],[top,low],[top,stem],[stem,low],[fork,stem]])
      rod(a,b,.019,.022,tint);
    rod(top,[x,1.01,z-.26],.018,.018,silver);
    rod(stem,[x,1.09,z+.29],.019,.019,silver);
    rod([x-.29,1.09,z+.29],[x+.29,1.09,z+.29],.015,.015,iron);
    box(x,z-.26,.16,.22,.99,.055,tire);
    rod(stem,[x,.88,z+.52],.019,.019,iron);
    rod(low,[x-.18,.043,z-.19],.011,.009,iron);
    rod([x-.076,.35,z-.06],[x+.076,.35,z-.06],.047,.047,iron);
    rod([x+.041,.407,z-.06],[x+.041,.41,z-.56],.006,.006,iron);
    rod([x+.041,.294,z-.06],[x+.041,.378,z-.56],.006,.006,iron);
    box(x,z+.55,.27,.20,.81,.17,0xb78b59);
    box(x,z+.55,.28,.21,.975,.022,iron);
    for(const s of [-1,1]){
      box(x+s*.24,z+.29,.11,.045,1.066,.046,tire);
      rod([x+s*.064,.35,z-.06],[x+s*.064,.35,z-.06+s*.12],.013,.013,silver);
      box(x+s*.101,z-.06+s*.12,.099,.086,.34,.033,iron);
      rod([x+s*.097,.816,z+.56],[x,.50,z+.513],.009,.008,iron);
      for(let i=0;i<4;i++)box(x+s*.139,z+.472+i*.05,.007,.014,.82,.165,0x775f3c);
    }
  }

  function bins(x,z){
    const s=Math.sign(x);
    for(const [j,tint] of [0x265c62,0x455f48,0x50525a].entries()){
      const zz=z+(j-1)*.63;
      box(x,zz,.57,.55,.16,.87,tint);
      box(x,zz,.64,.59,1.03,.066,iron);
      box(x,zz,.59,.54,1.095,.031,tint);
      box(x-s*.25,zz,.082,.23,1.12,.048,iron);
      const label=wall(x-s*.29,zz,-s,0);
      plate(label,lots.length+rows.length+7+j,.36,.63,.009);
      for(const side of [-1,1]){
        for(const q of [-1,1])box(x+q*.19,zz+side*.21,.13,.076,.033,.17,iron);
        label(side*.21,.23,.028,.74,.008,iron);
      }
    }
  }
  function notice(x,z){
    const s=Math.sign(x);
    for(const q of [-1,1])box(x,z+.81*q,.077,.063,.043,2.06,iron);
    box(x,z,.17,1.92,.82,1.25,iron);
    box(x,z,.51,1.99,2.09,.081,0x38584d);
    box(x,z,.51,1.99,2.058,.031,brass);
    for(const side of [-s,s]){
      const paper=wall(x+side*.093,z,side,0);
      paper(0,.925,1.82,1.04,0,0xffffff,'plates',[2/2048,2/1024,958/2048,1-482/1024]);
      const u=((522+x*12)/960-.5)*1.82,y=.925+1.04*(1-(105-(z+15)*5.88)/544);
      paper(u,y-.023,.046,.046,.002,0xfff5dc);
      paper(u,y-.016,.032,.032,.005,0xcb3928);
    }
  }

  for(const [x,y,z,tint] of blooms){
    for(const dx of [-.31,0,.31]){
      spray(x+dx,y,z,.34,0x5f9354,7);
      spray(x+dx,y+.098,z,.14,tint,4);
    }
  }
  // A planted end stop and chevrons announce the limit before the car reaches it.
  for(let i=-11;i<=11;i++){
    const x=i*2.94;
    box(x,-75.5,.29,.47,.13,.95,iron);
    box(x,-75.5,.33,.5,1.08,.06,cream);
    if(Math.abs(i)<2)continue;
    rod([x,-.05,-77],[x,3.73,-77],.18,.09,0x6c5a48);
    spray(x,3.6,-77,2.45,i%3?0x889d52:0xbab562,21);
  }
  box(0,-93,14,4.2,0,13.2,0xa18c72,'masonry');
  const backdrop=wall(0,-90.89,0,1);
  for(let i=0;i<4;i++){
    backdrop(0,1+i*3,13,1.84,.016,iron);
    for(let j=-4;j<=4;j++){
      backdrop(j*1.437,1.04+i*3,1.31,1.76,.044,0xffffff,
        (i+j)%4?'glass':'light',grid((i+j+8)%12,4,4));
    }
    box(0,-90.75,13.4,.34,.834+i*3,.16,cream);
  }
  box(0,-75.16,4.96,.15,.26,.45,iron);
  const stop=wall(0,-75.075,0,1);
  for(let j=-8;j<9;j++){
    const x=j*.28;
    face('trim',j%2?0xefbb5f:0x3f4548,[[x+.12,.27,-75.067],[x-.16,.27,-75.067],[x-.28,.694,-75.067],[x,.694,-75.067]]);
  }
  for(const side of [-1,1]){
    const x=side*1.89;
    rod([x,.61,-75.18],[x,1.46,-75.18],.041,.045,iron);
    box(x,-75.18,.13,.13,1.37,.13,0xffc679,'lamps');
  }
  box(0,-75.28,1.63,.175,.915,.62,iron);
  for(const x of [-.61,.61])box(x,-75.3,.074,.072,.83,.205,iron);
  plate(stop,lots.length+rows.length+6,1.57,.94,-.109);
  for(const x of [-1.25,1.25])ground(x,-73.03,2.05,.16,.051,cream);

  furniture.forEach(({kind,x,z,w,d},i)=>{
    if(kind==='bike'||kind==='bins'||kind==='notice'){
      if(kind==='bike')bike(x,z,x<0?0x517d7f:0xb46c3b);
      if(kind==='bins')bins(x,z);
      if(kind==='notice')notice(x,z);
      shadow(x,z,1.3,2.93);
    }else if(kind==='tree'){
      const height=3.12+rnd()*.73;
      box(x,z,w,d,.04,.092,0x655d50);
      for(const s of [-1,1]){
        box(x+.37*s,z,.054,.78,.128,.044,0x9d9b86);
        box(x,z+.37*s,.69,.054,.128,.044,0x9d9b86);
      }
      const bark=0x675444,top=[x+.08,height-.38,z+.083];
      rod([x,.115,z],[x,1.48,z],.155,.109,bark,9);
      rod([x,1.48,z],top,.113,.082,bark,8);
      const foliage=[0x7e9b55,0x9fab4b,0x66925b,0xdca747][Math.floor(4*rnd())];
      spray(x,height+.58,z,1.4+rnd()*.34,foliage,26);
      for(let k=0;k<5;k++){
        const a=k*Math.PI*.4+rnd()*.41,l=.58+rnd()*.33;
        const dx=Math.cos(a)*l,dz=Math.sin(a)*l;
        const y=height-.39+rnd()*.71;
        rod([x+.052,height-.84+rnd()*.24,z+.025],[x+dx,y,z+dz],.071,.022,bark);
        spray(x+dx,y+.32,z+dz,.82+rnd()*.36,foliage,12);
      }
      shadow(x+.65,z-.45,3.55,3.16);
    }else if(kind==='lamp'){
      box(x,z,.22,.22,.04,.42,iron);
      rod([x,.46,z],[x,2.78,z],.072,.043,iron,10);
      for(const y of [.432,.55,2.58])rod([x,y,z],[x,y+.039,z],.091,.088,brass,10);
      box(x,z,.34,.34,2.66,.12,iron);
      box(x,z,.285,.285,2.78,.47,0xffffff,'lamps');
      box(x,z,.41,.41,3.25,.085,iron);
      box(x,z,.29,.29,3.335,.082,brass);
      for(const s of [-1,1])for(const t of [-1,1])box(x+s*.146,z+t*.146,.024,.024,2.78,.47,iron);
      if(Math.abs(x)<3){
        const row=Math.round((-z-19.86)/9.7);
        for(const n of [-1,1]){
          plate(wall(x,z,0,n),x<0?lots.length+row:lots.length+rows.length+(n===1?0:1),1.02,2.13,.078);
        }
        box(x,z,1.05,.13,2.115,.414,iron);
      }
      shadow(x,z,.72,.66);
      ground(x,z,6.4,6.4,.071,0xffffff,'spill');
    }else if(kind==='bench'){
      const side=Math.sign(x);
      for(const s of [-1,1]){
        box(x,z+s*.6,.49,.083,.046,.41,iron);
        box(x+side*.215,z+s*.6,.056,.066,.43,.54,iron);
      }
      for(let j=0;j<4;j++)box(x-.192+j*.127,z,.107,d,.47,.053,0x996442);
      for(let j=0;j<3;j++)box(x+side*.205,z,.06,d,.60+j*.118,.102,0xb28453);
      shadow(x,z,1.19,2.19);
    }else{
      box(x,z,w-.068,d-.066,.052,.37,0x965e44);
      box(x,z,w,d,.408,.091,0xc28a60);
      box(x,z,w-.067,d-.067,.491,.025,0x554635);
      for(const dx of [-.17,.14])spray(x+dx,.62,z,.31,0x66964d,11);
      spray(x+.12,.74,z,.16,i%2?0xffbc4f:0xe97965,5);
      shadow(x,z,1.36,.84);
      ground(x-Math.sign(x)*2,z,3.7,2.7,.071,0xffffff,'spill');
    }
  });
  const canopy=new T.InstancedMesh(new T.PlaneGeometry(),
    new T.MeshStandardMaterial({map:leaves,alphaTest:.44,side:T.DoubleSide,roughness:.94}),clusters.length);
  clusters.forEach(([m,c],i)=>{canopy.setMatrixAt(i,m);canopy.setColorAt(i,c);});
  canopy.name='银杏南路 · 行道树与花箱';groups.add(canopy);

  // Buildings beyond the limit frame the street at its edges; no entrances.
  for(const s of [-1,1]){
    box(s*33.3,-45,.25,60,0,.79,iron);
    box(s*33.3,-45,.31,60,.78,.096,cream);
  }
  box(0,-75.33,67,.25,0,.78,iron);
  box(0,-75.33,67,.31,.78,.098,cream);
  for(let j=0;j<25;j++){
    const x=j<16?(j%2?1:-1)*(38+rnd()*6):(j-20)*9+4.5;
    const z=j<16?-15-Math.floor(j/2)*9:-81-rnd()*7;
    const h=7+Math.floor(rnd()*20);
    box(x,z,7.36,6.8,0,h,finishes[j%6][0],'masonry');
    box(x,z,5.68,5.38,h,1.58,0x777d77);
    for(const [a,b] of [[0,1],[-Math.sign(x),0]]){
      if(!a&&!b)continue;
      const panel=wall(x+a*3.68,z+b*3.4,a,b);
      for(let y=1;y<h-1.74;y+=2.85){
        panel(0,y,6.1,1.74,.049,0x39494e);
        for(let k=-2;k<=2;k++)panel(k*1.209,y+.04,1.097,1.65,.068,0xffffff,
          (j+k+Math.round(y))%5?'glass':'light',grid((k+j+3)%12,4,4));
        panel(0,y-.14,6.3,.14,.072,0xe2dacb);
      }
    }
  }
  for(const [key,b] of batches){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(b.xyz,3));
    if(b.rgb.length)geo.setAttribute('color',new T.Float32BufferAttribute(b.rgb,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));
    geo.setIndex(b.ix);geo.computeVertexNormals();geo.computeBoundingSphere();
    const mesh=new T.Mesh(geo,surface[key]);mesh.name='银杏南路 · '+key;
    mesh.castShadow=key==='masonry';
    mesh.receiveShadow=key!=='shade'&&key!=='plates'&&key!=='spill';
    groups.add(mesh);
  }
  const pools=groups.children.find(o=>o.material===spill);
  const update=(night=0)=>{
    pools.visible=night>.01;
    spill.opacity=night*.23;
    light.emissiveIntensity=night*3.4;
    lamps.emissiveIntensity=night*2.55;
  };
  // The south district is authored as one material-batched group. Keep it
  // mounted at the seam, but allow the caller to hide it while the player is
  // back in the north block. This avoids drawing the full residential pack
  // during ordinary Ginkgo Street play without changing coordinates or doors.
  update.group=groups;
  update.setVisibleAround=streetZ=>{groups.visible=!Number.isFinite(streetZ)||streetZ<8;};
  return update;
}
