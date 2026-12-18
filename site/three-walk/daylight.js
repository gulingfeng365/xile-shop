// Silver Ginkgo / Three r179. Light is a function of the server's civil time.
// The sky uses world rays (it does not stick to the player's phone on tilt).
import * as T from './vendor/three.module.min.js';

const ramp = (a,b,x) => T.MathUtils.smoothstep(x,a,b);
const color = (a,b,t) => new T.Color(a).lerp(new T.Color(b),t);

// A deterministic, project-authored light probe: sky and buildings wrap horizontally.
// Three converts equirectangular textures to a filtered radiance map for PBR surfaces.
// This is an approximation for the block, not a real-time reflection of other players.
function probe(){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256;
  const c=canvas.getContext('2d');
  const g=c.createLinearGradient(0,0,0,256);
  for(const [pos,tint] of [[0,'#789fca'],[.28,'#afd4fa'],[.46,'#fff7df'],[.54,'#aeafa4'],[1,'#605d59']])g.addColorStop(pos,tint);
  c.fillStyle=g;c.fillRect(0,0,512,256);
  let seed=121521;
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let x=0;x<512;){
    const w=12+Math.floor(31*rnd()), y=Math.floor(76+39*rnd());
    c.fillStyle=['#868789','#5b625e','#ac9b84','#748090'][Math.floor(4*rnd())];
    c.fillRect(x,y,w,144-y);
    for(let i=x+2;i<x+w-4;i+=5)for(let j=y+4;j<132;j+=8){
      c.fillStyle=rnd()<.3?'#c9d9e4':'#465669';c.fillRect(i,j,4,5);
    }
    x+=w+Math.floor(10*rnd());
  }
  const t=new T.CanvasTexture(canvas);t.mapping=T.EquirectangularReflectionMapping;
  t.colorSpace=T.SRGBColorSpace;return t;
}

function skyDome(scene){
 const uniforms={sunDir:{value:new T.Vector3()},zenith:{value:new T.Color()},haze:{value:new T.Color()},
   cloud:{value:new T.Color()},sunGlow:{value:new T.Color()},night:{value:0}};
 const dome=new T.Mesh(new T.SphereGeometry(110,32,20), new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,depthTest:true,fog:false,toneMapped:false,uniforms,
  vertexShader:`
    varying vec3 viewRay;
    void main(){
      viewRay=position;
      vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      gl_Position=p.xyww;
    }`,
  fragmentShader:`
    varying vec3 viewRay;
    uniform vec3 sunDir,zenith,haze,cloud,sunGlow;
    uniform float night;
    float hash(vec2 p){
      vec3 q=fract(vec3(p.xyx)*vec3(.11369,.13787,.16339));
      q+=dot(q,q.yzx+19.19);return fract((q.x+q.y)*q.z);
    }
    float noise2(vec2 p){
      vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
        mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
    }
    void main(){
      vec3 ray=normalize(viewRay);float h=max(ray.y,0.);
      float facing=max(0.,dot(ray,sunDir));
      vec3 clear=mix(haze,zenith,1.-exp(-h*3.9));
      clear+=sunGlow*(.26*pow(facing,7.)+.65*pow(facing,185.)+1.5*smoothstep(.99989,.99997,facing));
      vec2 uv=ray.xz/(h+.055)*vec2(1.64,1.12)+vec2(2.6,1.9);
      float cover=0.,weight=.51;
      for(int i=0;i<6;i++){
        cover+=weight*noise2(uv);weight*=.51;
        uv=mat2(1.66,1.24,-1.24,1.66)*uv+vec2(1.1,-.27);
      }
      float a=smoothstep(.48,.69,cover)*smoothstep(.025,.23,h);
      vec3 v=mix(clear,cloud*(1.03-.19*smoothstep(.59,.84,cover)),a*.85);
      vec2 stars=ray.xz/(.23+h)*vec2(290.,290.);
      v+=vec3(.43,.51,.59)*night*(1.-a)*smoothstep(.15,.8,h)*step(.9983,hash(floor(stars)))*
        (1.-smoothstep(.015,.22,length(fract(stars)-.5)));
      gl_FragColor=vec4(v,1.);
      #include <colorspace_fragment>
    }`
 }));
 dome.name='银杏路 • 地平雾与层云';dome.frustumCulled=false;dome.renderOrder=900;
 scene.add(dome);return uniforms;
}

