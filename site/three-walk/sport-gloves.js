// Xile field outfit. The prop, both gloves and both sleeves share one depth
// buffer. This mesh is created only for the in-hand view, never in the shop.
import * as T from './vendor/three.module.min.js';

const V = T.Vector3;
const tau = Math.PI * 2;
const graphite=0x282b30, hide=0x453e38, suede=0x685846, cord=0xaca18b;
const canvas=0x414941, seam=0x18191c, trim=0xbd7939;

// Keep the stitches in the geometry. This small tile only supplies the grain.
function swatch(cloth) {
  const n=128, pixels=new Uint8Array(n*n*4);
  let seed=431;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=4*(y*n+x), a=x*tau/8, b=y*tau/8;
    const twill=Math.cos(a+b)*Math.sin(b-a)+.5*Math.cos(2*a+b);
    const grain=cloth?32*twill+18*rnd():23*Math.cos(a+Math.sin(2*b))*(rnd()-.5)+38*rnd();
    pixels[i]=pixels[i+1]=pixels[i+2]=T.MathUtils.clamp(198+grain,118,254);
    pixels[i+3]=255;
  }
  const tex=new T.DataTexture(pixels,n,n);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.generateMipmaps=true;
  tex.minFilter=T.LinearMipmapLinearFilter;
  tex.magFilter=T.LinearFilter;
  tex.anisotropy=2;
  tex.needsUpdate=true;
  return tex;
}

