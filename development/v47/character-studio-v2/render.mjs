import {paints,proportions} from './model.mjs';
const PATH='/three-walk/vendor/three.module.min.js';
const rgb=(look,key)=>paints[key][look.style[key]];
const svg=(l)=>{
 const p=proportions(l),tone=rgb(l,'tone'),hair=rgb(l,'hairTint'),iris=rgb(l,'iris'),lip=rgb(l,'lipTint'),cloth=rgb(l,'cloth');
 const w=p.width*85,h=p.length*91,j=43*p.jaw,top=126-h,eye=122-p.eyeY*42,d=p.eyeSpread*76;
 const long=['waves','bob','tail','bun'].includes(l.style.hair),fringe=l.style.hair!=='shaved';
 return `<svg viewBox="0 0 300 300" role="img" aria-label="角色正面备用预览">
 <ellipse cx="150" cy="257" rx="96" ry="21" fill="#37534b" opacity=".16"/>
 ${long?`<path d="M${150-w-14} 109Q105 49 150 47Q210 49 ${150+w+14} 104L${150+w+20} ${l.style.hair==='bob'?168:216}Q158 228 ${150-w-19} ${l.style.hair==='bob'?167:215}Z" fill="${hair}"/>`:''}
 <path d="M${150-p.shoulders*105} 280Q${150-p.shoulders*86} 222 127 209L173 209Q${150+p.shoulders*86} 222 ${150+p.shoulders*105} 280Z" fill="${cloth}"/>
 <rect x="133" y="170" width="34" height="48" rx="13" fill="${tone}"/>
 <ellipse cx="${150-w-p.earOut*63}" cy="132" rx="${7*p.earSize}" ry="${13*p.earSize}" fill="${tone}"/>
 <ellipse cx="${150+w+p.earOut*63}" cy="132" rx="${7*p.earSize}" ry="${13*p.earSize}" fill="${tone}"/>
 <path d="M${150-w} 114Q${150-w*p.forehead} ${top} 150 ${top}Q${150+w*p.forehead} ${top} ${150+w} 114Q${150+j+p.full*40} 174 150 ${126+h+p.chin*75}Q${150-j-p.full*40} 174 ${150-w} 114Z" fill="${tone}" stroke="#57352e" stroke-opacity=".34" stroke-width="1.6"/>
 ${fringe?`<path d="M${150-w} 112Q${150-w-9} ${top-17} 150 ${top-12}Q${150+w+15} ${top-14} ${150+w} 107Q174 ${top+26} 164 ${top+24}Q133 ${top+42} ${150-w} 112Z" fill="${hair}"/>`:''}
 ${[-1,1].map(s=>{const x=150+s*d;
 return `<path d="M${x-11} ${eye-11-p.browY*9}Q${x} ${eye-16-p.browY*9-p.browPeak*40} ${x+11} ${eye-11-p.browY*9}" fill="none" stroke="${hair}" stroke-width="${2.5+p.browWidth*34}" stroke-linecap="round"/>
 <g transform="rotate(${s*p.eyeTilt*20} ${x} ${eye})"><ellipse cx="${x}" cy="${eye}" rx="${9*p.eyeScale}" ry="${4.2*p.eyeScale}" fill="#fff4e7"/><circle cx="${x}" cy="${eye}" r="${3.3*p.eyeScale}" fill="${iris}"/></g>`;}).join('')}
 <path d="M150 ${eye+3}L${150-p.bridge*24} ${141-p.noseY*27}Q150 ${151-p.noseY*27} ${150+p.noseW*34} ${141-p.noseY*27}" fill="none" stroke="#57352e" stroke-opacity=".45" stroke-width="2"/>
 <path d="M${150-p.lipsW*35} ${163-p.smile*36}Q150 ${163+p.lipsH*45} ${150+p.lipsW*35} ${163-p.smile*36}" fill="none" stroke="${lip}" stroke-width="${1.6+p.lipsH*24}" stroke-linecap="round"/></svg>`;
};
export function fallback(host){return {render(l){host.innerHTML=svg(l);},angle(){},dispose(){host.replaceChildren();},dimension:'2d'};}
export async function mount3d(host,{loader=()=>import(PATH)}={}){
 const T=await loader();
 const scene=new T.Scene(),background=new T.Color('#e3ece2');scene.background=background;
 const renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'});
 renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio||1,1.6));renderer.setClearColor(background);
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.24;
 renderer.domElement.setAttribute('aria-hidden','true');host.replaceChildren(renderer.domElement);
 const camera=new T.PerspectiveCamera(33,1,.05,30);
 const sky=new T.HemisphereLight('#fff6ea','#688782',2.2);scene.add(sky);
 for(const [pos,color,intensity] of [[[2,4,3],'#fff2d8',2.2],[[-3,.6,2],'#bedbff',1.05],[[1,2,-3],'#ffe7bf',2.3]]){
   const light=new T.DirectionalLight(color,intensity);light.position.set(...pos);scene.add(light);
 }
 const rig=new T.Group();scene.add(rig);
 let size='portrait',yaw=0,pitch=0,model=null;
 const mat=(color,roughness=.72)=>new T.MeshStandardMaterial({color,roughness});
 function paint(){
  const w=Math.max(160,host.clientWidth),h=Math.max(160,host.clientHeight);
  const scale=renderer.getPixelRatio();
  if(Math.abs(renderer.domElement.width-w*scale)>=1||Math.abs(renderer.domElement.height-h*scale)>=1)renderer.setSize(w,h,false);
  camera.aspect=w/h;camera.updateProjectionMatrix();
  camera.position.set(0,size==='portrait'?.42:-.45,size==='portrait'?Math.max(4,4.25/camera.aspect):5.2);
  camera.lookAt(0,size==='portrait'?.06:-.54,0);
  rig.rotation.set(pitch,yaw,0);
  renderer.render(scene,camera);
 }
 const watcher=new ResizeObserver(paint);watcher.observe(host);
 function clear(){
   if(!model)return;rig.remove(model);
   const gs=new Set(),ms=new Set();model.traverse(o=>{if(o.geometry)gs.add(o.geometry);if(o.material)ms.add(o.material);});
   for(const g of gs)g.dispose();for(const m of ms)m.dispose();model=null;
 }
 function render(l){
   clear();const p=proportions(l), hairId=l.style.hair;
   const skin=mat(rgb(l,'tone')), hair=mat(rgb(l,'hairTint'),.86), iris=mat(rgb(l,'iris'),.38), shirt=mat(rgb(l,'cloth'),.9),
     lip=mat(rgb(l,'lipTint'),.54), sclera=mat('#f3e9dc',.42),pupil=mat('#1d1a20',.35),shade=mat(new T.Color(rgb(l,'tone')).multiplyScalar(.65)),shine=new T.MeshBasicMaterial({color:'#fff1d8'});
   model=new T.Group();rig.add(model);
   const sphere=new T.SphereGeometry(1,22,18);
   function oval(x,y,z,a,b,c,m,rot=0,parent=model){
    const mesh=new T.Mesh(sphere,m);mesh.position.set(x,y,z);mesh.scale.set(a,b,c);mesh.rotation.z=rot;parent.add(mesh);return mesh;
   }
   function curve(points,r,m){
    const g=new T.TubeGeometry(new T.CatmullRomCurve3(points.map(t=>new T.Vector3(...t))),20,r,8,false);
    const mesh=new T.Mesh(g,m);head.add(mesh);return mesh;
   }
   const head=new T.Group();model.add(head);
   const skinGeo=new T.SphereGeometry(1,52,36),pos=skinGeo.attributes.position;
   function sculpt(x,y,z){
    const front=Math.max(0,z), lower=y<-.08?Math.min(1,(-y-.08)*1.7):0;
    const upper=y>.24?Math.min(1,(y-.24)*1.9):0;
    const cheek=Math.exp(-((y+.04)**2)*15)*Math.min(1,Math.abs(x)*2.5);
    const worldX=x*(p.width*(1+lower*(p.jaw-1)+upper*(p.forehead-1))+cheek*p.cheek);
    const worldY=y*p.length-Math.max(0,-y)**2*p.chin;
    const noseBridge=(p.bridge*.44)*Math.exp(-((worldX/.071)**2)-((worldY-.004)/.213)**2);
    const tip=(p.bridge*.84)*Math.exp(-((worldX/(p.noseW*.77))**2)-((worldY-p.noseY)/.083)**2);
    const sculptNose=front**6*(noseBridge+tip);
    return [worldX,worldY,z*.55+front*cheek*p.full+sculptNose];
   }
   for(let i=0;i<pos.count;i++){pos.setXYZ(i,...sculpt(pos.getX(i),pos.getY(i),pos.getZ(i)));}
   skinGeo.computeVertexNormals();head.add(new T.Mesh(skinGeo,skin));
   const front=(x,y,extra=0)=>.55*Math.sqrt(Math.max(.035,1-(x/p.width)**2-(y/p.length)**2))+extra;
   for(const s of [-1,1]){
    const ex=s*(p.width*.90+p.earOut),ey=-.035;
    oval(ex,ey,.005,.105*p.earSize,.165*p.earSize,.086*p.earSize,skin,s*.11,head);
    oval(ex+s*.011,ey,.071,.054*p.earSize,.107*p.earSize,.02,shade,s*.11,head);
    const x=s*p.eyeSpread,y=p.eyeY,z=front(x,y,-.003);
    const eye=new T.Group();eye.position.set(x,y,z);eye.rotation.z=s*p.eyeTilt;head.add(eye);
    oval(0,0,0,.136*p.eyeScale,.050*p.eyeScale,.030,sclera,0,eye);
    oval(0,0,.025,.043*p.eyeScale,.043*p.eyeScale,.010,iris,0,eye);
    oval(0,0,.031,.020*p.eyeScale,.024*p.eyeScale,.007,pupil,0,eye);
    oval(-.010,.014,.037,.007,.007,.004,shine,0,eye);
    curve([[x-.123,y+.009,z-.003],[x,y+.049*p.eyeScale,z+.021],[x+.123,y+.009,z-.003]],.009,shade);
    curve([[x-s*.145,p.browY,front(x-s*.145,p.browY,.018)],[x,p.browY+p.browPeak,front(x,p.browY+p.browPeak,.025)],[x+s*.13,p.browY+.005,front(x+s*.13,p.browY,.014)]],p.browWidth*.75,hair);
   }
   for(const s of [-1,1]){oval(s*p.noseW*.67,p.noseY-.027,.527,p.noseW*.39,.043,.042,skin,0,head);oval(s*p.noseW*.63,p.noseY-.054,.553,.017,.008,.008,shade,0,head);}
   const my=-.369, mw=p.lipsW*.5,mz=front(0,my,.028);
   curve([[-mw,my+p.smile,mz-.068],[-mw*.51,my+.015,mz],[0,my+.008,mz+.011],[mw*.51,my+.015,mz],[mw,my+p.smile,mz-.068]],p.lipsH*.25,lip);
   curve([[-mw,my+p.smile,mz-.068],[0,my-p.lipsH*.42,mz+.018],[mw,my+p.smile,mz-.068]],p.lipsH*.28,lip);
   curve([[-mw,my+p.smile,mz-.061],[0,my-.007,mz+.036],[mw,my+p.smile,mz-.061]],.007,shade);
   const cap=new T.SphereGeometry(1,48,22,0,Math.PI*2,0,Math.PI*.50),cp=cap.attributes.position;
   for(let i=0;i<cp.count;i++){
    const ox=cp.getX(i),oy=cp.getY(i),oz=cp.getZ(i),phi=Math.atan2(oz,ox),s=Math.acos(Math.max(-1,Math.min(1,oy)))/(Math.PI*.50);
    const back=Math.max(0,-Math.sin(phi)),side=Math.abs(Math.cos(phi));
    const edge=hairId==='shaved'?1.31:1.10+back*.96+side*.23+(hairId==='waves'?.035*Math.sin(phi*3):0);
    const theta=s*edge, loft=hairId==='shaved'?1.025:1.085+(hairId==='waves'?.036:0);
    const raw=sculpt(Math.cos(phi)*Math.sin(theta),Math.cos(theta),Math.sin(phi)*Math.sin(theta));
    cp.setXYZ(i,raw[0]*loft,raw[1]*loft+.019,raw[2]*loft);
   }
   cap.computeVertexNormals();head.add(new T.Mesh(cap,hair));
   const hw=p.width;
   if(hairId==='part'||hairId==='crop'){
    for(let i=0;i<5;i++)oval(-.35+i*.16,.556+Math.sin(i*.7)*.105,.382-i*.013,hw*.32,.17,.165,hair,-.36+i*.07,head);
   }
   if(hairId==='waves'||hairId==='bob')for(const s of [-1,1]){
    const bottom=hairId==='bob'?-.36:-.72;
    for(let n=0;n<4;n++){
      const z=.24-n*.139,b=bottom+(n%2)*.045,edge=hw*(.94+n*.038);
      curve([[s*(.27+n*.026),.65,z-.13],[s*hw*.89,.34,z-.02],[s*edge,.027,z],[s*(edge+.026),b*.58,z+.037],[s*(edge-.03),b,z+.045]],.082+n*.006,hair);
      oval(s*(edge-.03),b,z+.045,.083+n*.006,.052,.079+n*.006,hair,0,head);
    }
    curve([[s*.27,.64,-.25],[s*hw*.83,.16,-.35],[s*hw*.9,bottom+.04,-.27]],.125,hair);
   }
   if(hairId==='tail')curve([[0,.34,-.51],[.04,.16,-.68],[.23,-.26,-.70],[.33,-.57,-.6]],.16,hair);
   if(hairId==='bun')oval(0,.55,-.53,.257,.231,.248,hair,0,head);
   const body=new T.Group();body.position.y=-.72;body.scale.y=p.height;model.add(body);
   oval(0,-.05,0,.194,.284,.158,skin,0,body);
   oval(0,-.72,-.035,p.shoulders,.61*p.build,.26*p.build,shirt,0,body);
   oval(0,-1.13,-.015,p.shoulders*.72,.66,.25*p.build,shirt,0,body);
   for(const s of [-1,1]) oval(s*p.shoulders*.78,-.79,-.028,.19*p.build,.43,.21,shirt,s*.13,body);
   paint();
 }
 return {dimension:'3d',render,angle(x,y=0){yaw=x;pitch=Math.max(-.36,Math.min(.36,y));paint();},frame(mode){size=mode;paint();},dispose(){watcher.disconnect();clear();renderer.dispose();}};
}
