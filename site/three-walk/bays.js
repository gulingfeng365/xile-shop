import {noise} from "./geometry.js?v=m47-south";
export function draw(ctx,bayAt){const NEAR=.09;const mixRGB=a=>a,moodAt=()=>({dark:0});const {u,w,low,high}=bayAt;const cam=({x,y,z=0})=>({x:x-u,y:y-(high+low)*.5,z:3.8+z});const project=p=>[128+256*(p.x/w)*3.8/p.z,128-256*(p.y/(high-low))*3.8/p.z];const fillPolygon=(ps,fill)=>{ctx.beginPath();ctx.moveTo(...ps[0]);for(const v of ps.slice(1))ctx.lineTo(...v);ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill()}};const trace=(ps,fill)=>{const o=ps.map(cam).map(project);if(fill)fillPolygon(o,fill);return o};  function paintBay(bay,depth){
    const {point:P,u,w,low:y,high:h,role,b}=bay;
    const hole=trace(bay.hole);
    if(!hole)return;
    const l=u-w/2,r=u+w/2,entry=role==='entry';
    const shop=b.kind==='market'||b.kind==='archive'||b.kind==='post';
    const minX=Math.min(...hole.map(q=>q[0])), maxX=Math.max(...hole.map(q=>q[0]));
    const minY=Math.min(...hole.map(q=>q[1])), maxY=Math.max(...hole.map(q=>q[1]));
    const pixels=Math.min(maxX-minX,maxY-minY);
    const close=pixels>82&&depth<13;
    const lobby=entry||b.kind==='plaza';
    const plant=!entry&&!shop&&(role==='side'?u>b.d/2:u>b.x);
    const frame='#213135',ivory='#e8dbc0',metal='#9fa99e';
    const sun=moodAt(Date.now()).dark;
    const warm=Math.min(1,sun*1.28);
    const face=(a,b,c,d,col)=>trace([a,b,c,d],col);
    const rect=(a,b,c,d,z,col)=>face(P(a,b,z),P(c,b,z),P(c,d,z),P(a,d,z),col);
    const plane=(a,b,c,d,col)=>rect(a,b,c,d,0,col);
    const floor=(a,c,b,z,to,col)=>face(P(a,b,z),P(c,b,z),P(c,b,to),P(a,b,to),col);
    const jamb=(a,b,c,z,to,col)=>face(P(a,b,z),P(a,b,to),P(a,c,to),P(a,c,z),col);
    if(pixels<8){fillPolygon(hole,frame);return;}
    const grad=ctx.createLinearGradient(0,minY,0,Math.max(maxY,minY+1));
    grad.addColorStop(0,'#23373f');grad.addColorStop(.48,mixRGB('#7b7261','#a3683d',warm));grad.addColorStop(1,'#354148');
    ctx.save();fillPolygon(hole,grad);ctx.clip();
    // The rear wall, side returns and ceiling have independent parallax.
    const room=1.08, span=1.02, depthGlass=.085;
    if(pixels>19){
      const a=l-span,c=r+span;
      rect(a,0,c,2.6,room,mixRGB('#756454','#c07845',warm));
      rect(a,1.62,c,2.38,room-.02,mixRGB('#ae9a79','#eeb568',warm));
      rect(a,.22,c,1.08,room-.03,'#494c48');
      for(const s of [-1,1]){
        const col=u+s*w*.37;
        rect(col-.065,.05,col+.065,2.4,room-.05,'#514639');
      }
      floor(a,c,2.26,depthGlass,room,'#342f2b');
      if(entry)floor(a,c,.17,depthGlass,room,'#a59a85');
      if(close){
        for(let i=0;i<3;i++){
          const edge=.28+i*.29;
          floor(a,c,2.255,edge,edge+.037,'#8c7659');
          if(entry)floor(a,c,.18,edge,edge+.012,'#645e54');
        }
      }
      for(const d of [.78,.32])floor(u-.46,u+.46,2.248,d,d+.11,'#fff1bf');
      if(!entry&&shop){
        const pale=b.kind==='archive'?'#d8bb8d':'#d7dbb1';
        const colors=['#964d32','#9b784a','#53665c',pale,'#ac6940','#774231','#ddaf5a'];
        // Slightly stagger the displays behind the two different glass planes.
        for(let i=0;i<3;i++){
          const Y=y+.10+i*.38,z=.255+i*.063;
          const count=close?10:6,step=(w+.28)/count;
          for(let j=0;j<count;j++){
            const k=i*13+j*7+u, a=l-.14+j*step, c=a+step*(.61+.36*noise(k));
            const top=Y+.13+.18*noise(k+.4);
            rect(a,Y,c,top,z,colors[(j+3*i)%7]);
            if(close){
              rect(a,Y+.054,c,Y+.083,z-.003,'#f1dfb69c');
              rect(c-.02,Y,c,top,z-.004,'#171e234b');
            }
          }
          rect(l-.22,Y-.055,r+.22,Y,z-.015,'#473f37');
          rect(l-.22,Y-.014,r+.22,Y,z-.023,'#dec198');
        }
      }else if(plant || lobby){
        // Keep sightlines through a central doorway open. The directory on
        // the back wall and the foreground plant reveal the depth of the room.
        const c=u+(plant?-.36:.32), d=room-.096;
        rect(c-.24,1.14,c+.24,1.79,d,'#3e392f');
        rect(c-.222,1.159,c+.222,1.77,d-.002,ivory);
        rect(c-.198,1.648,c+.198,1.748,d-.008,b.color);
        if(close){
          for(let i=0;i<4;i++){
            const a=1.25+i*.094;
            rect(c-.174,a,c+.105-i*.022,a+.018,d-.013,'#735e46');
            rect(c+.131,a,c+.186,a+.028,d-.013,b.color);
          }
        }
        if(plant){
          const c=u+.28, z=.32;
          rect(c-.18,.60,c+.18,1.02,z,'#b18a5f');
          rect(c-.21,.956,c+.21,1.025,z-.008,'#e6c596');
          rect(c-.017,1.024,c+.017,1.754,z-.002,'#415345');
          for(let i=0;i<(close?12:6);i++){
            const y=1.09+i*.044, a=c+(i%2?1:-1)*(.12+.253*noise(i+u)), h=y+.15+.2*noise(i+u-.21);
            face(P(c,y,z),P((a+c)/2,h-.024,z),P(a,h,z),P((a+c)/2,y+.036,z),['#506949','#334437','#6c8149'][i%3]);
          }
        }else if(!entry){
          rect(u-.74,.58,u+.68,.95,.54,'#765440');
          rect(u-.75,.9,u+.69,.97,.53,'#ceac7e');
        }
      }else{
        const c=u-.24;
        rect(c-.87,.32,c+.87,.96,.51,'#634b37');
        rect(c-.87,.91,c+.87,1.00,.50,'#b6976f');
        rect(c-.89,1,c+.89,1.03,.48,'#e2cfb0');
        rect(c-.062,1.03,c+.062,1.19,.50,'#242525');
        rect(c-.26,1.12,c+.26,1.42,.485,'#20282a');
        rect(c-.04,1.25,c+.04,1.29,.48,metal);
        if(close){
          for(const i of [-.71,-.43,.58,.79])rect(c+i,.36,c+i+.012,.88,.48,'#473828');
          rect(c+.33,1.03,c+.58,1.07,.45,'#efeadb');
          rect(c+.35,1.07,c+.55,1.088,.45,b.roof);
        }
      }
    }
    // Shaft of a recessed jamb, glass, then the nearer aluminum extrusion.
    floor(l,r,y,0,depthGlass,metal);
    floor(l,r,h,0,depthGlass,'#131e24');
    jamb(l,y,h,0,depthGlass,'#516064');
    jamb(r,y,h,0,depthGlass,'#8c9690');
    const glass=ctx.createLinearGradient(0,minY,0,Math.max(maxY,minY+1));
    glass.addColorStop(0,'#28444989');glass.addColorStop(.29,'#7bbec05a');glass.addColorStop(.58,'#3d869452');glass.addColorStop(1,'#113a476b');
    fillPolygon(hole,glass);
    if(pixels>26){
      const middle=(h+y)/2;
      face(P(l,middle+.08),P(r,middle+.34),P(r,h),P(l,h),'#c8e9ee23');
      if(close){
        face(P(l-.16,y),P(l+.01,y),P(r+.18,h),P(r-.12,h),'#f2f4da21');
        plane(l,h-.15,r,h,'#0b202747');
      }
    }
    const edge=.037;
    plane(l,y,r,y+edge,frame);plane(l,h-edge,r,h,frame);
    for(const a of [l,u-edge*.5,r-edge]){
      plane(a,y,a+edge,h,frame);
      if(close)plane(a+.005,y,a+.012,h,metal);
    }
    const top=entry?2.033:1.982;
    plane(l,top,r,top+.044,frame);plane(l,top,r,top+.009,metal);
    if(entry){
      plane(l,y,r,y+.16,b.roof);
      plane(l,y+.15,r,y+.176,metal);
      for(const s of [-1,1]){
        const c=u+s*.108;
        plane(c-.017,.81,c+.029,1.323,'#152421a8');
        rect(c-.022,.85,c+.022,1.336,-.033,'#806742');
        rect(c-.016,.85,c+.013,1.336,-.036,'#d1ac6f');
        if(close){
          for(const Y of [.87,1.29]){
            rect(c-.027,Y,c+.029,Y+.017,-.037,'#65543c');
            rect(c-.025,Y+.01,c+.024,Y+.022,-.039,ivory);
          }
          rect(c-.009,.88,c,1.306,-.04,'#ffedbb');
          plane(c-.014,1.426,c+.014,1.45,'#ffefc4');
        }
      }
      if(close){
        // A hanging store card mounted on the left leaf.
        const mid=u-w*.259;
        face(P(mid-.124,1.353),P(mid-.111,1.353),P(mid+.004,1.484),P(mid-.005,1.489),ivory);
        face(P(mid+.124,1.353),P(mid+.111,1.353),P(mid-.004,1.484),P(mid+.005,1.489),ivory);
        plane(mid-.18,1.173,mid+.18,1.353,'#202b2e');
        plane(mid-.17,1.187,mid+.17,1.342,b.color);
        plane(mid-.16,1.195,mid+.16,1.21,b.light);
        const corners=[P(mid-.165,1.278),P(mid+.165,1.278),P(mid-.165,1.193)].map(cam);
        if(corners.every(pt=>pt.z>NEAR)){
          const [a,v,t]=corners.map(project);
          if(Math.abs(v[0]-a[0])>20){
            ctx.save();ctx.transform((v[0]-a[0])/100,(v[1]-a[1])/100,(t[0]-a[0])/26,(t[1]-a[1])/26,a[0],a[1]);
            ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff6dd';ctx.font='bold 24px sans-serif';ctx.fillText(b.tag,50,0,91);ctx.restore();
          }
        }
      }
    }
    ctx.restore();
    if(!entry){
      // Projecting stone sill, warm top plane and shaded return.
      plane(l-.066,y-.163,r+.066,y-.063,'#2b28265e');
      floor(l-.066,r+.066,y-.014,0,-.085,'#d8cfb8');
      rect(l-.066,y-.078,r+.066,y-.014,-.085,'#a49982');
      rect(l-.066,y-.029,r+.066,y-.014,-.087,'#f5e8cc');
    }
  }

paintBay({...bayAt,point:(x,y,z=0)=>({x,y,z}),hole:[{x:u-w/2,y:low},{x:u+w/2,y:low},{x:u+w/2,y:high},{x:u-w/2,y:high}]},3.8); }