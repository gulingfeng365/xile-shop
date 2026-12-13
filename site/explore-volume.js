(() => {
 'use strict';
 const palette={teal:'#397f72',blue:'#507caf',amber:'#ad673d',violet:'#8066a0',slate:'#65747e'};
 const skin={light:'#dcaa86',warm:'#bd855f',deep:'#8c593f'};
 const light=[-.467,.786,-.404],tau=Math.PI*2;
 const {hypot,max,min,sin,cos,sqrt}=Math;
 const clamp=(x,a,b)=>min(b,max(a,x));
 const keyHex=(s,fallback)=>typeof s==='string'&&/^#[0-9a-f]{6}$/i.test(s)?s:fallback;
 const vectors=new Map(),colors=new Map();
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const unit=a=>{const k=1/(hypot(a[0],a[1],a[2])||1);return [a[0]*k,a[1]*k,a[2]*k];};
 const from=(o,a,x,b,y)=>[o[0]+a[0]*x+b[0]*y,o[1]+a[1]*x+b[1]*y,o[2]+a[2]*x+b[2]*y];
 function tint(c,l){
  const k=c+'|'+l;if(colors.has(k))return colors.get(k);
  const n=parseInt(c.slice(1),16);
  const v='#'+[16,8,0].map(s=>Math.round(clamp((n>>s&255)*l,0,255)).toString(16).padStart(2,'0')).join('');
  if(colors.size>960)colors.clear();colors.set(k,v);return v;
 }
 function wheel(n){
  if(!vectors.has(n))vectors.set(n,Array.from({length:n},(_,i)=>[cos(tau*i/n),sin(tau*i/n)]));
  return vectors.get(n);
 }
 function strideTrack(cycle,gait,stride){
  const stance=.58,recovery=1-stance,half=stance*stride*.5,f=((cycle%1)+1)%1;
  // Negative stance displacement in body space cancels traveled distance on the street.
  if(f<stance)return [(half-stride*f)*gait,0,f/stance];
  const t=(f-stance)/recovery,t2=t*t,t3=t2*t,e=3*t2-2*t3;
  // Matching the outgoing stance tangent at both ends avoids a snap at toe-off/landing.
  const easeReturn=-half+2*half*e-stride*recovery*(2*t3-3*t2+t);
  return [easeReturn*gait,sin(Math.PI*t)**1.24*.074*gait,1+t];
 }
 function joint(hy,hz,ay,az){
  const dy=ay-hy,dz=az-hz;
  const d=clamp(hypot(dy,dz),.05,.452),a=.227,b=.228,k=(a*a-b*b+d*d)/(2*d);
  const bend=sqrt(max(.00003,a*a-k*k)),up=dy/d,along=dz/d;
  return [hy+up*k+along*bend,hz+along*k-up*bend];
 }
 function draw(ctx,actor,cameraWorld,toCam,project){
  const a=actor?.appearance;if(!a||!Number.isFinite(a.height)||a.height<=0)return false;
  const height=a.height,forward=unit([a.dirX??0,0,a.dirZ??a.heading??1]);
  if(!forward[0]&&!forward[2])forward[2]=1;
  const right=[forward[2],0,-forward[0]],up=[0,1,0];
  const origin=[actor.x,0,actor.z],xcam=Number(cameraWorld.x),zcam=Number(cameraWorld.z);
  const eye=[xcam,1.64,zcam],front=dot(forward,sub(eye,origin));
  const near=actor.distance<3.9,macro=actor.distance<2.75;
  const mesh=[],visible=[],projected=new Map();
  const spot=(x,y,z)=>[origin[0]+height*(x*right[0]+z*forward[0]),height*y,origin[2]+height*(x*right[2]+z*forward[2])];
  const addFace=(v,c,normal)=>{mesh.push({v,c,normal:normal||unit(cross(sub(v[1],v[0]),sub(v[2],v[0])))});};
  const spec=(x,y,z,rx,rz)=>({o:spot(x,y,z),rx:rx*height,rz:rz*height});
  function loft(rows,color,segments=6,capped=true){
   const trig=wheel(segments),rings=rows.map(({o,rx,rz,bx=right,bz=forward})=>trig.map(([c,s])=>from(o,bx,rx*c,bz,rz*s)));
   for(let j=0;j<rings.length-1;j++){
    const lo=rings[j],hi=rings[j+1],c=Array.isArray(color)?color[j%color.length]:color;
    for(let i=0;i<segments;i++){const k=(i+1)%segments;addFace([lo[i],hi[i],hi[k],lo[k]],c);}
   }
   if(capped){addFace(rings[0],Array.isArray(color)?color[0]:color);addFace(rings.at(-1).slice().reverse(),Array.isArray(color)?color.at(-1):color);}
  }
  function stem(start,end,w0,w1,color,segments=6,depth=1,capped=false){
   const v=sub(end,start),len=hypot(v[0],v[1],v[2]);if(len<.002*height)return;
   const axis=unit(v),bx=unit(cross(axis,Math.abs(axis[1])>.76?forward:up)),bz=cross(bx,axis);
   loft([{o:start,bx,bz,rx:w0*height,rz:w0*height*depth},{o:end,bx,bz,rx:w1*height,rz:w1*height*depth}],color,segments,capped);
  }
  function linkedTube(points,radii,color,segments,widths=[]){
   const sections=points.map((o,i)=>{
    const axis=unit(sub(points[min(i+1,points.length-1)],points[max(0,i-1)]));
    const stretch=dot(right,axis),bx=unit(Math.abs(stretch)<.98?[right[0]-axis[0]*stretch,-axis[1]*stretch,right[2]-axis[2]*stretch]:cross(axis,up));
    const bz=cross(bx,axis);
    const rx=radii[i]*height;
    return {o,bx,bz,rx,rz:rx*(widths[i]??1)};
   });
   loft(sections,color,segments,false);
  }
  function block(x,y,z,w,h,d,c,lid=tint(c,1.12)){
   const [x0,x1]=[x-w/2,x+w/2],[z0,z1]=[z-d/2,z+d/2],y0=y-h/2,y1=y+h/2;
   const [A,B,C,D,E,F,G,H]=[spot(x0,y0,z0),spot(x1,y0,z0),spot(x1,y0,z1),spot(x0,y0,z1),
    spot(x0,y1,z0),spot(x1,y1,z0),spot(x1,y1,z1),spot(x0,y1,z1)];
   addFace([D,C,G,H],c);addFace([B,A,E,F],tint(c,.86));addFace([A,D,H,E],tint(c,.94));addFace([C,B,F,G],c);addFace([E,H,G,F],lid);addFace([B,C,D,A],tint(c,.77));
  }
  const top=palette[a.top]||palette.teal,bodyTone=skin[a.skin]||skin.warm,hair=keyHex(a.hair,'#383732');
  const shorts='#293f49',trouser=a.warmTone?'#574f47':shorts,hem=tint(top,.73),stitch=tint(top,1.20);
  const held=actor.detail?.held??'none',form=clamp(Number(a.form??2),0,4)*.0039;
  const gait=Number.isFinite(actor.walk)?clamp(Number(a.gait??1),0,1):0;
  const stride=Number.isFinite(a.stridePerHeight)?clamp(a.stridePerHeight,.35,.56):.386;
  const walk=Number.isFinite(actor.walk)?actor.walk:0,theta=walk*tau,bob=.009*gait*(.5-.5*cos(theta*2));
  const pelvis=.483+bob,shoulderY=.761+bob,neckY=.825+bob,lean=.012*gait;
  const handTone=tint(bodyTone,1.022),sole='#313b3e',vamp=a.warmTone?'#5b534e':'#455659';
  const torso=near?8:6,head=near?10:7,arms=5,legs=6;
  const chest=.111+form,waist=.095+form*.42;
  loft([
   spec(0,pelvis-.002,0,.106+form,.068),spec(0,pelvis+.082,.001,waist,.065),
   spec(0,.697+bob,lean*.46,chest,.073),spec(0,.748+bob,lean*.8,chest+.003,.067),
   spec(0,.805+bob,lean,.047,.039)
  ],[tint(top,.91),top,top,tint(top,1.06)],torso);
  loft([spec(0,pelvis-.003,0,.106+form,.0685),spec(0,pelvis+.010,0,.106+form,.068)],hem,torso,false);
  loft([spec(0,pelvis-.066,-.004,.100,.061),spec(0,pelvis-.019,-.002,.109,.069),spec(0,pelvis+.012,0,.102,.066)],trouser,6);
  loft([spec(0,neckY-.035,lean,.045,.040),spec(0,neckY-.017,lean,.039,.035)],hem,8,false);
  loft([spec(0,neckY-.028,lean-.007,.032,.034),spec(0,.822+bob,lean-.004,.028,.031),
    spec(0,.867+bob,lean+.006,.027,.029)],bodyTone,8,false);
  if(near){
   const ff=(x,y,z)=>spot(x,y+bob,z+lean);
   // Woven seam and a modest chest pocket; not a billboard or branded logo.
   const c=a.top==='amber'?tint(top,.85):tint(top,.92),side=a.top==='slate'?-1:1;
   addFace([ff(side*.046,.680,.0745),ff(side*.081,.678,.065),ff(side*.076,.644,.065),ff(side*.050,.641,.0715)],c,forward);
   addFace([ff(side*.046,.683,.0745),ff(side*.081,.682,.065),ff(side*.081,.678,.065),ff(side*.046,.679,.0745)],stitch,forward);
  }
  const jaw=.037+form*.24,cheek=.048+form*.19;
  const landmarks=[
   [.851,.022,.026,.019],[.864,jaw,.036,.020],[.890,cheek,.043,.012],[.915,cheek+.0005,.041,.010],
   [.949,cheek-.003,.043,.005],[.972,.039,.036,.003],[.991,.021,.022,.003]
  ];
  loft(landmarks.map(([y,rx,rz,z])=>spec(0,y+bob,z+lean,rx,rz)),[tint(bodyTone,.93),bodyTone,bodyTone,tint(bodyTone,1.025)],head);
  // Wrap the hair along three-dimensional temples and nape; use one intentional silhouette.
  const hairBack=(a.top==='slate'||a.top==='violet')?.906:.917;
  const hairRows=[
   wheel(head).map(([c,s])=>spot(c*(cheek+.0026),((s>.08?.948-.009*Math.abs(c):hairBack+.016*(s+1))+bob),(.007+s*.047)+lean)),
   wheel(head).map(([c,s])=>spot(c*.046,.976+bob+(.0025*c),.005+s*.046+lean)),
   wheel(head).map(([c,s])=>spot(.005+c*.026,1.001+bob+(.003*c),.004+s*.028+lean))
  ];
  for(let k=0;k<2;k++)for(let i=0;i<head;i++){
   const j=(i+1)%head;addFace([hairRows[k][i],hairRows[k+1][i],hairRows[k+1][j],hairRows[k][j]],tint(hair,1+(i%4===0?.075:0)));
  }
  addFace(hairRows[2].slice().reverse(),tint(hair,1.12));
  if(a.accessory==='cap'){
   const cap=a.top==='amber'?'#574944':'#425763';
   loft([spec(0,.956+bob,lean+.007,.053,.051),spec(0,.982+bob,lean+.007,.049,.047),
    spec(0,1.001+bob,lean+.005,.026,.028)],cap,8);
   loft([spec(0,.950+bob,lean+.049,.046,.043),spec(0,.955+bob,lean+.048,.046,.042)],tint(cap,1.14),8);
  }
  if(near){
   for(const s of [-1,1])loft([spec(s*.047,.874+bob,lean+.010,.0045,.0065),spec(s*.051,.887+bob,lean+.010,.0075,.009),
    spec(s*.046,.901+bob,lean+.014,.0048,.007)],tint(bodyTone,.98),5);
   const facePoint=(x,y,extra=0)=>{
    let j=1;while(j<landmarks.length-1&&landmarks[j][0]<y)j++;
    const lo=landmarks[j-1],hi=landmarks[j],t=clamp((y-lo[0])/(hi[0]-lo[0]),0,1),mix=k=>lo[k]+(hi[k]-lo[k])*t;
    const r=mix(1),z=mix(3)+mix(2)*sqrt(max(0,1-(x/r)**2));
    return spot(x,y+bob,z+lean+extra);
   };
   const mask=(pts,c,lift=.0012)=>addFace(pts.map(([x,y])=>facePoint(x,y,lift)),c,forward);
   // The nose is shallow volume: each wedge facet uses the same lighting as the rest of the head.
   const root=facePoint(0,.916,-.004),ridge=facePoint(0,.903,.0042),tip=facePoint(0,.893,.010),low=facePoint(0,.886,.004),base=facePoint(0,.884,-.003);
   const nl=facePoint(-.009,.890,-.0017),nr=facePoint(.009,.890,-.0017),cl=facePoint(-.0048,.898,-.0013),cr=facePoint(.0048,.898,-.0013);
   const shadeL=unit([-forward[2]*.53+forward[0],.21,forward[2]+forward[0]*.53]),shadeR=unit([forward[2]*.53+forward[0],.17,forward[2]-forward[0]*.53]);
   addFace([root,ridge,cl],bodyTone,shadeL);addFace([root,cr,ridge],tint(bodyTone,1.039),shadeR);
   addFace([cl,ridge,tip,nl],tint(bodyTone,.97),shadeL);addFace([ridge,cr,nr,tip],tint(bodyTone,1.063),shadeR);
   addFace([nl,tip,low,base],tint(bodyTone,.88),shadeL);addFace([tip,nr,base,low],tint(bodyTone,.91),shadeR);
   if(front>height*.52){
    const lash=tint(hair,.86),brow=tint(hair,1.17);
    for(const s of [-1,1]){
     const x=s*.021,inner=x-s*.0092,outer=x+s*.0098;
     mask([[inner,.909],[x,.9118],[outer,.9093],[x,.906]],macro?'#dfcbb5':tint(bodyTone,.75),.0015);
     if(macro){
      mask([[x-.0033,.9109],[x+.0037,.9109],[x+.0032,.9067],[x-.0030,.9067]],'#394643',.0026);
      mask([[inner,.9103],[x,.913],[outer,.9107],[x,.912]],lash,.0031);
     }
     mask([[inner,.9201],[x-s*.001,.9233],[outer,.9221],[outer,.9201],[x,.9208],[inner,.9184]],brow,.00175);
    }
    const lip=tint(bodyTone,.73);
    mask([[-.014,.875],[0,.8764],[.0137,.875],[.002,.8734],[-.005,.8734]],lip,.00135);
    if(macro)mask([[-.011,.8735],[.005,.8738],[.009,.8713],[0,.870],[-.008,.8713]],tint(bodyTone,1.06),.0014);
   }
  }
  const pair=held==='parcel'||held==='book',handed=a.handed===-1?-1:1;
  for(const side of [-1,1]){
   const cycle=walk+(side===-1?.5:0),[step,lift,contact]=strideTrack(cycle,gait,stride),r=side*(.056+form*.28);
   const sy=.051+lift,ky=joint(pelvis-.015,0,sy,step);
   const hip=spot(r,pelvis-.015,0),knee=spot(r+side*.003,ky[0],ky[1]),ankle=spot(r+side*.004,sy,step);
   linkedTube([ankle,knee,hip],[.027,.039,.048],[trouser,tint(trouser,1.04)],legs,[1.07,1.10,1.12]);
   const fx=r+side*.004,heel=contact<.23?(.012*(1-contact/.23))*gait:contact>.85?.012*gait:0;
   loft([spec(fx,.0012+lift,step+.021,.032,.067),spec(fx,.019+lift,step+.022,.034,.069),
    spec(fx,.038+lift+heel,step+.017,.031,.061),spec(fx,.062+lift+heel*.51,step-.006,.026,.038)],[sole,vamp,tint(vamp,1.06)],6);
   const grabs=pair||(side===handed&&held!=='none'),swing=-step*.79;
   const sh=spot(side*(chest+.011),shoulderY-.009,lean),
    cut=spot(side*(.135+form),.687+bob,lean*.6+swing*.23),
    elbow=spot(side*(grabs?.127:.145+form),.613+bob,grabs?.066:swing*.62+.009),
    wrist=spot(side*(pair?.065:grabs?.117:.149+form),grabs?.548+bob:.488+bob,grabs?.147:swing+.008);
   const shoulderTop=spot(side*(chest-.013),shoulderY+.011,lean*.95);
   const cuff=spot(side*(.133+form),.701+bob,lean*.61+swing*.19);
   linkedTube([cut,cuff,sh,shoulderTop],[.029,.0305,.034,.0195],[hem,top,tint(top,1.037)],arms,[.96,.98,1,1.02]);
   const underSleeve=spot(side*(.134+form),.697+bob,lean*.60+swing*.21);
   linkedTube([wrist,elbow,underSleeve],[.014,.023,.025],[bodyTone,tint(bodyTone,1.01)],arms,[.99,1.03,1.01]);
   const palmEnd=grabs?from(wrist,forward,.030*height,right,-side*.010*height):from(wrist,up,-.037*height,forward,.014*height);
   stem(palmEnd,wrist,.014,.019,handTone,5,.69,true);
   if(near){
    const inner=from(wrist,right,-side*.011*height,up,-.008*height);
    const tip=from(inner,forward,.017*height,up,-.014*height);
    stem(tip,inner,.0057,.010,tint(bodyTone,1.05),4,.86,true);
   }
  }
  if(a.accessory==='satchel'){
   const xx=.115,zz=-.054;
   block(xx,.478+bob,zz,.067,.125,.058,'#8e6951','#a67e61');
   if(near){
    const ss=(x,y,z)=>spot(x,y+bob,z+lean);
    addFace([ss(-.107,.751,.026),ss(-.084,.758,.029),ss(.105,.537,.057),ss(.093,.52,.060)],'#795b48',forward);
    addFace([ss(.102,.524,-.084),ss(.117,.539,-.084),ss(-.082,.760,-.033),ss(-.102,.749,-.032)],'#725440',[-forward[0],0,-forward[2]]);
   }
  }
  const specs={
   parcel:[.549,.170,.143,.101,.093,'#a47b55'],book:[.554,.164,.125,.101,.029,'#855968'],
   folder:[.548,.155,.082,.105,.027,'#63889a'],phone:[.558,.175,.037,.070,.013,'#394d52'],
   bag:[.479,.152,.085,.131,.060,'#a2835a'],practice:[.550,.162,.095,.055,.038,'#586e86']
  }[held];
  if(specs){
   const [y,z,w,h,d,c]=specs,xx=pair?0:handed*.122;
   block(xx,y+bob,z,w,h,d,c);
   if(near&&held==='book')block(xx,y+bob+.005,z+.001,w*.86,h*.85,d*.90,'#baaa95');
   if(near&&held==='parcel')block(xx,y+bob,z+d*.5+.001,w*.20,h*.96,.0018,'#c6a382');
   if(near&&held==='bag')stem(spot(xx-.023,.526+bob,z),spot(xx+.023,.544+bob,z),.004,.004,'#67533e',4,.94);
  }
  for(const f of mesh){
   const {normal:n,v}=f,p=v[0];
   if(n[0]*(eye[0]-p[0])+n[1]*(eye[1]-p[1])+n[2]*(eye[2]-p[2])<=0)continue;
   let bad=false,depth=0;const points=[];
   for(const r of v){
    let entry=projected.get(r);
    if(entry===undefined){
     const q=toCam({x:r[0],y:r[1],z:r[2]});
     entry=q.z>.15?{distance:q.z,p:project(q)}:null;projected.set(r,entry);
    }
    if(!entry){bad=true;break;}
    depth+=entry.distance;points.push(entry.p);
   }
   if(bad)continue;
   const lum=Math.round((.75+.25*max(0,dot(n,light))+.105*max(0,n[1]))*20)/20;
   visible.push({points,depth:depth/points.length,color:tint(f.c,lum)});
  }
  if(!visible.length)return false;
  visible.sort((a,b)=>b.depth-a.depth);
  ctx.save();ctx.lineJoin='round';ctx.lineWidth=.37;
  for(const {points,color} of visible){
   ctx.beginPath();ctx.moveTo(...points[0]);for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);ctx.closePath();
   ctx.strokeStyle=ctx.fillStyle=color;ctx.fill();ctx.stroke();
  }
  ctx.restore();
  return true;
 }
 window.XileVolumeActor=Object.freeze({draw});
})();
