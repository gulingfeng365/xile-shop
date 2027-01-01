// One furnished space is live at a time. All coordinates are local to the space,
// in street metres (+z forward). Light levels are supplied by the street clock.
import * as T from './vendor/three.module.min.js';

const pi=Math.PI, bronze=0xc39962, black=0x292e30, ivory=0xfff6df;
const schemes=[
  // upper fabric, dark fabric, oak, accent, wall
  [0x86a99a,0x245452,0xb98054,0xc16948,0xece3cf],
  [0xe5c1a3,0x904431,0x926149,0x367473,0xeee6dd],
  [0xaac4d6,0x2d4964,0xbf9265,0xd49749,0xe2e1dc],
  [0xdcc091,0x565c3e,0xa76244,0x853e45,0xefe5d6]
];
// Retain only four small, immutable source canvases. Each scene still owns
// and releases its own GPU textures; changing floors never retains old rooms.
const finishes=new Map();
function texture(c){
  const map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}
function surface(width,height,draw){
  if(typeof document==='undefined')return null;
  const c=document.createElement('canvas');c.width=width;c.height=height;
  const g=c.getContext('2d');
  draw(g,width,height);
  return texture(c);
}

export function createInterior(lot,floor,unit=0){
  const scene=new T.Scene();
  const house=lot.kind==='house', home=house||unit>0, lobby=!home&&floor===1;
  const hall=!home&&!lobby;
  const W=(lot.w??(house?4.95:8.25))/(unit?4:2)-.13;
  const D=hall?.81:((lot.d??(house?4.6:5.8))-(unit?1.74:0))/2-.10;
  const high=2.84,wide=house&&W>3, exits=[],blocks=[];
  const identity=[...lot.id].reduce((h,c)=>(h*31+c.charCodeAt(0))>>>0,0);
  const theme=(identity+floor+unit)%schemes.length;
  const [cloth,deep,wood,accent,wall]=schemes[theme];
  let seed=identity+unit*751;
  const rnd=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  // Mirror paired studios including landmarks and collision. Never mirror text.
  const sign=unit===2||house&&floor%2===0?-1:1;
  function block(x,z,w,d){blocks.push([sign*x,z,w*.5+.32,d*.5+.32]);}
  function canWalk(x,z){
    return Math.abs(x)<=W-.32&&Math.abs(z)<=D-.32&&
      !blocks.some(([u,v,rx,rz])=>Math.abs(x-u)<rx&&Math.abs(z-v)<rz);
  }
  function exit(x,z,a,action,label,n){
    exits.push({x:sign*x,z,a:a*sign,action,label,...(n?{unit:n}:{})});
  }
  const spawn={x:0,z:hall?-.29:-D+.62,a:hall?-1.18:home?(wide?-.24:-.39)*sign:0,
    pitch:home?-.29:-.13};

  // Batch furnishings per primitive and finish rather than drawing every knob.
  const groups=new Map(),matrix=new T.Object3D();
  function shape(key,x,y,z,w,h,d,tint,ry=0,rx=0,rz=0){
    if(!groups.has(key))groups.set(key,[]);
    matrix.position.set(sign*x,y,-z);
    matrix.rotation.set(rx,sign*ry,sign*rz,'YXZ');
    matrix.scale.set(w,h,d);matrix.updateMatrix();
    groups.get(key).push([matrix.matrix.clone(),new T.Color(tint)]);
  }
  const box=(...p)=>shape(p[6]===wood?'oak':p[6]===bronze?'brass':'solid',...p);
  const rod=(...p)=>shape('cylinder',...p),soft=(...p)=>shape('cotton',...p);
  const oval=(...p)=>shape('sphere',...p);
  const glow=(...p)=>shape('light',...p);
  const skyBlock=(...p)=>shape('city',...p);
  const active={};
  // Weld normals across a rounded box while preserving each face's weave UVs.
  function cushion(){
    const geo=new T.BoxGeometry(1,1,1,5,5,5),p=geo.attributes.position,n=geo.attributes.normal;
    const corner=new T.Vector3(),v=new T.Vector3();
    const regular=t=>Math.sign(t)*(.46*Math.abs(t)+.27);
    for(let i=0;i<p.count;i++){
      v.set(regular(p.getX(i)),regular(p.getY(i)),regular(p.getZ(i)));
      corner.copy(v).clampScalar(-.375,.375);
      v.sub(corner).normalize();
      n.setXYZ(i,v.x,v.y,v.z);
      corner.addScaledVector(v,.125);
      p.setXYZ(i,corner.x,corner.y,corner.z);
    }
    return geo;
  }
  function finish(key){
    if(finishes.has(key))return texture(finishes.get(key));
    const map=surface(256,256,(g,w,h)=>{
      let grain=9483;
      const rnd=()=>((grain=(Math.imul(1664525,grain)+1013904223)>>>0)/4294967296);
      g.fillStyle='#fbf9f6';g.fillRect(0,0,w,h);
      if(key==='oak'){
        for(let k=0;k<890;k++){
          const offset=rnd()*256, bend=rnd()*3;
          g.strokeStyle=rnd()>.32?'#66381526':'#fff6bba1';
          g.lineWidth=.14+rnd()*.96;g.beginPath();
          for(let j=0;j<257;j+=4)g.lineTo(offset+bend*Math.sin(j*.032+offset*.2),j);
          g.stroke();
        }
      }else if(key==='cotton'){
        for(let j=0;j<256;j+=2){
          g.fillStyle='#35291917';g.fillRect(j,0,1,h);g.fillRect(0,j,w,1);
        }
      }else if(key==='brass'){
        for(let j=0;j<256;j++){
          g.fillStyle='rgba(24,20,10,'+(.2*Math.sin(j*.047)**2+rnd()*.1)+')';g.fillRect(j,0,1,h);
        }
      }
      for(let i=0;i<19000;i++){
        g.fillStyle=rnd()>.5?'#13090019':'#fffffff0';g.fillRect(rnd()*w,rnd()*h,.7,.7);
      }
    });
    if(map)finishes.set(key,map.image);
    return map;
  }
  function flush(){
    for(const [key,rows] of groups){
      const geo=key==='cylinder'?new T.CylinderGeometry(.5,.5,1,18):
        key==='sphere'?new T.SphereGeometry(.5,12,8):key==='cotton'?cushion():
        key==='leaves'?new T.IcosahedronGeometry(.5,0):new T.BoxGeometry();
      const mat=key==='light'||key==='lit'?new T.MeshBasicMaterial({toneMapped:false}):
        new T.MeshStandardMaterial({roughness:key==='cylinder'?.41:.83,metalness:key==='cylinder'?.18:0});
      if(['solid','oak','cotton','brass'].includes(key)){
        mat.map=finish(key);
        if(key==='brass'){mat.metalness=.29;mat.roughness=.34;}
        if(key==='solid'&&mat.map){
          mat.map.wrapS=mat.map.wrapT=T.RepeatWrapping;mat.map.repeat.set(2,2);
        }
      }
      active[key]=mat;
      const inst=new T.InstancedMesh(geo,mat,rows.length);
      rows.forEach(([m,c],i)=>{inst.setMatrixAt(i,m);inst.setColorAt(i,c);});
      inst.castShadow=inst.receiveShadow=['oak','sphere','cylinder','cotton','solid','brass'].includes(key);
      scene.add(inst);
    }
    groups.clear();
  }
  function panel(x,y,z,w,h,a,map,flat=false){
    const mat=flat?new T.MeshBasicMaterial({map,toneMapped:false}):new T.MeshStandardMaterial({map});
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),mat);
    mesh.position.set(sign*x,y,-z);mesh.rotation.y=sign*a;
    mesh.receiveShadow=!flat;
    scene.add(mesh);
    return mesh;
  }
  function label(x,y,z,a,w,h,text,tag){
    const map=surface(512,192,(g)=>{
      g.fillStyle='#293637';g.fillRect(0,0,512,192);
      g.strokeStyle='#c3985c';g.lineWidth=4;g.strokeRect(8,8,496,176);
      g.textAlign='center';g.fillStyle='#ffedc9';
      g.font='bold 83px "Noto Sans CJK SC",sans-serif';g.fillText(text,256,103,454);
      g.fillStyle='#dfb47b';g.font='bold 32px sans-serif';g.fillText(tag,256,157,454);
    });
    panel(x,y,z,w,h,a,map,true);
  }
  function painting(x,y,z,a,w,h){
    // An original screen print with layered ridges, sun, reflections and grain.
    const map=surface(512,512,(g)=>{
      const color=v=>'#'+v.toString(16).padStart(6,'0');
      g.fillStyle='#f9efd9';g.fillRect(0,0,512,512);
      g.fillStyle='#f2dbb8';g.fillRect(37,37,438,438);
      g.fillStyle=color(accent);g.beginPath();g.arc(325,153,69,0,2*pi);g.fill();
      for(let j=0;j<3;j++){
        g.fillStyle=color([cloth,wood,deep][j]);g.beginPath();g.moveTo(37,475);
        for(let i=37;i<=475;i+=2)
          g.lineTo(i,215+64*j+52*Math.sin(i/83+theme+j*2)+14*Math.sin(i/30));
        g.lineTo(475,475);g.fill();
      }
      g.fillStyle='#fff4ddaa';
      for(let i=0;i<22;i++)g.fillRect(270+rnd()*49,392+i*3,27+rnd()*77,1.2);
      for(let i=0;i<7000;i++){g.fillStyle=rnd()>.5?'#0000000f':'#ffffff19';g.fillRect(rnd()*512,rnd()*512,2,2);}
    });
    box(x,y,z,w+.06,h+.06,.047,black,a);
    panel(x+.026*Math.sin(a),y,z-.026*Math.cos(a),w,h,a,map);
  }

  function floorMap(){
    return surface(768,768,(g)=>{
      const dx=home?192:96,dy=home?32:96;
      g.fillStyle=home?'#805b43':'#a39883';g.fillRect(0,0,768,768);
      for(let y=0;y<768;y+=dy)for(let x=home?-64*(y/dy%3):0;x<768;x+=dx){
        g.fillStyle=home?['#ba8c62','#b9885c','#c18d61','#d0a37d','#c7946c'][Math.floor(rnd()*5)]:'#d3caba';
        g.fillRect(x,y,dx-1.2,dy-1.2);
        for(let k=0;k<(home?57:163);k++){
          g.fillStyle=rnd()>.5?'#33170912':'#fffbef29';
          g.fillRect(x+rnd()*dx*.85,y+rnd()*dy,home?rnd()*36:2,.4+rnd()*1.6);
        }
      }
      for(const [x,z,rx,rz] of blocks){
        const w=768*(rx-.32)/W,h=768*(rz-.32)/D;
        g.shadowColor='#140d05ab';g.shadowBlur=27;g.fillStyle='#40291d32';
        g.fillRect(384*(1+x/W)-w*.5,384*(1-z/D)-h*.5,w,h);
      }
      g.shadowBlur=0;g.shadowColor='transparent';
      for(const edge of [0,768]){
        const u=g.createLinearGradient(edge,0,edge===0?55:713,0);
        const v=g.createLinearGradient(0,edge,0,edge===0?55:713);
        for(const ramp of [u,v]){
          ramp.addColorStop(0,'#30150471');ramp.addColorStop(1,'#30150400');
          g.fillStyle=ramp;g.fillRect(0,0,768,768);
        }
      }
    });
  }

  box(0,high+.06,0,2*W+.25,.12,2*D+.24,ivory);
  for(const s of [-1,1]){
    box(s*(W+.06),high/2,0,.12,high,D*2,wall);
    box(s*(W-.015),.063,0,.032,.126,D*2,wood);
    box(0,.063,s*(D-.014),W*2,.126,.03,wood);
    box(0,high-.061,s*(D-.06),W*2,.12,.12,ivory);
    glow(0,high-.12,s*(D-.077),W*2,.016,.07,0xffe4af);
  }
  box(0,high/2,-D-.06,W*2+.24,high,.12,wall);
  if(!home)box(0,high/2,D+.06,W*2+.24,high,.12,lobby?deep:wall);

  // The view through a real opening has parallax and a fixed ground elevation.
  // Lower roofs drop below the horizon on the upper storeys.
  function outlook(){
    const y0=-(floor-1)*3;
    const horizon=panel(0,-2,92,212,154,0,surface(512,512,(g,w,h)=>{
      const sky=g.createLinearGradient(0,0,0,h);
      sky.addColorStop(0,'#6093c7');sky.addColorStop(.49,'#e4f1ef');sky.addColorStop(1,'#b3c1c7');
      g.fillStyle=sky;g.fillRect(0,0,w,h);
      for(let i=0;i<56;i++){
        const x=rnd()*w,y=h*.52-rnd()*38;
        g.fillStyle=i%2?'#9aadbccc':'#8aa2b78c';g.fillRect(x,y,9+rnd()*17,154);
        for(let j=y+2;j<h*.61;j+=4){
          g.fillStyle='#cbe8ff26';g.fillRect(x+1,j,8,2);
        }
      }
    }),true);
    horizon.material.fog=false;
    active.sky=horizon.material;
    const win=wide?W-.55:W-.33;
    box(0,.34,D+.06,2*W+.24,.68,.12,wall);
    box(0,2.68,D+.06,2*W+.24,.32,.12,wall);
    for(const s of [-1,1]){
      box(s*(W+win+.12)/2,1.60,D+.06,W-win+.12,1.85,.12,wall);
      box(0,1.6+s*.89,D,2*win,.06,.12,black);
      for(const k of [1,.335])box(s*k*win,1.60,D,.053,1.83,.11,black);
      for(let i=0;i<9;i++){
        const shade=i%2?0xe3d3b8:0xb8ae99;
        box(s*(win+.14-i*.049),1.52,D-.149+(i%2)*.024,.054,2.36,.082,shade);
      }
    }
    box(0,.69,D-.066,2*win+.33,.068,.27,ivory);
    // Soft veil and fine reflected lines give the glazing a distinct surface.
    const pane=panel(0,1.58,D+.03,2*win,1.78,0,surface(384,192,(g,w,h)=>{
      const grad=g.createLinearGradient(0,0,48,h);
      grad.addColorStop(0,'#accaeb44');grad.addColorStop(.68,'#9ec4cf0b');grad.addColorStop(1,'#daedff39');
      g.fillStyle=grad;g.fillRect(0,0,w,h);
      g.fillStyle='#e5f2fe11';g.rotate(.34);g.fillRect(250,-140,23,350);g.fillRect(279,-140,5,350);
    }),true);
    pane.material.transparent=true;pane.material.depthWrite=false;
    active.pane=pane.material;
    // Radiator below the sill.
    box(0,.325,D-.051,1.18,.401,.075,0x7b8079);
    for(let i=0;i<23;i++)box(-.55+i*.05,.325,D-.083,.035,.435,.112,ivory);
    box(0,.101,D-.085,1.24,.021,.113,0xb6b49f);
    rod(-.626,.478,D-.09,.062,.12,.062,bronze,0,0,pi/2);
    for(const [x,h,color] of [[.32,.177,accent],[.10,.111,deep]]){
      const y=.724;
      rod(x,y+h/2,D-.094,h,h,h,color);
      rod(x,y+h-.011,D-.094,h+.016,.025,h+.016,ivory);
      rod(x,y+h+.002,D-.094,h-.008,.011,h-.008,0x452719);
      for(let i=0;i<11;i++){
        const a=2.4*i;
        oval(x+.053*Math.sin(a),y+h+h*.57,D-.094+.053*Math.cos(a),.068,h*(.9+rnd()),.028,
          [0x23603e,0x53773d,0x76a03c][i%3],a,-.71+rnd()*.44);
      }
    }
    box(0,1.055,D,2*win,.03,.066,black);
    rod(0,2.72,D-.16,.045,.38+2*win,.045,bronze,0,0,pi/2);
    // Different building ages, window treatments and setbacks along each street.
    skyBlock(0,y0-.24,49,164,.4,92,0x7b8569);
    for(let i=-12;i<=12;i++){
      const x=i*2.8;
      skyBlock(x,y0+.02,7,2.77,.128,1.5,0xaaa298);
      skyBlock(x,y0+.08,7.8,2.79,.13,.156,0xd6c8b3);
      skyBlock(x,y0+.081,9,.87,.027,.09,0xedcb8d);
      if(i%4===0){
        skyBlock(x,y0+1.7,7.8,.07,3.4,.07,0x344043);
        skyBlock(x,y0+3.41,8.07,.08,.068,.65,0x515654);
        shape('lit',x,y0+3.34,8.36,.34,.11,.24,0x928d77);
      }
    }
    for(let i=-5;i<=5;i++){
      skyBlock(0,y0-.016,9+i*14+70,164,.025,4,0x6c7677);
      skyBlock(i*14+3,y0-.02,52,5,.026,100,0x676f72);
    }
    for(let row=0;row<4;row++)for(let i=-4;i<=4;i++){
      const x=11*i+4*(row%2)+(row===0?4:0),z=16+row*15+rnd()*5;
      const w=5+rnd()*4,h=2.9*(row===0?2+Math.floor(rnd()*4):3+Math.floor(rnd()*(15+row*4)));
      skyBlock(x,y0+h/2,z,w,h,7,[0xe3dccc,0xbbc3c7,0xc7bcb4,0x99acb5][(row+Math.abs(i))%4]);
      skyBlock(x+.55,y0+h+.47,z,3.1,.94,2.7,0x75838a);
      skyBlock(x,y0+h,z,w+.29,.23,7.32,0x687780);
      if((i+row)%3===0){
        skyBlock(x+.47,y0+h+1.76,z,.125,3.5,.125,0x454c51);
        shape('lit',x+.47,y0+h+3.48,z,.144,.26,.144,0xba3426);
      }
      if(!row){
        skyBlock(x,y0+1.29,z-3.72,w+.26,2.65,.36,0x64564c);
        skyBlock(x,y0+2.74,z-4.21,w+.25,.19,1.82,0xbb754c);
        for(let k=-1;k<=1;k++){
          const xx=x+k*w*.29;
          skyBlock(xx,y0+1.24,z-3.93,w*.26,2.42,.09,0x354755);
          skyBlock(xx,y0+2.24,z-4.00,w*.25,.42,.09,0x789099);
          skyBlock(xx,y0+.98,z-4.01,.061,1.96,.12,0x191d20);
        }
      }
      for(let j=row?1:3.9;j<h;j+=2.9){
        if((i+row)%2===0||!row){
          skyBlock(x,y0+j-.47,z-3.59,w+.09,.137,.41,0x8c9498);
          skyBlock(x,y0+j+.07,z-3.78,w-.14,.059,.087,0x545e64);
        }
        for(let k=-1;k<=1;k++){
          const xx=x+k*w*.29;
          shape(rnd()<.27?'lit':'city',xx,y0+j+.45,z-3.53,w*.22,1.55,.084,
            rnd()<.4?0x6b8293:0x486076);
          if(row<=1){
            skyBlock(xx,y0+j+.45,z-3.60,.069,1.64,.067,0xc6bfaf);
            skyBlock(xx,y0+j+.77,z-3.60,w*.22,.074,.066,0xb3ab9d);
          }
        }
      }
    }
    for(let i=-5;i<=5;i++){
      const x=i*5.4+2.24,z=5.56+rnd()*.45;
      skyBlock(x,y0+1.4,z,.28,2.8,.28,wood);
      for(let k=0;k<23;k++)shape('leaves',x+rnd()*3-1.5,y0+2.44+rnd()*2.08,z+rnd(),
        1.46,1.43,1.64,[0x65804b,0x588555,0xbec15e,0x468258][k%4],rnd(),rnd(),rnd());
      for(let k=0;k<14;k++)shape('leaves',x+rnd()*2-1,y0+.49+rnd()*.39,z+rnd(),
        .71,.7,.66,[0x749454,0x407153,0x779f58][k%3],rnd(),rnd(),rnd());
    }
  }
  function planter(x,z,r=.24,h=.56){
    block(x,z,r*2,r*2);
    rod(x,h*.5,z,r*1.8,h,r*1.8,ivory);
    for(let i=0;i<12;i++)rod(x,h*(.12+i*.064),z,r*1.834,h*.012,r*1.834,0xcdba9e);
    rod(x,h*.05,z,r*1.86,h*.1,r*1.86,bronze);
    rod(x,h*.96,z,r*1.96,h*.13,r*1.96,bronze);
    rod(x,h*1.035,z,r*1.75,.023,r*1.75,0x563e2d);
    for(let j=0;j<15;j++){
      const a=2.4*j,v=(.7+rnd())*h;
      oval(x+r*Math.sin(a),h+v*.44,z-r*Math.cos(a),.67*r,v,.36*r,
        [0x3c724d,0x88a04a,0x296451][j%3],-a,.27+rnd()*.48);
    }
  }
  function pendant(x,z,y,r){
    rod(x,(high+y)/2,z,.013,high-y,.013,black);
    rod(x,y,z,r*2,.15,r*2,bronze);
    glow(x,y-.078,z,r*1.32,.025,r*1.32,ivory);
  }
  function doorway(x,z,a,title,caption){
    const nx=Math.sin(a),nz=-Math.cos(a);
    const slab=(dx,y,lift,w,h,d,c)=>box(x+dx*Math.cos(a)+nx*lift,y,z+dx*Math.sin(a)+nz*lift,w,h,d,c,a);
    slab(0,1.14,.04,1.14,2.28,.082,black);
    slab(0,1.099,.09,.986,2.18,.05,wood);
    for(const side of [-1,1])slab(side*.374,1.095,.117,.013,2.158,.01,bronze);
    slab(.312,1,.131,.084,.26,.04,black);
    slab(.24,1,.177,.18,.026,.04,bronze);
    label(x+nx*.132,1.64,z+nz*.132,a,.56,.207,title,caption);
  }
  function elevator(s){
    const z=s*D;
    const layer=(x,y,t,w,h,d,c)=>box(x,y,z-s*t,w,h,d,c);
    layer(0,1.17,.045,1.91,2.34,.09,bronze);
    layer(0,1.134,.098,1.68,2.27,.05,black);
    for(const side of [-1,1]){
      layer(side*.408,1.11,.14,.8,2.22,.042,0x979793);
      layer(side*.7,1.11,.166,.024,2.22,.015,ivory);
    }
    layer(1.13,1.12,.10,.175,.4,.079,black);
    for(const dy of [-.09,.09])glow(1.13,1.12+dy,z-s*.15,.06,.056,.018,0xffdd99);
    label(0,2.49,z-s*.136,s===1?0:pi,.7,.255,'电梯  '+floor+'F','LIFT');
    exit(0,z-s*.67,s===1?0:pi,'lift','乘电梯');
    if(hall)Object.assign(exits.at(-1),{arrivalYaw:-1.17,arrivalPitch:-.14});
  }
  function books(x,y,z,width,turn=false){
    for(let offset=-width*.46;offset<width*.43;){
      const h=.172+rnd()*.133,w=.027+rnd()*.042;
      const cx=x+(turn?0:offset),cz=z+(turn?offset:0);
      box(cx,y+h*.5,cz,turn?.197:w,h,turn?w:.197,
        [ivory,accent,cloth,deep,0x726049][Math.floor(rnd()*5)]);
      box(cx-(turn?.1:0),y+h*.69,cz+(turn?0:.1),turn?.006:w*.86,.011,turn?w*.86:.006,bronze);
      offset+=w+.004;
    }
  }
  function cabinet(x,z,d,w,h){
    box(x,h/2,z,w,h,d,wood);
    box(x,h*.53,z+d*.5,w-.1,h-.15,.035,black);
    for(const i of [0,1]){
      const y=.125+i*h*.42;
      box(x,y,z+d*.61,w+.007,.028,.249,wood);
      books(x,y+.015,z+d*.631,w-.15);
    }
  }
  function mug(x,y,z){
    rod(x,y+.062,z,.094,.124,.094,ivory);
    rod(x,y+.125,z,.083,.004,.083,0x56372a);
    box(x+.069,y+.069,z,.017,.073,.017,ivory);
    for(const dy of [.041,.097])box(x+.057,y+dy,z,.038,.019,.017,ivory);
  }
  function foyer(){
    if(hall){
      elevator(-1);
      for(const n of [1,2]){
        const num=floor+'0'+n,x=W*.55*(n===1?-1:1);
        doorway(x,D,0,num,'RESIDENCE');
        exit(x,D-.69,0,'unit','进入 '+num+' 室',n);
        Object.assign(exits.at(-1),{arrivalYaw:n===1?1.94:-1.94,arrivalPitch:-.12});
      }
      painting(0,1.39,D-.04,0,1.37,1.53);
      for(const s of [-1,1]){
        planter(s*(W-.34),.02,.25,.53);
        glow(s*W/2,high-.06,0,2.8,.058,.15,ivory);
        box(s*W/2,.01,.21,.99,.02,.52,deep);
      }
      return;
    }
    elevator(1);
    doorway(0,-D,pi,'返回街区','STREET');
    exit(0,-D+.68,pi,'street','返回街区');
    for(const s of [-1,1]){
      for(let i=0;i<31;i++)box(s*(1.44+i*.084),1.37,D-.042,.05,2.74,.084,wood);
      planter(s*(W-.58),D-.63,.31,.76);
      box(s*.96,.004,0,.043,.008,2*D,bronze);
      painting(s*(W-.041),1.57,.31,-s*pi/2,1.64,1.42);
      for(const z of [-1.68,0,1.68])pendant(s*.78,z,2.52,.13);
    }
    // Mail wall and waiting bench.
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){
      const x=-3.18+i*.51,y=.81+j*.308;
      box(x,y,D-.133,.49,.29,.15,deep);
      box(x,y+.046,D-.22,.26,.038,.03,black);
      box(x+.12,y-.067,D-.22,.07,.038,.022,bronze);
    }
    label(-2.4,2.14,D-.13,0,.77,.286,'信箱','MAIL');
    block(-W+.55,-.45,1,2.52);
    box(-W+.55,.26,-.45,.96,.47,2.46,wood);
    soft(-W+.21,.72,-.45,.25,.74,2.48,deep);
    for(let i=0;i<3;i++)soft(-W+.64,.48,-1.27+i*.82,.78,.21,.79,cloth);
    block(2.5,.49,2.36,.84);
    box(2.5,.5,.49,2.2,1,.71,deep);
    box(2.5,1,.49,2.36,.093,.84,ivory);
    for(let i=0;i<21;i++)box(1.5+.1*i,.50,.115,.027,.899,.037,wood);
    box(2.5,1.29,.57,.63,.37,.07,black);
    box(2.5,1.264,.528,.096,.051,.017,bronze);
    mug(2.96,1.05,.49);
    for(let k=0;k<4;k++)box(1.71,1.064+k*.034,.384,.328,.033,.242,k%2?wood:ivory,.078*k);
    for(const s of [-1,1]){
      box(s*.861,1.13,-D+.045,.118,.232,.069,black);
      glow(s*.861,1.176,-D+.093,.062,.023,.017,0x8ee0ad);
    }
    rod(2.5,1.115,.57,.066,.16,.066,black);
    label(2.4,1.72,D-.117,0,1.66,.59,lot.name,'LOBBY    /    01');
    planter(3.25,-1.81);
  }
  function studio(){
    outlook();
    if(!house||floor===1){
      doorway(0,-D,pi,house?'返回街区':'返回走廊',house?'STREET':'HALL');
      exit(0,-D+.64,pi,house?'street':'hall',house?'返回街区':'回到走廊');
    }else painting(0,1.47,-D+.044,pi,1.03,1.29);
    if(house){
      const x=-W+.73;
      doorway(x,-D,pi,'楼梯 '+floor+'F','STAIRS');
      exit(x,-D+.63,pi,'lift','走楼梯');
      Object.assign(exits.at(-1),{arrivalYaw:sign*.71,arrivalPitch:-.27});
    }
    const gw=wide?2.95:W*.86;
    box(wide?.34:0,.009,.26,gw,.018,D*1.21,deep);
    for(const s of [-1,1]){
      box((wide?.34:0)+s*(gw/2-.091),.021,.26,.026,.006,D*1.21-.16,ivory);
      box(wide?.34:0,.021,.26+s*(D*.605-.08),gw-.16,.006,.024,ivory);
    }
    // Bed, linen and low bedside rack.
    const bedW=wide?1.71:1.08,bx=-W+bedW/2+.088,bz=D-1.41;
    block(bx,bz,bedW,2.29);
    box(bx,.18,bz,bedW,.36,2.19,wood);
    soft(bx,.438,bz,bedW,.205,2.122,ivory);
    box(bx,.243,bz-1.099,bedW-.07,.024,.024,bronze);
    soft(bx,.549,bz-.30,bedW+.024,.163,1.53,cloth);
    soft(bx,.594,bz+.316,bedW+.034,.116,.24,ivory);
    soft(bx,.622,bz-.789,bedW+.052,.085,.424,deep);
    for(let j=0;j<4;j++)box(bx,.667,bz-.673-j*.014,bedW*.77,.004,.007,cloth);
    soft(bx+bedW*.22,.689,bz+.58,bedW*.33,.275,.19,accent,-.09,-.46);
    for(let i=0;i<(wide?2:1);i++)soft(bx+(wide?i*.78-.39:0),.601,bz+.75,.75,.204,.46,ivory,0,.1);
    painting(-W+.042,1.58,bz,pi/2,1.29,1.05);
    if(!wide){
      // Wall-mounted bedside light and a narrow shelf clear of the mattress.
      const nx=-W+.143,nz=bz+.95;
      box(nx,1.048,nz,.256,.042,.35,wood);
      rod(nx,1.091,nz,.137,.052,.137,bronze);
      rod(nx,1.219,nz,.022,.26,.022,black);
      rod(nx,1.385,nz,.217,.167,.217,ivory);
      glow(nx,1.299,nz,.122,.019,.123,0xffdf9f);
    }
    if(wide){
      // Open slatted screen leaves a full passage at the foot of the bed.
      const x=-W+2.03;
      block(x,D-1.39,.13,2.16);
      for(let i=0;i<17;i++)box(x,high/2,D-.35-i*.13,.104,high,.052,wood);
      const sx=x+.57;
      block(sx,D-1.48,1,2.12);
      box(sx,.31,D-1.48,.95,.37,2.07,deep);
      soft(sx-.354,.695,D-1.48,.26,.71,2.05,cloth);
      for(let i=0;i<3;i++){
        soft(sx+.101,.502,D-2.15+i*.67,.731,.17,.65,cloth);
        soft(sx-.166,.74,D-2.15+i*.67,.29,.53,.57,i===1?accent:deep,0,.09,.28);
      }
      block(.69,.94,1.05,1.05);
      rod(.69,.44,.94,1.05,.083,1.05,wood);
      rod(.69,.2,.94,.39,.4,.39,black);
      box(.65,.505,.91,.34,.051,.24,ivory,.29);
      box(.65,.536,.91,.36,.018,.245,accent,.29);
      box(.62,.546,.97,.19,.002,.046,ivory,.29);
      mug(.863,.481,1.236);
      block(2.13,-D+.314,1.54,.524);
      cabinet(2.13,-D+.314,.518,1.54,.93);
      if(floor===1)planter(W-.69,D-.68);
      else planter(W-1.94,D-.44,.167,.41);
    }
    if(house&&floor>1)upperStorage();else galley();
    workArea();
    pendant(.085,.35,2.39,.252);
  }
  function upperStorage(){
    const x=W-.335,z=-D+1.16;
    block(x,z,.643,2.05);
    // Clothes, drawers and travel cases on the sleeping floor; a book-lined
    // office in taller homes. All handles stay behind the collision margin.
    box(x,1.164,z,.603,2.31,2,wood);
    box(x-.302,1.15,z,.015,2.19,1.92,black);
    for(let k=0;k<3;k++){
      const q=z+(k-1)*.635;
      for(let j=0;j<2;j++){
        const y=.192+j*.254;
        box(x-.314,y,q,.034,.237,.613,deep);
        box(x-.342,y+.04,q,.033,.027,.223,bronze);
      }
      if(floor===2&&k!==1){
        box(x-.314,1.41,q,.032,1.676,.612,cloth);
        rod(x-.353,1.27,q+(k?-.21:.21),.037,.362,.037,bronze);
        continue;
      }
      box(x-.025,1.399,q,.44,1.683,.603,wood);
      for(let j=0;j<4;j++){
        const y=.574+j*.416;
        box(x-.281,y,q,.314,.031,.621,wood);
        if((j+k)%3===1){
          for(let m=0;m<3;m++)soft(x-.32,y+.066+m*.094,q,.23,.091,.45,m%2?cloth:ivory);
        }else books(x-.321,y+.016,q,.55,true);
      }
      glow(x-.325,2.217,q,.113,.015,.604,0xffd29e);
    }
    for(const s of [-1,1]){
      soft(x,2.479,z+s*.413,.49,.308,.69,s===1?deep:cloth);
      box(x-.247,2.48,z+s*.413,.028,.051,.179,bronze);
    }
  }
  function galley(){
    // A compact galley with tile backsplash, hob, sink and wall cupboards.
    const cx=W-.322,z=-D+1.16;
    block(cx,z,.635,2.05);
    box(cx,.423,z,.556,.84,1.95,wood);
    box(cx,.89,z,.636,.092,2.04,ivory);
    for(let i=0;i<3;i++){
      const v=z+(i-1)*.64;
      box(cx-.291,.462,v,.059,.732,.61,i===0?black:deep);
      box(cx-.346,.753,v,.049,.035,.26,bronze);
      box(W-.189,2.124,v,.35,.72,.62,wood);
      box(W-.376,1.83,v,.034,.03,.24,bronze);
      for(let j=0;j<3;j++)for(let k=0;k<4;k++)
        box(W-.027,1.04+j*.254,v+(k-1.5)*.16,.037,.241,.151,(i+j+k)%2?0xe2dac5:0xe9e1ce);
    }
    glow(W-.27,1.752,z,.13,.036,1.9,0xffde9e);
    // Condiments, tiled splashback and oven controls.
    for(let i=0;i<3;i++){
      const x=W-.164-i*.119,h=.15+i*.039;
      rod(x,.936+h*.5,z,.089,h,.089,[0x463b1c,0x5c6c2b,0x724123][i]);
      rod(x,1.008+h,z,.038,.145,.038,0x534525);
      rod(x,1.072+h,z,.047,.036,.047,bronze);
      rod(x,.926+h*.5,z,.095,h*.51,.095,ivory);
    }
    box(cx-.329,.455,z-.64,.02,.39,.525,0x243037);
    for(let i=0;i<3;i++)rod(cx-.351,.663,z-.813+i*.175,.054,.054,.054,bronze,0,0,pi/2);
    box(cx,.945,z-.589,.477,.028,.704,black);
    for(const dz of [-.15,.15])rod(cx,.961,z-.589+dz,.197,.009,.197,0x7a8583);
    for(const dz of [-.15,.15])rod(cx,.967,z-.589+dz,.175,.009,.175,0x292d30);
    for(let i=0;i<3;i++)glow(cx-.183,.962,z-.58+i*.044,.018,.004,.019,0xffad74);
    box(cx,.946,z+.57,.441,.029,.51,0x899492);
    box(cx,.961,z+.57,.359,.008,.438,0x3b4547);
    rod(W-.109,1.104,z+.57,.045,.34,.045,bronze);
    rod(W-.194,1.256,z+.57,.041,.21,.041,bronze,0,0,pi/2);
    rod(W-.289,1.221,z+.57,.044,.101,.044,bronze);
    rod(cx,.968,z+.57,.059,.01,.059,black);
    box(cx-.161,.986,z+.57,.032,.058,.307,0x536562);
  }
  function workArea(){
    if(wide&&floor===1){
      box(W-.11,1.44,1.076,.19,1.047,1.62,black);
      box(W-.215,1.44,1.076,.035,.965,1.54,0x223444);
      glow(W-.229,.939,1.661,.014,.012,.04,0x7cefad);
      box(W-.17,.702,1.22,.358,.06,1.95,wood);
      for(let k=0;k<4;k++)box(W-.204,.758+k*.047,1.29,.239,.045,.314,k%2?accent:ivory,.18);
    }else{
      const tz=D-.91;
      block(W-.327,tz,.634,1.22);
      box(W-.325,.79,tz,.65,.085,1.221,wood);
      for(const dz of [-.504,.504])box(W-.325,.391,tz+dz,.42,.78,.047,black);
      const stool=W-.913;
      block(stool,tz,.431,.431);
      rod(stool,.46,tz,.432,.099,.432,accent);
      rod(stool,.216,tz,.12,.42,.12,black);
      rod(stool,.045,tz,.387,.056,.387,black);
      if(theme%2===0||floor===3){
        box(W-.366,.847,tz,.321,.028,.437,0x777c80);
        box(W-.234,.986,tz,.02,.302,.434,black,0,0,-.09);
        box(W-.25,.988,tz,.013,.275,.41,0x234554,0,0,-.09);
        for(let i=0;i<6;i++){
          const len=[.135,.215,.117,.238,.183,.162][i];
          glow(W-.256-i*.0016,1.062-i*.019,tz+.13-len/2,.005,.006,len,
            [0xffab7a,0x72c5a4,0xa8cdc9][i%3]);
        }
        for(let j=0;j<4;j++)for(let i=0;i<12;i++)box(W-.297-.031*j,.863,tz-.165+.03*i,.026,.008,.025,black);
        box(W-.465,.862,tz,.063,.008,.14,0x535861);
      }else{
        for(let i=0;i<4;i++)box(W-.329,.86+i*.047,tz-.03,.291,.045,.23,i%2?accent:ivory,.11*i);
      }
      mug(W-.408,.835,tz-.409);
      box(W-.127,1.64,tz,.256,.042,1.15,wood);
      books(W-.126,1.661,tz,.99,true);
      rod(W-.352,.851,tz+.292,.154,.031,.154,black);
      rod(W-.352,.978,tz+.292,.039,.302,.039,black);
      oval(W-.352,1.185,tz+.292,.231,.173,.231,ivory);
      if(!house)planter(-W+.416,-D+.401,.208,.414);
    }
  }
  if(home)studio();else foyer();
  // Bake a soft contact shadow for walk-blocking objects into the floor.
  const ground=panel(0,0,0,W*2,D*2,0,floorMap());
  ground.rotation.x=-pi/2;
  flush();
  const sun=new T.DirectionalLight(0xfff1d8,2.21);
  sun.position.set(-1.15,1.86,-5.73);
  sun.castShadow=home;
  Object.assign(sun.shadow.camera,{left:-6,right:6,top:4.5,bottom:-4.5,near:.18,far:14});
  sun.shadow.mapSize.set(1024,1024);
  sun.shadow.normalBias=.015;sun.shadow.bias=-.0002;
  sun.shadow.autoUpdate=false;sun.shadow.needsUpdate=true;
  const ambient=new T.HemisphereLight(0xfffcf1,0xe2c4a6,1.84);
  const lamp=new T.PointLight(0xffd9a6,4.5,8,1.64);
  lamp.position.set(0,2.19,home?-.35:0);
  const spot=new T.PointLight(0xffc284,1.1,2.8,1.6);
  if(!home)spot.position.set(0,2.29,hall?-.28:-D+.59);
  else if(wide)spot.position.set(1.14,2.12,-1.17);
  else spot.position.set(sign*(-W+.344),1.274,.46-D);
  scene.add(sun,ambient,lamp,spot);
  scene.background=new T.Color();
  scene.fog=new T.Fog(0xcce2ed,11,94);
  function setNight(n){
    const dark=T.MathUtils.clamp(n,0,1);
    scene.background.set(0xb6dcf1).lerp(new T.Color(0x102145),dark);
    scene.fog.color.copy(scene.background);
    ambient.intensity=(home?1.52:1.79)-dark*.71;
    lamp.intensity=(home?4.72:7.79)+dark*3.95;
    spot.intensity=home&&!wide?.27+.49*dark:1.74+1.63*dark;
    sun.intensity=home?2.74*(1-dark):0;
    if(active.pane)active.pane.opacity=1-.66*dark;
    if(active.sky)active.sky.color.set(0xffffff).lerp(new T.Color(0x1d3357),dark);
    if(active.city)active.city.color.set(0xffffff).lerp(new T.Color(0x384876),dark);
    if(active.lit)active.lit.color.set(0xffffff).lerp(new T.Color().setRGB(13,6.33,1.24),dark);
  }
  setNight(0);
  return {scene,spawn,canWalk,exits,setNight,dispose(){
    sun.shadow.dispose();
    scene.traverse(o=>{
      if(!o.isMesh)return;
      o.geometry.dispose();o.material.map?.dispose();o.material.dispose();
      if(o.isInstancedMesh)o.dispose();
    });
    scene.clear();
  }};
}
