(() => {
  'use strict';
  const order=['asphalt','limestone','sidewalk','brick'];
  const materials={
    asphalt:{scale:2.9,opacity:.65,ground:true},
    sidewalk:{scale:1.94,opacity:.60,ground:true},
    limestone:{scale:2.72,opacity:.59,ground:false},
    brick:{scale:2.13,opacity:.65,ground:false},
  };
  const street=new Set(['#788382','#818987','#92978d']);
  const walk=new Set(['#d2c9b4','#d3cdbc','#d9d7b8','#bfb8a3','#c9bfaa','#d9ccad','#e0d8b3','#d7d0ac']);
  const groundKind=color=>street.has(color)?'asphalt':walk.has(color)?'sidewalk':null;
  const floor=Math.floor,sqrt=Math.sqrt; // Cached intrinsics keep the inner sampler inexpensive.
  const little=new Uint8Array(new Uint32Array([1]).buffer)[0]===1;
  const rgbMask=little?0x00ffffff:0xffffff00,alphaShift=little?24:0;
  const geometry=new WeakMap();
  let tiles=null,active=null,loading=null,frame=null;
  let budget={ground:0,wall:0},counts={ground:0,wall:0},scratch=null;

  function makeCanvas(w,h){
    if(typeof OffscreenCanvas==='function')return new OffscreenCanvas(w,h);
    const s=document.createElement('canvas');s.width=w;s.height=h;return s;
  }
  function unpack(image){
    const sw=(image.naturalWidth||image.width)/2,sh=(image.naturalHeight||image.height)/2;
    if(sw<16||sh<16)return null;
    const n=sw>=128&&sh>=128?128:sw>=64&&sh>=64?64:16,result={};
    for(let i=0;i<order.length;i++){
      const surface=makeCanvas(n*2,n*2),ctx=surface.getContext('2d');
      if(!ctx)return null;
      // A small crop avoids the atlas seam; alternate mirrored repeats share edges.
      const gutter=Math.max(2,Math.floor(Math.min(sw,sh)*.025)),sx=i%2*sw+gutter,sy=(i>>1)*sh+gutter;
      for(const [x,y] of [[0,0],[1,0],[0,1],[1,1]]){
        ctx.save();ctx.translate(x?2*n:0,y?2*n:0);ctx.scale(x?-1:1,y?-1:1);
        ctx.drawImage(image,sx,sy,sw-2*gutter,sh-2*gutter,0,0,n,n);ctx.restore();
      }
      const rgba=ctx.getImageData(0,0,n*2,n*2).data;
      result[order[i]]={pixels:new Uint32Array(rgba.buffer,rgba.byteOffset,rgba.byteLength/4),n};
    }
    return result;
  }
  function load(url='/city-materials.webp',invalidate){
    if(typeof url!=='string'||!url.startsWith('/')||url.startsWith('//')||typeof Image!=='function')return Promise.resolve(false);
    if(!loading||url!==active){
      active=url;tiles=null;
      loading=new Promise(resolve=>{
        const image=new Image();image.decoding='async';
        image.onload=()=>{
          if(active!==url){resolve(false);return;}
          try{tiles=unpack(image);}catch(_){tiles=null;}
          resolve(!!tiles);
        };
        image.onerror=()=>resolve(false);
        image.src=url;
      });
    }
    if(typeof invalidate==='function')loading.then(ready=>{if(ready)invalidate();});
    return loading;
  }
  function beginFrame(view){
    if(!view||!view.camera||!view.width||!view.height){frame=null;return;}
    frame=view;
    // A bounded shared staging buffer; sample exactly in world space under a pixel budget.
    const phone=(view.cssWidth??view.width)<620, factor=phone?.51:.62;
    frame.factor=Math.min(factor,(phone?245:548)/view.width);
    frame.range=phone?12.5:16.4;
    const [cx,cy]=view.project({x:0,y:0,z:1});
    const [ux,uy]=view.project({x:1,y:1,z:1});
    frame.ray={cx,cy,fx:ux-cx,fy:uy-cy};
    const p=Math.ceil(view.width*frame.factor)*Math.ceil(view.height*frame.factor);
    budget={ground:Math.ceil(p*1.40),wall:Math.ceil(p*1.72)};
    counts={ground:0,wall:0};
  }
  function fixedRect(v){
    if(geometry.has(v))return geometry.get(v);
    const first=v[0],flat=k=>v.every(p=>Math.abs(p[k]-first[k])<.0001);
    let a,b,k;
    if(v.length===4&&flat('y')){a='x';b='z';k='y';}
    else if(v.length===4&&flat('z')){a='x';b='y';k='z';}
    else if(v.length===4&&flat('x')){a='z';b='y';k='x';}
    if(!a){geometry.set(v,null);return null;}
    const av=v.map(p=>p[a]),bv=v.map(p=>p[b]),as=Math.min(...av),ae=Math.max(...av),bs=Math.min(...bv),be=Math.max(...bv);
    if(ae-as<.01||be-bs<.01){geometry.set(v,null);return null;}
    const result={a,b,k,fixed:first[k],as,ae,bs,be};
    geometry.set(v,result);return result;
  }
  function cameraPoint(g,a,b){
    const v={x:0,y:0,z:0};v[g.a]=a;v[g.b]=b;v[g.k]=g.fixed;
    return frame.cam(v);
  }
  function cropNear(vertices){
    if(vertices.every(p=>p.z>=frame.near))return vertices;
    const clipped=[];
    for(let i=0;i<vertices.length;i++){
      const a=vertices[i],b=vertices[(i+1)%vertices.length],at=a.z>=frame.near,bt=b.z>=frame.near;
      if(at)clipped.push(a);
      if(at!==bt){
        const t=(frame.near-a.z)/(b.z-a.z);
        clipped.push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:frame.near});
      }
    }
    return clipped;
  }
  function projected(points){
    return points.map(p=>{const [x,y]=frame.project(p);return {x,y};});
  }
  function polygon(ctx,points){
    ctx.beginPath();ctx.moveTo(points[0].x,points[0].y);
    for(let i=1;i<points.length;i++)ctx.lineTo(points[i].x,points[i].y);
    ctx.closePath();
  }
  function clipScreen(points){
    const limits=[['x',-1,1],['x',frame.width+1,-1],['y',-1,1],['y',frame.height+1,-1]];
    for(const [k,edge,side] of limits){
      if(points.every(p=>(p[k]-edge)*side>=0))continue;
      const next=[];
      for(let i=0;i<points.length;i++){
        const a=points[i],b=points[(i+1)%points.length],at=(a[k]-edge)*side>=0,bt=(b[k]-edge)*side>=0;
        if(at)next.push(a);
        if(at!==bt){
          const t=(edge-a[k])/(b[k]-a[k]);
          next.push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
        }
      }
      if(next.length<3)return [];
      points=next;
    }
    return points;
  }
  const diff=(a,b)=>[a.x-b.x,a.y-b.y,a.z-b.z];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  function planeUV(g){
    const c=cameraPoint(g,0,0),C=[c.x,c.y,c.z];
    const a=diff(cameraPoint(g,1,0),c),b=diff(cameraPoint(g,0,1),c),n=cross(a,b);
    const nc=dot(n,C);
    if(Math.abs(nc)<.018)return null;
    const d=n.map(x=>x/nc),ac=dot(a,C),bc=dot(b,C);
    return [a.map((x,i)=>x-ac*d[i]),b.map((x,i)=>x-bc*d[i]),d];
  }
  function stage(w,h){
    if(scratch&&scratch.w>=w&&scratch.h>=h)return scratch;
    const s=makeCanvas(w,h),ctx=s.getContext('2d');
    if(!ctx)return null;
    const image=ctx.createImageData(w,h),rgba=image.data;
    return scratch={s,ctx,w,h,image,pixels:new Uint32Array(rgba.buffer,rgba.byteOffset,rgba.byteLength/4)};
  }
  function paint(ctx,kind,v){
    if(!tiles||!frame||!kind||!materials[kind]||!Array.isArray(v))return false;
    const g=fixedRect(v),m=materials[kind],layer=m.ground?'ground':'wall';
    if(!g||(g.k==='y')!==m.ground||counts[layer]>=budget[layer])return false;
    const {camera,width,height,factor,ray,range:reach}=frame;
    const dx=Math.max(0,(g.k==='x'?g.fixed:g.a==='x'?g.as:g.bs)-camera.x,
      camera.x-(g.k==='x'?g.fixed:g.a==='x'?g.ae:g.be));
    const dz=Math.max(0,(g.k==='z'?g.fixed:g.a==='z'?g.as:g.bs)-camera.z,
      camera.z-(g.k==='z'?g.fixed:g.a==='z'?g.ae:g.be));
    const surfaceDistance=Math.hypot(dx,dz);
    if(surfaceDistance>reach)return false;
    const tile=tiles[kind],rate=tile.n/m.scale,pc=clipScreen(projected(cropNear(v.map(frame.cam))));
    if(pc.length<3)return false;
    const x0=Math.max(0,Math.min(...pc.map(p=>p.x))),x1=Math.min(width,Math.max(...pc.map(p=>p.x)));
    const y0=Math.max(0,Math.min(...pc.map(p=>p.y))),y1=Math.min(height,Math.max(...pc.map(p=>p.y)));
    if((x1-x0)*(y1-y0)<32)return false;
    const w=Math.ceil((x1-x0)*factor),h=Math.ceil((y1-y0)*factor);
    const frameCap=!m.ground&&surfaceDistance>4.6?budget.wall*.44:budget[layer];
    if(w<2||h<2||counts[layer]+w*h>frameCap)return false;
    const basis=planeUV(g),s=stage(Math.ceil(width*factor),Math.ceil(height*factor));
    if(!basis||!s)return false;
    const xStep=1/(factor*ray.fx),yStep=1/(factor*ray.fy);
    const rx=(x0+.5/factor-ray.cx)/ray.fx,ry=(y0+.5/factor-ray.cy)/ray.fy;
    const [a,b,d]=basis,ax=a[0]*xStep,bx=b[0]*xStep,dxp=d[0]*xStep;
    const ai=a[0]*rx+a[1]*ry+a[2],bi=b[0]*rx+b[1]*ry+b[2],di=d[0]*rx+d[1]*ry+d[2];
    const ay=a[1]*yStep,by=b[1]*yStep,dy=d[1]*yStep;
    const src=tile.pixels,dst=s.pixels,pitch=s.w,n=tile.n*2,mask=n-1,op=m.opacity*255;
    const fade=m.ground?6.4:5.4,hazeNear=(reach-fade)**2,reach2=reach*reach,near1=1/frame.near;
    const primary=camera[g.a],secondary=camera[g.b],base=(g.fixed-camera[g.k])**2;
    const isGround=m.ground,sign=isGround?1:-1,amin=g.as-.012,amax=g.ae+.012,bmin=g.bs-.012,bmax=g.be+.012;
    let filled=0;
    for(let y=0;y<h;y++){
      let u=ai+ay*y,v=bi+by*y,den=di+dy*y,j=y*pitch;
      for(let x=0;x<w;x++,u+=ax,v+=bx,den+=dxp,j++){
        dst[j]=0;
        if(den<=0||den>near1)continue;
        const reciprocal=1/den,au=u*reciprocal,bv=v*reciprocal;
        if(au<amin||au>amax||bv<bmin||bv>bmax)continue;
        const aa=au-primary,bb=bv-secondary;
        const distance=isGround?aa*aa+bb*bb:aa*aa+base;
        if(distance>=reach2)continue;
        const tx=floor(au*rate)&mask,ty=floor(bv*rate*sign)&mask,k=ty*n+tx;
        const alpha=distance<=hazeNear?op:op*(reach-sqrt(distance))/fade;
        dst[j]=(src[k]&rgbMask)|(alpha<<alphaShift);
        filled++;
      }
    }
    counts[layer]+=w*h;
    if(!filled)return false;
    s.ctx.putImageData(s.image,0,0,0,0,w,h);
    ctx.save();polygon(ctx,pc);ctx.clip();
    ctx.drawImage(s.s,0,0,w,h,x0,y0,w/factor,h/factor);
    ctx.restore();
    return true;
  }
  window.XileCityMaterials={load,beginFrame,paint,groundKind,stats:()=>({...counts})};
})();