// Drained asphalt reflects the sky in compressed wheel tracks. Work in metres,
// not screen pixels. Only the existing longitudinal roadway is treated.
function roadGrain(asphalt){
 if(!asphalt?.map)return ()=>{};
 let wet=0,wetUniform=null;
 asphalt.onBeforeCompile=shader=>{
   shader.uniforms.xileWet={value:wet};
   wetUniform=shader.uniforms.xileWet;
   shader.fragmentShader='uniform float xileWet;\n'+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
     #include <map_fragment>
     vec2 street=vMapUv*2.85;
     float sx=abs(street.x+.038*sin(street.y*1.3));
     float shoulders=smoothstep(1.98,2.48,sx)*(1.-smoothstep(2.5,2.9,sx));
     float rut=(1.-smoothstep(.04,.30,abs(abs(sx-1.19)-.68)));
     float streetTone=texture2D(map,vMapUv.yx*vec2(.43,.31)+vec2(.13,.71)).r;
     float grit=texture2D(map,vMapUv*4.1).r;
     float base=clamp(.78+streetTone*1.2+grit*.29,.65,1.08);
     diffuseColor.rgb*=base*(1.-.15*rut-.28*shoulders)*(1.-.10*xileWet);
     diffuseColor.rgb+=shoulders*vec3(.009,.005,.002);
   `).replace('#include <roughnessmap_fragment>',`
     #include <roughnessmap_fragment>
     roughnessFactor = mix(clamp(.76-.17*rut-.27*streetTone+grit*.43,.42,.93),.25,xileWet);
   `);
 };
 asphalt.customProgramCacheKey=()=> 'xile-road-grain-01';
 return amount=>{wet=Math.max(0,Math.min(1,amount));if(wetUniform)wetUniform.value=wet;};
}

// Reusable tapered pavilion lantern; dimensions use the legacy centreline, so
// the textured diffuser, hood and pedestal never change the collision footprint.
function fixtures(scene,anchors){
 const bronze=new T.MeshStandardMaterial({color:0x29433c,metalness:.59,roughness:.37});
 const trim=new T.MeshStandardMaterial({color:0xb28a53,metalness:.76,roughness:.32});
 const panel=document.createElement('canvas');panel.width=128;panel.height=128;
 const ctx=panel.getContext('2d');
 const grad=ctx.createLinearGradient(0,0,0,128);
 for(const [stop,tint] of [[0,'#947c50'],[.18,'#e6cca0'],[.64,'#fff5d2'],[1,'#d1a369']])grad.addColorStop(stop,tint);
 ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
 for(let i=0;i<128;i+=4){ctx.fillStyle='rgba(89,68,48,.16)';ctx.fillRect(i,0,1,128);}
 const shade=new T.CanvasTexture(panel);shade.colorSpace=T.SRGBColorSpace;shade.wrapS=T.RepeatWrapping;shade.repeat.x=4;
 const glass=new T.MeshStandardMaterial({map:shade,emissiveMap:shade,emissive:0xffdc90,emissiveIntensity:0,roughness:.43});
 function turn(profile,mat,n=24,ribs=false){
   const geo=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),n);
   const count=ribs?8:1,inst=new T.InstancedMesh(geo,mat,anchors.length*count);
   const transform=new T.Object3D();
   anchors.forEach((l,i)=>{
     for(let j=0;j<count;j++){
       const angle=(j+.5)*Math.PI/4;
       transform.position.set(l.x+(ribs?.211*Math.sin(angle):0),0,-l.z+(ribs?.211*Math.cos(angle):0));
       transform.updateMatrix();inst.setMatrixAt(i*count+j,transform.matrix);
     }
   });
   inst.castShadow=mat===bronze;inst.receiveShadow=true;inst.name='银杏路 • 廊灯';scene.add(inst);
 }
 turn([[.154,.032],[.154,.066],[.145,.08],[.122,.081],[.114,.16],[.112,.26],[.093,.292],[.093,.323],[.074,.343],[.061,2.405],[.075,2.415],[.077,2.444],[.089,2.463],[.145,2.506],[.217,2.526],[.222,2.557],[.21,2.57]],bronze);
 turn([[.094,.294],[.094,.309],[.077,.333],[.075,.346]],trim);
 turn([[.209,2.559],[.211,2.702],[.207,2.885]],glass,40);
 turn([[.0105,2.55],[.0105,2.89]],bronze,8,true);
 turn([[.205,2.867],[.219,2.875],[.219,2.884],[.26,2.892],[.264,2.901],[.254,2.917],[.244,2.949],[.242,2.954],[.134,2.998],[.094,3.030],[.065,3.037],[.045,3.048],[.04,3.079],[.028,3.102],[0,3.119]],bronze);
 turn([[.223,2.526],[.223,2.54]],trim);
 turn([[.258,2.916],[.255,2.924]],trim);
 return glass;
}

// A soft lens halo is depth tested; fixture and reflected light remain separate.
function lanterns(scene,mesh){
 const img=document.createElement('canvas'); img.width=img.height=96;
 const c=img.getContext('2d'),grad=c.createRadialGradient(48,48,0,48,48,48);
 for(const [r,a] of [[0,.88],[.14,.57],[.31,.19],[.62,.048],[1,0]])grad.addColorStop(r,'rgba(255,191,111,'+a+')');
 c.fillStyle=grad;c.fillRect(0,0,96,96);
 const texture=new T.CanvasTexture(img);texture.colorSpace=T.SRGBColorSpace;
 const mat=new T.SpriteMaterial({map:texture,depthWrite:false,blending:T.AdditiveBlending,transparent:true,toneMapped:false});
 const sprites=[], lights=[];
 const anchors=mesh.filter(m=>m.sprite==='lamplight'&&Math.abs(m.x)<5);
 const diffuser=fixtures(scene,anchors);
 for(const l of anchors){
   const halo=new T.Sprite(mat);halo.name='灯罩散射';halo.position.set(l.x,l.y,-l.z);halo.scale.set(1.52,1.52,1);
   scene.add(halo);sprites.push(halo);
   if(l.z<-.1||l.z>15)continue;
   const light=new T.PointLight(0xffc384,0,6.3,2);
   light.position.set(l.x*.94,l.y-.26,-l.z);scene.add(light);lights.push(light);
 }
 return {at(level){
   diffuser.emissiveIntensity=level*1.36;
   for(const l of lights)l.intensity=level*6.35;
   for(const item of sprites)item.visible=level>.002;
   mat.opacity=.54*level;
 },dispose(){texture.dispose();mat.dispose();}};
}

export function illuminate(renderer,scene,mesh,materials,mart) {
 const sky=skyDome(scene),environment=probe();scene.environment=environment;
 renderer.toneMapping=T.ACESFilmicToneMapping;
 const lamps=lanterns(scene,mesh);
 const setRoadWet=roadGrain(materials.get('asphalt'));
 const sun=new T.DirectionalLight(0xffefd2,3.3);
 const ambient=new T.HemisphereLight(0xb6d8ff,0xecc497,1.1);
 sun.target.position.set(0,0,-7);scene.add(sun,sun.target,ambient);
 sun.castShadow=true;const mapSize=Math.min(renderer.capabilities.maxTextureSize,innerWidth<680?1536:2048);
 sun.shadow.mapSize.set(mapSize,mapSize);
 Object.assign(sun.shadow.camera,{left:-16,right:16,top:16,bottom:-16,near:.5,far:75});
 sun.shadow.bias=-.00015;sun.shadow.normalBias=.012;sun.shadow.autoUpdate=false;
 const inside=[];
 if(mart){
   for(const x of [-1.62,1.62]){
     const light=new T.PointLight(0xffe8c8,0,3.54,2);light.position.set(x,2.52,.95);
     mart.model.add(light);inside.push(light);
   }
 }
 let last=-1,lastHours=12,weatherId='clear';
 const weatherProfiles={
   clear:{sun:1,cloud:1,fog:1,ambient:1,exposure:1,wet:0},
   cloud:{sun:.72,cloud:.80,fog:1.22,ambient:.94,exposure:.98,wet:.02},
   rain:{sun:.45,cloud:.58,fog:1.62,ambient:.84,exposure:.91,wet:.72}
 };
 function apply(hours){
   lastHours=hours;
   const weather=weatherProfiles[weatherId]||weatherProfiles.clear;
   const angle=(hours-6)*Math.PI/12,alt=Math.sin(angle);
   const day=ramp(-.12,.43,alt),sunVisible=ramp(-.035,.19,alt);
   const evening=(1-ramp(.015,.47,alt))*ramp(-.21,-.025,alt);
   const dark=1-ramp(-.145,.18,alt);
   const dir=sky.sunDir.value.set(1.02*Math.cos(angle)-.73*alt,Math.max(.045,alt),.57+.23*(1-alt)).normalize();
   sun.position.copy(sun.target.position).addScaledVector(dir,36);
   sun.shadow.needsUpdate=true;
   sun.color.copy(color(0xffa459,0xffefcf,ramp(.0,.78,alt)));
   sun.intensity=(1.95+1.47*day)*sunVisible*weather.sun;
   ambient.color.copy(color(0x839edd,0xb2d4ff,day));
   ambient.groundColor.copy(color(0x696a98,0xffd6a8,day));
   ambient.intensity=(.55+.52*day)*weather.ambient;
   scene.environmentIntensity=.09+.39*day;
   renderer.toneMappingExposure=(1.00+.22*dark)*weather.exposure;
   const tone=(night,noon,sunset)=>color(night,noon,day).lerp(new T.Color(sunset),evening);
   sky.zenith.value.copy(tone(0x0b1532,0x296aab,0x345986));
   sky.haze.value.copy(tone(0x4d6078,0xdfeaf0,0xffb170));
   sky.cloud.value.copy(tone(0x354460,0xfffcf4,0xffcfaa)).lerp(new T.Color(0x66788a),1-weather.cloud);
   sky.sunGlow.value.copy(color(0xffb25a,0xffefd3,day)).multiplyScalar(sunVisible);
   sky.night.value=dark;
   scene.fog.color.copy(tone(0x344661,0xc3d4dd,0xd5a794));
   scene.fog.density=(.017+.004*dark)*weather.fog;
   setRoadWet(weather.wet);
   lamps.at(dark);
   for(const l of inside)l.intensity=3.6+3.85*dark;
   for(const [kind,strength] of [['lens',1.4],['bay',1.31],['lit',.74],['office',.44]]){
     const mat=materials.get(kind);if(mat)mat.emissiveIntensity=strength*dark;
   }
 }
 // Before the first valid snapshot this is static showroom lighting, not another simulated clock.
 apply(12);
 function worldLight(gameMs){
   if(!Number.isFinite(gameMs))return false;
   const minutes=((gameMs/60000+480)%1440+1440)%1440,bucket=Math.floor(minutes/5);
   if(bucket===last)return false;
   last=bucket;apply(bucket/12);return true;
 }
 function setWeather(value){
   const id=typeof value==='string'?value:(value?.id||value?.weather||value?.style?.id);
   if(!weatherProfiles[id]||id===weatherId)return false;
   weatherId=id;apply(lastHours);return true;
 }
 return {sun,worldLight,setWeather,weather:()=>weatherId,dispose(){lamps.dispose();environment.dispose();sun.shadow.dispose();}};
}