export function makeCostume(fit) {
  const root=new T.Group();
  root.name='Xile / field gloves';
  const leather=batch('Brushed leather',false), textile=batch('Woven cuff',true);
  function batch(name,cloth) {
    const map=swatch(cloth);
    const m=new T.MeshStandardMaterial({vertexColors:true,map,bumpMap:map,
      roughness:cloth ? .96 : .71,roughnessMap:map,bumpScale:cloth ? .0042 : .0033});
    m.name=name;
    return {mat:m,p:[],uv:[],c:[],ix:[]};
  }

  // Sweep rounded, non-circular sections. Row order runs from the first
  // knuckle to the fingertip or from the palm toward the forearm.
  let origin, unit;
  function loft(batch,rows,tint,axis,n=16,warp=null,fixed=false) {
    const offset=batch.p.length/3;
    const path=rows.map(([x,y,z])=>new V(x,y,z));
    const guide=new V(...axis), a=new V(), b=new V(), t=new V(), q=new V();
    const color=new T.Color();
    let v=0;
    for(let i=0;i<rows.length;i++){
      const row=rows[i], [, , ,rx,rz=rx,light=1,ink=tint]=row;
      const cur=path[i], prev=path[Math.max(0,i-1)], next=path[Math.min(rows.length-1,i+1)];
      if(i)v+=cur.distanceTo(prev);
      t.subVectors(next,prev).normalize();
      if(fixed)t.set(0,-1,0);
      b.crossVectors(t,guide).normalize();
      a.crossVectors(b,t).normalize();
      guide.copy(a);
      color.setHex(ink);
      for(let k=0;k<n;k++){
        const angle=k*tau/n, u=Math.cos(angle),w=Math.sin(angle);
        q.copy(cur).addScaledVector(a,rx*u).addScaledVector(b,rz*w);
        if(warp)warp(q,u,w,i,angle);
        const shade=light*(.84+.16*(a.y*u+b.y*w))*(.93+.07*(a.z*u+b.z*w));
        batch.p.push(origin[0]+q.x*unit,origin[1]+q.y*unit,origin[2]+q.z*unit);
        batch.c.push(color.r*shade,color.g*shade,color.b*shade);
        batch.uv.push(k/n*2.4,v*.34);
        if(!i)continue;
        const l=offset+(i-1)*n+k, r=offset+(i-1)*n+(k+1)%n;
        batch.ix.push(l,r,l+n,r,r+n,l+n);
      }
    }
    const end=offset+(rows.length-1)*n;
    for(let k=1;k<n-1;k++)batch.ix.push(offset,offset+k+1,offset+k,end,end+k,end+k+1);
  }
  // Tangent-continuous piping and individual short lockstitches.
  function pipe(points,r,color,axis=[0,1,0],dashes=0) {
    const curve=new T.CatmullRomCurve3(points.map(p=>new V(...p)));
    const at=t=>[...curve.getPointAt(t).toArray(),r,r,1.12];
    if(dashes){
      for(let i=0;i<dashes;i++)loft(textile,[at(i/dashes),at((i+.61)/dashes)],color,axis,5);
    }else loft(leather,curve.getPoints(12).map(p=>[...p.toArray(),r]),color,axis,7);
  }
  function finger(rows,axis,back=false) {
    loft(leather,rows,hide,axis,16,(p,u,w,i)=>{
      // Subtle flex folds on the side of the glove, away from the contact.
      if(i>1&&i<rows.length-2)p.y+=.023*u*w;
    });
    const a=rows[1],b=rows[2],c=rows[3];
    const side=back?1:-1;
    const seamLine=[a,b,c].map(([x,y,z,r,s])=>[x,y+(back?-.13:r*.45),z+side*(s||r)*.9]);
    pipe(seamLine,.023,seam,axis);
    pipe(seamLine.map(([x,y,z])=>[x,y+.044,z+.019*side]),.012,cord,axis,6);
  }
  // The wrist and cuff use one continuous contour with a wrapped strap,
  // gathered jacket folds and a contrasting double row of thread.
  function sleeve(start,direction,radius,other) {
    const dir=new V(...direction).normalize(), base=new V(...start);
    const guide=other?[1,0,0]:[0,0,1];
    const a=new V(...guide), b=new V().crossVectors(dir,a).normalize();
    a.crossVectors(b,dir).normalize();
    const at=(t,rad,y=rad,ao=1,col=canvas)=>[...base.clone().addScaledVector(dir,t).toArray(),
      rad*radius,y*radius,ao,col];
    const r=(t,rad,ao,col)=>at(t,rad,rad*.9,ao,col);
    const edgeA=[],edgeB=[];
    loft(textile,[
      r(-1.05,.81,.58,graphite),r(-.47,.93,.97,hide),r(-.2,.94,.8,hide),
      r(-.11,.99,.7,seam),r(-.05,1.07,.9,graphite),r(.04,1.09,1.1,graphite),
      r(.1,1.06,.77,seam),r(.17,1.09,1.13,graphite),r(.74,1.12,1.08,graphite),
      r(.81,1.11,.7,seam),r(.88,1.14,.86,graphite),r(.98,1.13,.56,seam),
      r(1.04,1.04,.43,seam),r(1.12,1.14,.66,canvas),r(1.31,1.21,1.14,canvas),
      r(1.45,1.22,1,canvas),r(1.57,1.15,.64,canvas),r(1.87,1.24,.98,canvas),
      r(2.25,1.27,1,canvas),r(2.5,1.23,.78,canvas),r(2.71,1.3,1,canvas),
      r(3.4,1.36,.98,canvas),r(4.3,1.39,.9,canvas),r(4.52,1.32,.75,canvas),
      r(4.9,1.43,.95,canvas),r(5.6,1.57,1,canvas),r(6.3,1.56,.85,canvas),
      r(6.97,1.51,.77,canvas),r(7.54,1.68,1,canvas),r(8.14,1.65,.91,canvas),
      r(9.26,1.8,1,canvas),r(11.8,1.98,.86,canvas),r(14,2.07,.95,canvas),
      r(18.5,2.3,.9,canvas),r(23,2.45,.81,canvas)
    ],canvas,guide,32,(p,u,w,i,angle)=>{
      if(i<13)return;
      const ripple=.058*Math.cos(5*angle+i*.7)+.042*Math.sin(8*angle-i*.24);
      p.addScaledVector(a,u*ripple).addScaledVector(b,w*ripple);
      p.addScaledVector(dir,.17*Math.sin(3*angle+i*.57));
      const k=Math.round(32*angle/tau);
      if(k===(other?7:2)||k===(other?8:3)){
        p.addScaledVector(a,.04*u).addScaledVector(b,.04*w);
        (k===(other?7:2)?edgeA:edgeB).push(p.toArray());
      }
    });
    // Follow the actual jacket folds instead of a straight seam through them.
    pipe(edgeA,.031,0x303834,guide);
    pipe(edgeB,.018,0x888775,guide,52);
    // Front-facing tab. Both edges follow the curvature of the same cuff.
    const theta=Math.atan2(b.z,a.z);
    const wrap=(angle,t,extra=0)=>base.clone().addScaledVector(dir,t)
      .addScaledVector(a,Math.cos(angle+theta)*(1.13*radius+extra))
      .addScaledVector(b,Math.sin(angle+theta)*(1.017*radius+extra)).toArray();
    for(const h of [.19,.71]){
      const points=Array.from({length:12},(_,i)=>wrap(-1.54+i*.28,h));
      pipe(points,.016,cord,dir.toArray(),24);
    }
    const tab=Array.from({length:14},(_,i)=>{
      const x=i/13;
      return [...wrap(-.69+.92*x,.45,.045),.25*(i===0||i===13 ? .68 : 1),.064];
    });
    loft(leather,tab,0x41413e,dir.toArray(),14);
    for(let i=0;i<3;i++){
      const x=-.49+.16*i;
      pipe([wrap(x,.33,.12),wrap(x+.073,.56,.12)],.039,trim,guideForTab());
    }
    function guideForTab(){return a.clone().multiplyScalar(Math.cos(theta)).addScaledVector(b,Math.sin(theta)).toArray();}
  }

  origin=fit.origin;
  unit=fit.height/(fit.support?3.82:4.12);
  const W=fit.width/unit, D=fit.depth/unit, lean=fit.lean/unit/4.12;
  const x=h=>W+lean*h;
  // Heel, palm edge and the soft web of the thumb. The inside of the glove
  // follows the slant of this individual prop, not an average screen anchor.
  loft(leather,[
    [x(0)-.04,.77,-.14,.46,D*.84,.47],
    [x(.3),.035,-.08,.8,D+.34,.75],
    [x(.79),-.79,-.08,1.12,D+.74,1.01],
    [x(1.46)+.1,-1.46,-.07,1.27,D+.83,1.08],
    [x(2.17)+.12,-2.17,-.06,1.39,D+.81,1],
    [x(2.96),-2.96,-.06,1.37,D+.68,.96],
    [x(3.56)-.13,-3.56,-.11,1.09,D+.39,.84],
    [x(3.94),-3.94,-.11,.6,D*.9,.67]
  ],hide,[1,0,0],28,(p,u,w)=>{
    if(u<0)p.x+=(-u)*(.38-1.78*w*w);
  },true);
  for(let i=0;i<4;i++){
    const h=[.34,1.33,2.29,3.18][i], r=[.51,.532,.495,.423][i];
    const u=lean*h, z=D, len=[.68,.76,.65,.45][i]*W;
    finger([
      [W+u+.75,-h-.66,-z+.3,r*.67,.41,.52],
      [W+u-.12,-h-.21,-z-.36,r*1.06,r,1.08,suede],
      [u+W*.42,-h-.1,-z-.49,r,r,.92],
      [u-.02,-h-.03,-z-.33,r*1.01,r,.86],
      [u-.36,-h-.03,-z*.63,r*.97,r*.96,.88],
      [u-.44,-h,0,r*.91,r*.95,.72],
      [u-.45,-h+.035,z*.56,r*.98,r*1.08,1.12,suede],
      [u-.31,-h+.045,z+.09,r*.99,r*1.04,1.14,suede],
      [u+.016,-h+.04,z+.36,r*.91,r*.96,1.02,hide],
      [u+len*.36,-h-.03,z+.44,r*.82,r*.87,.82,hide],
      [u+len*.44,-h-.05,z+.423,r*.79,r*.85,.62,graphite],
      [u+len*.52,-h-.07,z+.433,r*.85,r*.91,1.08,graphite],
      [u+len*.81,-h-.16,z+.41,r*.81,r*.82,1.02,graphite],
      [u+len*.96,-h-.19,z+.38,r*.66,r*.65,.85,graphite],
      [u+len,-h-.19,z+.38,r*.29,r*.34,.66,graphite]
    ],[0,1,0]);
    pipe([[u-.27,-h+.31,z+.23],[u+.03,-h+.32,z+.52],[u+len*.39,-h+.20,z+.71]],
      .013,cord,[0,1,0],5);
  }
  // The leather web between the palm and the thumb is fuller on the
  // back of the hand. The side panel rolls into the thumb and wrist.
  loft(leather,[
    [W-.23,.47,D*.32,.37,.52,.48],[W-.23,.05,D*.6,1.04,.74,.78],
    [W-.06,-.59,D*.76,1.33,.87,.95],[W+.13,-1.21,D*.89,1.46,.98,1.12],
    [W+.66,-2.05,D*.91,1.54,.94,1.05],[x(2.65)+.06,-2.81,D*.74,1.22,.9,.84],
    [x(3.13)+.12,-3.41,D*.55,.72,.48,.61]
  ],hide,[1,0,0],24,null,true);
  // Thumb tapers in two arcs and overlaps the fingertips in depth.
  const reach=W*.57;
  loft(leather,[
    [x(2)+.65,-2.75,.35,.76,.83,.6],
    [x(2)+.43,-2.18,D*.91,.93,.82,.94],
    [W+.18,-1.59,D+.58,.9,.72,1.14],
    [W-.25,-1.02,D+.98,.68,.57,1.1,suede],
    [W-.52,-.64,D+1.11,.62,.54,.96,suede],
    [W-.69,-.48,D+1.15,.58,.51,.74,hide],
    [W-.81,-.34,D+1.17,.59,.52,1.06,hide],
    [reach,-.08,D+1.19,.55,.51,1.03,hide],
    [reach-.16,.035,D+1.17,.52,.47,.82,graphite],
    [reach-.36,.12,D+1.17,.54,.48,1.02,graphite],
    [reach-.59,.19,D+1.08,.52,.46,1.11,graphite],
    [reach-.93,.285,D+.98,.47,.42,.95,graphite],
    [reach-1.11,.28,D+.93,.32,.34,.86,graphite],
    [reach-1.17,.26,D+.92,.09,.1,.72,graphite]
  ],hide,[0,1,0],20);
  const palmArc=[[W+1.67,-2.51,D+1.02],[W+1.54,-1.82,D+.97],
    [W+1.18,-.98,D+.8],[W+.86,-.53,D+.66],[W+.13,-.02,D+.46]];
  pipe(palmArc,.047,graphite);
  pipe(palmArc.map(([a,b,c])=>[a-.084,b-.031,c+.037]),.021,cord,[0,0,1],12);
  const thumbSeam=[[x(2)+.63,-2.32,D+.83],[W+.52,-1.9,D+1.22],
    [W-.18,-1.08,D+1.575],[W-.77,-.322,D+1.723],[reach,-.08,D+1.707],
    [reach-.59,.19,D+1.548],[reach-.9,.27,D+1.4]];
  pipe(thumbSeam,.046,graphite);
  pipe(thumbSeam.map(([a,b,c])=>[a-.047,b-.058,c+.003]),.019,cord,[0,1,0],15);
  // Cushioned side reinforcement with transverse creases.
  const patch=[[W+.86,-.45,D+.62,.11,.09,.7],[W+1.19,-.82,D+.8,.31,.12,1.1],
    [W+1.51,-1.19,D+.87,.37,.13,1.06],[W+1.77,-1.54,D+.84,.39,.13,1],
    [W+1.93,-1.91,D+.75,.32,.12,.91],[W+1.97,-2.1,D+.62,.11,.09,.68]];
  loft(leather,patch,graphite,[1,.56,0],16);
  for(const [px,py,pz,w] of patch.slice(1,-1)){
    pipe([[px-.61*w,py-.36*w,pz+.07],[px,py,pz+.124],[px+.65*w,py+.42*w,pz+.06]],.028,seam);
  }
  sleeve([x(2.6)+1.06,-2.94,.01],fit.support?[1.38,-.88,.11]:[1.11,-.98,.28],1.53,false);

  if(fit.support){
    origin=fit.support.origin;
    unit*=1.08;
    const z=fit.support.depth/unit;
    // The forward glove cups the underside. Its back is visible from the
    // camera, in contrast with the fingertip side of the primary glove.
    loft(leather,[
      [-.85,.55,z+.21,1.38,.43,.5],[-.52,.12,z+.28,1.93,.78,.8],
      [-.23,-.53,z+.19,2.24,1.02,1.14],[.35,-1.39,z+.33,2.14,1.16,1.04],
      [.82,-2.11,z+.66,1.77,1.09,.93],[1.01,-2.77,z+.86,1.35,.87,.8],
      [1.23,-3.12,z+1,.69,.54,.53]
    ],hide,[1,0,0],28,null,true);
    for(let i=0;i<4;i++){
      const px=-2.06+i*.998, r=[.5,.53,.5,.437][i], top=[1.69,2.1,1.87,1.09][i];
      finger([
        [px+.81,-1.52,z+.35,r*.91,r,.58],[px+.15,-.8,z+.51,r*1.13,r*1.08,1.06,suede],
        [px,-.36,z+.28,r*1.11,r*1.04,1.16,suede],[px-.13,-.36,.57,r,r,.94],
        [px-.16,-.41,-z+.5,r,r,.71],[px-.21,-.09,-z-.28,r*.97,r,.87],
        [px-.24,.46,-z-.46,r*.92,r,.85],[px-.28,top-.31,-z-.43,r*.78,r*.78,.87],
        [px-.28,top,-z-.39,r*.44,r*.41,.61]
      ],[1,0,0],true);
    }
    loft(leather,[
      [1.62,-1.7,z+.64,.63,.76,.61],[1.14,-1.19,z+.75,.91,.84,.96],
      [.69,-.48,z+.84,.97,.88,1.05],[.17,.24,z+.77,.8,.7,1.07,suede],
      [-.54,.81,z+.61,.68,.59,.96,suede],[-1.21,1.12,z+.53,.6,.55,.79],
      [-1.47,1.18,z+.5,.58,.53,1.14],[-2.05,1.27,z+.49,.57,.51,.94],
      [-2.22,1.3,z+.47,.55,.49,.78,graphite],[-2.85,1.46,z+.44,.51,.49,1.1,graphite],
      [-3.16,1.51,z+.4,.36,.36,.9,graphite],[-3.27,1.52,z+.38,.14,.16,.76,graphite]
    ],hide,[0,1,0],20);
    const arc=[[1.46,-1.4,z+1.45],[.61,-.46,z+1.71],[-.18,.42,z+1.39],
      [-1.01,.93,z+1.1],[-2.13,1.16,z+.96],[-2.89,1.36,z+.92]];
    pipe(arc,.034,graphite);
    pipe(arc.map(([a,h,c])=>[a-.04,h-.082,c-.013]),.016,cord,[0,1,0],18);
    sleeve([.99,-2.55,z+1.01],[.64,-1.24,.64],1.54,true);
  }
  for(const {mat,p,c,uv,ix} of [leather,textile]){
    const geom=new T.BufferGeometry();
    for(const [key,values] of [['position',p],['uv',uv],['color',c]])
      geom.setAttribute(key,new T.Float32BufferAttribute(values,key==='uv'?2:3));
    geom.setIndex(ix);
    geom.computeVertexNormals();
    const mesh=new T.Mesh(geom,mat);
    mesh.name=mat.name;
    root.add(mesh);
  }
  return root;
}
