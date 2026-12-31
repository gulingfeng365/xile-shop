// Original, sealed sports props for the Xile virtual range. All coordinates are
// illustration units. There is no simulation, player state or external asset.
import * as T from './vendor/three.module.min.js';

const styles = new Map([
  ['range-coral-a3',          ['A3', 'CORAL',       0xd34e4a, 0x50353e, 0xffe6bf, 0xffcf78]],
  ['range-lark-b7',           ['B7', 'LARK',        0x438ac3, 0x33527b, 0xffd251, 0xccfcff]],
  ['range-eclipse-e5',        ['E5', 'ECLIPSE',     0x31333d, 0x343541, 0xe8b15b, 0xffcf5e]],
  ['range-lotus-h4',          ['H4', 'LOTUS',       0x17766b, 0x224948, 0xd99460, 0x99ffd9]],
  ['range-cinder-k9',         ['K9', 'CINDER',      0x48474c, 0x33343a, 0xf06725, 0xff8838]],
  ['range-kite-v2',           ['V2', 'KITE',        0xe6dfcb, 0x524449, 0xc23033, 0xff845c]],
  ['range-alpine-p6',         ['P6', 'ALPINE',      0xc1d0df, 0x284568, 0x294790, 0x9dffff]],
  ['range-tiger-t8',          ['T8', 'TIGER',       0xe39428, 0x34313d, 0x4a3d39, 0xffc75d]],
  ['range-tide-n5',           ['N5', 'TIDE',        0x175684, 0x234b68, 0x40d5b6, 0x85fff1]],
  ['range-solstice-z7',       ['Z7', 'SOLSTICE',    0x706398, 0x343855, 0xd4dbe3, 0xf6bdff]],
  ['range-comet-f3',          ['F3', 'COMET',       0x5265cf, 0x392e6c, 0xb999ff, 0x82f3ff]],
  ['range-bubble-u8',         ['U8', 'BUBBLE',      0xf1a1bc, 0x9ce1d6, 0xfff5ec, 0xcffffe]],
  ['range-orbit-o6',          ['O6', 'ORBIT',       0x343346, 0x292738, 0xf3a04a, 0xffb334]],
  ['range-orchid-y9',         ['Y9', 'ORCHID',      0xf2e6f2, 0x875684, 0x985dba, 0xe59bff]],
  ['range-prism-x1',          ['X1', 'PRISM',       0x1f516a, 0x252c4c, 0x5fbfcc, 0x59fafa]],
  ['range-glow-launcher',    ['L0', 'LUMEN',      0x874ed5, 0xf5f1e4, 0xff8748, 0x58ffe6]],
  ['range-starbridge-c1',    ['C1', 'STARBRIDGE', 0x2357b6, 0xf3e7cf, 0xe8ad55, 0x73f7ff]],
  ['range-windwatch-s2',     ['S2', 'WINDWATCH',  0x42454a, 0xc07446, 0xf2b572, 0xff754c]],
  ['range-grayridge-r1',     ['R1', 'GRAYRIDGE',  0x78806c, 0x49554b, 0xf9b259, 0xffd179]]
]);

// Repeatable microstructure, shared by all the panels in one model. The green
// channel modulates roughness and the red channel supplies the relief.
function finish(type) {
  let seed = 17131;
  const random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
  const n = 256, data = new Uint8Array(n * n * 4);
  const tau = Math.PI * 2, sin = Math.sin;
  for (let y = 0; y < n; y++) {
    const brush = 11 * random();
    for (let x = 0; x < n; x++) {
      let level = 222 + brush + random() * 26;
      if (type === 'walnut') {
        const w = x * tau / n, h = y * tau / n;
        const grain = h * 11 + 1.5 * sin(w + 2 * sin(h)) + .4 * sin(3 * w - 5 * h);
        level = 186 + 31 * sin(grain) + 13 * sin(grain * 3) + 12 * sin(grain * 5) + 19 * random();
      } else if (type === 'weave') {
        const ox = x + (Math.floor(y / 16) % 2) * 8;
        const r = Math.hypot(ox % 16 - 8, y % 16 - 8);
        level = 161 + 75 * T.MathUtils.smoothstep(r, 2.3, 5.2) + 15 * random();
      }
      const i = (y * n + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = Math.min(255, level);
      if (type === 'alloy') data[i+1] = Math.max(0, Math.min(255,level + 5 + 7 * sin(y * tau * 71 / n)));
      data[i + 3] = 255;
    }
  }
  if (type === 'alloy') {
    for (let j = 0; j < 90; j++) {
      const x = random() * n, y = random() * n, k = random() * .9 - .45;
      const length = 2 + random() * 19;
      for (let a = 0; a < length; a++) {
        const i = 4 * (Math.floor(y + k * a + n) % n * n + Math.floor(x + a) % n);
        data[i] = data[i + 1] = data[i + 2] = 175 + 65 * a / length;
      }
    }
  }
  const texture = new T.DataTexture(data, n, n);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.generateMipmaps = true;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

// Orthographic finish atlas. A shallow depth bake gives panel joints, borders
// and small raised decorations contact shadows that remain fixed while turning.
// Bake once per prop, never once per frame. The two sides share the same paint.
function plateFinish(root, materials, seed) {
  const box=new T.Box3().setFromObject(root);
  const px=704, pad=6, width=px+2*pad;
  const sy=Math.ceil(2*box.max.y*px), sz=Math.ceil(2*box.max.z*px);
  const end=sy+2*pad, height=end+sz+2*pad;
  const depth=new Float32Array(width*height).fill(-10000);
  const bitmap=new Uint8Array(depth.length*4);
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  // Rasterize just the two large visible planes, avoiding per-vertex raycasts.
  function tri(x0,y0,d0,x1,y1,d1,x2,y2,d2){
    const ax=x1-x0,ay=y1-y0,bx=x2-x0,by=y2-y0,det=ax*by-ay*bx;
    if(det<.02)return;
    const l=Math.ceil(Math.min(x0,x1,x2)),r=Math.floor(Math.max(x0,x1,x2));
    const top=Math.ceil(Math.min(y0,y1,y2)),bottom=Math.floor(Math.max(y0,y1,y2));
    for(let y=top;y<=bottom;y++){
      let a=(l-x0)*by-(y-y0)*bx,b=(y-y0)*ax-(l-x0)*ay;
      for(let i=y*width+l,k=l;k<=r;k++,i++,a+=by,b-=ay){
        if(a<-.0001||b<-.0001||a+b>det+.0001)continue;
        const h=d0+(a*(d1-d0)+b*(d2-d0))/det;
        if(depth[i]<h)depth[i]=h;
      }
    }
  }
  for(const mesh of root.children){
    if(mesh.material.alphaTest)continue;
    const g=mesh.geometry, p=g.attributes.position.array, normals=g.attributes.normal.array;
    const uv=new Float32Array(p.length/3*2);
    for(let i=0,j=0;i<p.length;i+=9){
      const x0=p[i]*px+width/2,y0=p[i+1]*px+end/2,z0=p[i+2]*px;
      const x1=p[i+3]*px+width/2,y1=p[i+4]*px+end/2,z1=p[i+5]*px;
      const x2=p[i+6]*px+width/2,y2=p[i+7]*px+end/2,z2=p[i+8]*px;
      const yTop=end+(height-end)/2;
      tri(x0,y0,z0,x1,y1,z1,x2,y2,z2);
      tri(x0,yTop-z0,y0,x1,yTop-z1,y1,x2,yTop-z2,y2);
      const face=Math.abs(normals[i+2]),up=normals[i+1];
      const side=face>.47&&face>up;
      for(let v=i;v<i+9;v+=3){
        // End and underside faces receive separate grain, no projected decals.
        uv[j++]=.5+(p[v]*px+.5)/width;
        uv[j++]=(side?end*.5+p[v+1]*px+.5:up>.47?yTop-p[v+2]*px+.5:2.5)/height;
      }
    }
    if(materials.includes(mesh.material))g.setAttribute('uv1',new T.BufferAttribute(uv,2));
  }
  const offsets=[1,width,width+1,width-1];
  for(let y=0,i=0;y<height;y++){
    const brushed=random()*.047;
    for(let x=0;x<width;x++,i++){
      const h=depth[i];
      let occlusion=0,edge=0;
      if(h>-9999){
        for(const delta of offsets){
          // Opposing samples cancel the slope of a smooth curved area.
          const a=depth[i+delta]-h,b=depth[i-delta]-h;
          const c=depth[i+4*delta]-h,d=depth[i-4*delta]-h;
          const ridge=Math.min(2,Math.max(-2,a))+Math.min(2,Math.max(-2,b));
          const valley=Math.min(5,Math.max(-5,c))+Math.min(5,Math.max(-5,d));
          if(ridge>.1)occlusion+=Math.min(1.8,ridge);
          if(valley>.45)occlusion+=Math.min(1.4,valley*.22);
          if(ridge<-.22)edge+=Math.min(.92,-ridge*.69);
        }
      }
      const mottling=Math.sin(.075*x+.087*y+2*Math.sin(y*.074))*.036+
        Math.sin(.26*y+Math.sin(.084*x)*4)*.021+Math.sin(.034*x-.054*y)*.043;
      const dust=random(),teeth=Math.min(1,edge*.36)*Math.max(0,(dust-.51+mottling*3)*1.8);
      const shade=Math.max(.24,1-.092*occlusion);
      const q=i*4;
      bitmap[q]=Math.min(255,(216+28*dust+185*mottling)*shade);
      bitmap[q+1]=Math.min(255,(.73+.18*random()+brushed+mottling)*255);
      bitmap[q+2]=Math.min(255,teeth*shade*148);
      bitmap[q+3]=255;
    }
  }
  // Hairline marks and occasional bright nicks, never uniform white outlines.
  for(let i=0;i<width*height/910;i++){
    const x=random()*width,y=random()*height,length=1+random()**3*23;
    const slope=(random()-.5)*1.6, pressure=5+65*random()**2;
    for(let k=0;k<length;k++){
      const j=Math.floor(y+k*slope)*width+Math.floor(x+k);
      if(!(depth[j]>-9999))continue;
      const amount=(1-k/length)*pressure;
      bitmap[j*4+2]=Math.min(255,bitmap[j*4+2]+amount);
      bitmap[j*4+1]=Math.max(0,bitmap[j*4+1]-amount);
    }
  }
  const plate=new T.DataTexture(bitmap,width,height);
  plate.name='Xile / panel depth, polish and wear';
  plate.channel=1;
  plate.generateMipmaps=true;
  plate.minFilter=T.LinearMipmapLinearFilter;
  plate.magFilter=T.LinearFilter;
  plate.anisotropy=4;
  plate.needsUpdate=true;
  for(const material of materials){
    material.map=plate;
    // Three r179: keep the stock lights, BRDF and output transform. Only
    // the local finish changes, including the reflectance of worn spots.
    material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader
        .replace('#include <map_fragment>','vec3 patina = texture2D(map, vMapUv).rgb;')
        .replace('#include <color_fragment>',`#include <color_fragment>
          diffuseColor.rgb = mix(diffuseColor.rgb * patina.r, vec3(.49,.51,.52), patina.b);`)
        .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
          roughnessFactor = mix(roughnessFactor * (.51+.62*patina.g),.31,patina.b);`)
        .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
          metalnessFactor = mix(metalnessFactor,.89,patina.b);`);
    };
  }
}

function insignia(code, name) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 176;
  const g = c.getContext('2d');
  g.fillStyle = '#f5f0df';
  g.font = 'italic 900 158px sans-serif';
  g.fillText(code, 3, 145, 235);
  g.fillRect(257, 22, 7, 132);
  g.font = 'bold 90px sans-serif';
  g.fillText(name, 287, 96, 597);
  g.font = 'bold 40px monospace';
  g.fillText('X I L E    /    S P O R T', 291, 154, 593);
  g.transform(1, 0, -.32, 1, 0, 0);
  for (let i = 0; i < 3; i++) g.fillRect(950 + 40 * i, 29, 24, 125);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// Round the large silhouette cuts independently of the edge bevel.
function curved(points, r) {
  return points.flatMap(([x,y], i) => {
    const offset = j => {
      const [a,b] = points[(i + j + points.length) % points.length];
      const t = Math.min(.48, r / Math.hypot(a-x,b-y));
      return [(a-x)*t, (b-y)*t];
    };
    const [ax,ay] = offset(-1), [bx,by] = offset(1);
    return [0,.25,.5,.75,1].map(t => [
      x + ax*(1-t)**2 + bx*t*t, y + ay*(1-t)**2 + by*t*t
    ]);
  });
}

function rectangle(x, y, w, h, r = 0) {
  r = Math.min(r, w * .47, h * .47);
  const l = x - w / 2, t = y + h / 2, b = y - h / 2, a = x + w / 2;
  return r ? [[l+r,b],[a-r,b],[a,b+r],[a,t-r],[a-r,t],[l+r,t],[l,t-r],[l,b+r]]
           : [[l,b],[a,b],[a,t],[l,t]];
}

export function buildSportArt(id) {
  const style = styles.get(id);
  if (!style) throw new RangeError('Unknown Xile sports prop');
  const [code, name, paint, handle, metal, light] = style;
  const long = ['R1','V2','P6','T8','N5','Z7'].includes(code);
  const root = new T.Group();
  root.name = name + ' / ' + code;
  const batches = new Map(), textures = new Map();
  function surface(tag, roughness, metalness, type, extra = {}) {
    const properties = {vertexColors:true, roughness, metalness, ...extra};
    if (type) {
      if (!textures.has(type)) textures.set(type, finish(type));
      const map = textures.get(type);
      Object.assign(properties, {map, roughnessMap:map, bumpMap:map,
        bumpScale:type === 'weave' ? .0036 : .00125});
    }
    const material = new T.MeshStandardMaterial(properties);
    material.name = name + ' ' + tag;
    return material;
  }
  const luminous=['F3','U8','O6','Y9','X1','L0'].includes(code);
  const body = surface('powder coat', luminous ? .34 : .51, luminous ? .44 : .54, 'alloy');
  const trim = surface('anodized accents', .36, .76, 'alloy');
  const mat = surface('satin', .59, .37, 'alloy');
  const pad = surface('inlay', .68, .03, code === 'S2' ? 'walnut' : 'weave');
  const glow = surface('light strips', .24, .13, null, {emissive:light, emissiveIntensity:luminous ? .86 : .53});
  const dark = 0x202732, edge = 0x3f4a56, ink = 0x101620, steel = 0x94a4ae;
  // Planar grain projection and baked edge variation. One draw
  // per finish, including the small accents, for a bounded mobile draw count.
  function append(g, color, material, decal = false) {
    if (!batches.has(material)) batches.set(material, {position:[],normal:[],color:[],uv:[]});
    const b = batches.get(material), c = new T.Color(color);
    if(!decal&&material!==glow){
      const gray=.22*c.r+.7*c.g+.08*c.b;
      const neutral=new T.Color(gray*.92,gray*.98,gray);
      const coat=material===body||material===mat;
      c.lerp(neutral, luminous ? .055 : coat ? .19 : .09);
      if(coat)c.multiplyScalar(luminous ? .83 : (color===paint ? .71 : .81));
    }
    const {position:p, normal:n, uv} = g.attributes;
    const count = g.index ? g.index.count : p.count;
    const span = material === pad ? (long ? 4.2 : 7.5) : (long ? 18 : 31);
    for (let i = 0; i < count; i++) {
      const v = g.index ? g.index.getX(i) : i;
      const x = p.getX(v), y = p.getY(v), z = p.getZ(v);
      const nx = n.getX(v), ny = n.getY(v), nz = n.getZ(v);
      const side = Math.abs(nz);
      const rim = side > .03 && side < .985;
      const k = decal ? .71 : .91 + .14 * ny + (rim ? .15 : 0);
      // Restrained, discontinuous edge rub on exposed, coated surfaces.
      const wear = rim && (material === body || material === mat) ?
        .027 * Math.max(0, Math.sin(8.2*x + 7.8*y + 4*z) + Math.cos(y*2 + x*4) - .38) : 0;
      b.position.push(x, y, z);
      b.normal.push(nx, ny, nz);
      b.color.push(k*c.r+wear, k*c.g+wear, k*c.b+wear);
      if (decal) b.uv.push(uv.getX(v), uv.getY(v));
      else if (material === pad && code === 'S2') b.uv.push(y/18,(x+y*.33)/14);
      else b.uv.push((Math.abs(nx) > .75 ? z : x) / span, (Math.abs(ny) > .75 ? z : y) / span);
    }
    g.dispose();
  }
  function shell(points, depth, color, m = body, bevel = .35, z = 0) {
    const shape = new T.Shape(points.map(([x,y]) => new T.Vector2(x,y)));
    const r = Math.min(depth * .45, bevel);
    const g = new T.ExtrudeGeometry(shape, {
      depth:depth - 2*r, bevelEnabled:r > 0, bevelSegments:r > .34 ? 3 : 1,
      bevelThickness:r, bevelSize:r, bevelOffset:-r, steps:1
    });
    append(g.translate(0, 0, z - depth / 2 + r), color, m);
  }
  function slab(x,y,w,h,d,col,m=body,r=.12,chamfer=0) {
    shell(rectangle(x,y,w,h,chamfer), d, col, m, r);
  }
  function overlay(points, z, d, col, m = body, r = .12) {
    for (const s of [-1,1]) shell(points, d, col, m, r, s * (z + d / 2));
  }
  function inset(x,y,w,h,z,d,col,m=body,r=.06,cut=.08) {
    overlay(rectangle(x,y,w,h,cut), z, d, col, m, r);
  }
  function crown(x,y,w,d,h,col,m=body,chamfer=.08) {
    const shape = new T.Shape(rectangle(x,0,w,d,chamfer).map(([a,b]) => new T.Vector2(a,b)));
    const bevel = Math.min(h*.34,.12);
    const g = new T.ExtrudeGeometry(shape, {depth:h-2*bevel,bevelSegments:1,
      bevelSize:bevel,bevelOffset:-bevel,bevelThickness:bevel});
    append(g.rotateX(-Math.PI/2).translate(0,y+bevel,0),col,m);
  }
  function medallion(x,y,r,z,d,col,m=body,n=24) {
    const outline = Array.from({length:n}, (_,i) => {
      const a = i * Math.PI * 2 / n;
      return [x+r*Math.cos(a),y+r*Math.sin(a)];
    });
    overlay(outline,z,d,col,m,Math.min(.11,r*.13));
  }
  function stud(x,y,z,r=.72) {
    medallion(x,y,r,z,.105,ink,mat,12);
    medallion(x,y,r*.75,z+.095,.13,steel,trim,10);
    medallion(x,y,r*.39,z+.22,.028,dark,mat,6);
  }
  function lathe(y, profile, col, m=trim, segments=40) {
    const g = new T.LatheGeometry(profile.map(([x,r]) => new T.Vector2(r,x)),segments);
    append(g.rotateZ(-Math.PI/2).translate(0,y,0),col,m);
  }
  function stripe(x,y,w,h,skew,z,col,m=trim) {
    overlay([[x,y],[x+w,y],[x+w+skew,y+h],[x+skew,y+h]],z,.12,col,m,.035);
  }
  function badge(x,y,z,size) {
    if (typeof document === 'undefined') return;
    const ink = surface('printed enamel',.57,.12,null,{
      map:insignia(code,name),alphaTest:.33,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
    });
    for (const s of [-1,1]) {
      const plane = new T.PlaneGeometry(size*.76,size*.76*176/1024);
      if (s === -1) plane.rotateY(Math.PI);
      append(plane.translate(x,y,s*z),0xffffff,ink,true);
    }
  }
  // Authored with each silhouette. Coordinates stay in model space until
  // the same normalization is applied to the prop and its optional costume.
  let fit;
  function contact(x, top, width, height, lean, halfDepth) {
    fit = {x, top, width, height, lean, halfDepth};
  }
  // Two short silhouettes. The cobalt version has a split ivory surround
  // and a diagonal enamel motif. The graphite version has a walnut inlay,
  // a copper spine and a swept fin.
  function compact() {
    const blue = code === 'C1';
    const cap = blue ? 96 : 105;
    const mid = blue ? 15 : 24;
    const x = blue ? 59 : 67;
    contact(x-4,4,21,30,8,9);

    shell(curved([[x-9,14],[x+20,16],[x+17,8],[x+18,3],[x+24,-11],[x+27,-24],[x+26,-29],
           [x+3,-29],[x+1,-25],[x-2,-10],[x-7,2],[x-10,4]],2.8),15,dark,mat,1.21);
    const grip = [[x-5,6],[x+11,7],[x+14,3],[x+23,-24],[x+4,-24],[x+2,-12],[x-3,1]];
    overlay(curved(grip,2.2),7.48,1.32,handle,pad,.54);
    for(let i=0;i<9;i++) {
      const t = i/9, px = x+19.12 + 7*t + 1.32*Math.sin(Math.PI*t);
      slab(px,-.8-i*2.56,1.62,1.27,12.6,edge,mat,.18,.32);
    }
    shell([[x+1,-24],[x+26,-24],[x+29,-27],[x+28,-31],[x+3,-31],[x,-29]],17.5,edge,mat,.65);
    slab(x+14,-26.7,27,.84,17.9,blue ? paint : metal,trim,.15,.22);
    slab(x+15,-30.6,27,2,18.4,dark,mat,.48,.55);
    if (blue) {
      overlay([[x-3,4],[x+4,4],[x+12,-18],[x+9,-21],[x+7,-20]],8.78,.25,paint);
      for(let i=0;i<4;i++) stripe(x+9+i*1.1,1-i*3.3,2,1.6,-.62,8.79,metal);
    } else {
      for (let i=0;i<8;i++) stripe(x+1+i*1.02,-4-i*2,8,.45,1.55,8.8,0x693520,mat);
    }
    stud(x+8,3,8.77,1.1);
    stud(x+17,-20.3,8.77,1.1);
    const bridge = [[mid+6,12],[mid+13,-2],[x-2,-2],[x+1,2],[x-1,5],
           [mid+16,1.5],[mid+11,12]];
    shell(blue ? bridge : curved(bridge,5),7,edge,mat,.52);
    const base = blue ?
      [[3,19],[4,12],[11,9],[mid+23,9],[x-8,5],[x+14,5],[cap-7,10],[cap,14],[cap-4,19]] :
      curved([[6,21],[10,14],[23,10],[40,8],[x-9,4],[x+11,5],[x+27,9],[cap,17],[cap-4,21]],3);
    shell(base,16,blue ? 0xc8d2dd : 0x303741,mat,.65);
    if (blue) starbridge(cap);
    else windwatch();
    inset(mid+1,12.3,19,2.1,7.97,.5,dark,mat,.17,.46);
    for (let i=0;i<5;i++) stripe(mid-6+i*3,11.75,1,1,.45,8.47,steel);
    inset(x-3,12.6,15,4.7,7.98,.55,edge,mat,.22,1.45);
    inset(x-3,12.6,12.4,2.95,8.51,.12,dark,mat,.045,.9);
    inset(x-6,12.6,4.6,.67,8.63,.12,light,glow);
    stud(x+10,11,7.98,1.05);
    medallion(cap-16,13.1,3.1,7.99,.46,dark,mat);
    medallion(cap-16,13.1,2.36,8.45,.32,metal,trim);
    medallion(cap-16,13.1,1.38,8.77,.2,ink,mat,6);
    inset(x+15.2,-26.83,7.56,2.65,8.86,.23,steel,trim,.11,.48);
    inset(x+15.2,-26.83,6.52,1.6,9.09,.08,ink,mat,.03,.38);
  }

  function starbridge(cap) {
    shell([[4,16],[2,18],[2,31],[6,35],[cap-10,35],[cap-3,32],[cap,22],
           [cap-1,18],[cap-8,16]],16.45,dark,mat,.88);
    const silhouette = [[3,19],[3,30],[6,35],[cap-11,35],[cap-3,32],[cap-1,28],[cap-2,21],[cap-9,18],[34,18],[30,19]];
    shell(curved(silhouette,1.5),17,paint,body,.84);
    shell([[8,34],[12,37],[cap-18,37],[cap-10,34]],11.4,edge,mat,.49);
    const center = cap*.5-1;
    crown(center,36.97,cap-38,4.9,.19,dark,mat,1.27);
    crown(center,37.15,cap-42,1.18,.13,metal,trim,.4);
    crown(center,37.28,15,2.42,.15,edge,mat,.42);
    for (let i=0;i<5;i++) crown(center-5.4+i*2.7,37.43,1.45,1,.17,i<3 ? light : steel,i<3 ? glow : trim);
    for(let i=0;i<5;i++) {
      crown(13+i,36.99,.45,8,.19,ink,mat);
      crown(cap-23+i,36.99,.45,8,.19,ink,mat);
    }
    slab(cap-13,37,8,2.8,13,dark,mat,.48,.8);
    slab(cap-13,38.36,5,.42,9,ink,mat,.12);
    crown(cap-13,38.57,2,7,.21,light,glow);
    slab(12,36.8,4,2.1,6.6,dark,mat,.45,.5);
    slab(12,37.95,2,.38,4.3,light,glow,.1);
    for(let i=0;i<3;i++) slab(cap-1.66-i*.84,29+i*1.13,2.1,.67,10.6,edge,mat,.15,.2);
    lathe(26,[[0,0],[0,4.8],[.8,6.2],[3,6.2],[3,0]],dark,mat);
    lathe(26,[[-.16,0],[-.16,2.65],[0,3.25],[0,0]],light,glow);
    lathe(26,[[-.22,0],[-.22,1.96],[-.12,2.14],[-.12,0]],ink,mat);
    inset((cap-6)/2+2,17.5,cap-13,.62,8.22,.24,ink,mat);
    inset(cap*.46,32.4,cap-32,.55,8.5,.11,0x98c7fa,trim);
    stud(6.4,23.5,8.5,.79);
    overlay([[9,20],[14,30],[28,30],[23,20]],8.5,.19,handle,body);
    for(let i=0;i<3;i++) stripe(12+i*3.2,20,1.62,10,5,8.69,paint);
    stripe(25.3,20,2.35,10,5,8.5,metal);
    overlay([[64,19.5],[71,31.5],[89,31.5],[92,25],[84,19.5]],8.5,.24,0x163874);
    for(let i=0;i<6;i++) {
      stripe(cap-28+i*3.05,21,1.82,9,4.35,8.76,ink,mat);
      stripe(cap-27+i*3.05,21,.82,9,4.35,8.88,0x566780);
    }
    badge(47,26,8.52,30);
    inset(46.4,21.4,27.5,.5,8.5,.12,metal);
    slab(cap-.7,24,2.6,8.7,12.8,ink,mat,.48,1.25);
    for (let i=0;i<3;i++) slab(cap+.56,21.8+i*2.38,.62,1.12,10-i*2,i===2 ? light : edge,i===2 ? glow : mat,.14,.19);
  }

  function windwatch() {
    lathe(24,[[-12,0],[-12,5.4],[-10.6,6.5],[-5,6.5],[-3,7.8],[29,7.8],[29,0]],paint,body);
    lathe(24,[[-12.27,0],[-12.27,4.1],[-12,4.7],[-12,0]],metal,trim);
    lathe(24,[[-12.53,0],[-12.53,3.3],[-12.25,3.6],[-12.25,0]],dark,mat);
    lathe(24,[[-12.67,0],[-12.67,1.6],[-12.48,2],[-12.48,0]],light,glow);
    for(const x of [-7.3,-5.8]) lathe(24,[[x,6.5],[x+.28,6.86],[x+.82,6.86],[x+1,6.5]],metal);
    for(const x of [.1,3,5.9,8.8,11.7]) lathe(24,[[x,7.8],[x+.36,8.5],[x+1.7,8.5],[x+2,7.8]],edge,mat);
    shell(curved([[13,18],[15,29],[20,32],[34,33],[47,37],[68,38],[93,36],[108,29],
      [109,22],[99,16],[36,16]],4),16.31,dark,mat,.68);
    shell(curved([[16,18],[16,26],[22,30],[45,34],[73,38],[92,37],[106,30],
      [108,25],[102,19],[87,17],[39,17]],3),17,paint,body,.81);
    shell(curved([[34,32],[45,38],[56,39],[78,40],[97,44],[101,44],[96,35],[53,33]],3),9.28,edge,mat,.61);
    overlay([[45,35.5],[75,38],[97,42],[94,40],[77,37]],4.63,.17,metal,trim);
    for (const z of [-5.5,5.5]) {
      shell(curved([[75,36],[89,40],[100,46],[104,46],[99,35]],2),1.74,paint,body,.42,z);
    }
    overlay([[84,39.1],[101,45],[98.7,42],[87,39.1]],6.35,.15,metal,trim);
    overlay(curved([[69,19],[73,31],[89,35],[101,30],[97,21],[85,19]],1.8),8.48,.39,ink,mat);
    for (let i=0;i<4;i++) {
      overlay([[72+i*1.36,20+i*2.6],[95,22+i*2.6],[99,24+i*2.6],[92,23+i*2.6]],
        8.87,.25,i===3 ? metal : 0x687382,trim);
    }
    medallion(28,24.5,5.62,8.48,.32,ink,mat,32);
    medallion(28,24.5,4.51,8.79,.37,metal,trim,32);
    medallion(28,24.5,3.69,9.15,.18,dark,mat,32);
    for(let i=0;i<3;i++) stripe(25.34+i*1.65,23,.8,3,1.8,9.33,metal);
    badge(52.3,25.3,8.54,28.4);
    overlay([[33,30],[61,32.7],[76,35.3],[63,33.7]],8.49,.14,metal,trim);
    inset(52.3,20.6,29,.57,8.5,.14,metal,trim);
    for(let i=0;i<13;i++) stripe(38.4+i*2.07,18.26,.51,i%3===0 ? 1.47 : .79,.37,8.5,steel);
    stud(102.8,25.3,8.5,.86);
    slab(106.4,25.11,4.62,6.8,10,ink,mat,.48,1.35);
    for(let i=0;i<3;i++) slab(108.69,23.1+i*2,1,.97,8.6-i*1.8,i===0 ? light : metal,i===0 ? glow : trim,.13,.22);
  }

  function ridge() {
    contact(73,0,9.8,16.8,6.7,4.2);
    shell([[4,11],[13,14],[76,14],[95,12],[116,12],[126,9],[126,0],[111,0],
      [106,3],[94,3],[81,-1],[51,-2],[43,2],[11,3],[4,6]],9,dark,mat,.72);
    shell([[91,11],[103,14],[125,14],[128,12],[128,-7],[123,-7],[117,1],[95,4]],9.7,paint,body,.73);
    shell([[99,13],[107,16],[124,16],[127,14],[125,12],[100,12]],10.2,handle,pad,.4);
    slab(128,3,4.1,23,10.55,dark,mat,.65,1.52);
    crown(115,15.96,15.6,6.6,.31,dark,mat,1.62);
    for (let i=0;i<6;i++) crown(109.68+i*2.1,16.27,1.13,4.49,.13,edge,mat);
    crown(69,22.99,6.86,5.2,.16,handle,mat,.74);
    crown(69,23.15,4.43,.8,.16,metal,trim);
    for (let i=0;i<8;i++) slab(130,11-i*2.3,1,1.25,8.4,edge,mat,.23,.33);
    overlay([[102,9],[123,9],[123,.2],[119,4],[104,5]],4.82,.42,handle,mat);
    inset(113,7,14,.8,5.24,.13,metal,trim);
    stud(99,7,4.84,.68);
    stud(121,6.7,5.25,.58);
    shell([[53,2],[65,1],[61,-14],[58,-19],[46,-16],[50,-9]],7,handle,pad,.62);
    shell([[46,-15],[60,-17],[59,-20],[45,-18]],8,dark,mat,.42);
    for (let i=0;i<4;i++) stripe(49.5+i*2.5,-14-i*.32,1.25,10,3.2,3.5,dark,mat);
    stripe(51.25,-8.3,10,1.15,-.15,3.62,0x87917b,mat);
    shell([[72,2],[83,2],[82,-2],[88,-15],[80,-17],[75,-8]],7.5,dark,mat,.5);
    overlay([[75,0],[79,0],[86,-14],[81,-15],[77,-7]],3.72,.51,handle,pad);
    shell([[61,0],[64,-6],[76,-6],[75,-4.6],[65,-4.6],[63,0]],4.46,edge,mat,.23);
    shell([[10,5],[12,13],[16,15],[86,15],[95,12],[94,5],[82,1],[51,1],[46,4],[12,4]],10,paint,body,.56);
    shell([[54,1],[63,-1],[68,.4],[78,-1],[84,0],[89,4],[58,5]],9.8,handle,mat,.38);
    slab(51,15,73,2.13,6.8,dark,mat,.26,.65);
    for (let i=0;i<19;i++) slab(17+i*3.8,16.2,2.8,.93,7,edge,mat,.18,.21);
    shell([[60,16],[62,22],[65,23],[74,23],[76,22],[78,16]],8,dark,mat,.39);
    inset(69,20,12,3.7,4,.25,handle,body,.1,.65);
    inset(69,20,7.9,.94,4.25,.19,ink,mat);
    inset(66.6,20,2.4,.62,4.46,.1,light,glow);
    slab(76,20,1.82,3.75,5.8,0x386b78,trim,.25,.53);
    slab(76.88,20,.38,2.54,3.88,light,glow,.13);
    lathe(9,[[0,0],[0,3.35],[1,3.9],[6,3.9],[6.8,3.1],[11,3.1],[11,0]],edge,trim);
    lathe(9,[[-.09,0],[-.09,2.45],[0,2.68],[0,0]],ink,mat);
    lathe(9,[[-.13,0],[-.13,1.62],[-.09,1.9],[-.09,0]],light,glow);
    for(const x of [1.8,3.5,5.2]) lathe(9,[[x,3.9],[x+.1,4.1],[x+.8,4.1],[x+1,3.9]],dark,mat);
    inset(31,9.5,36,7.9,4.98,.49,handle,mat,.2,1.45);
    for (let i=0;i<10;i++) {
      const x=15+i*3.26;
      stripe(x,6.7,1.9,5.46,1.9,5.47,ink,mat);
      stripe(x+.33,7.4,.82,3.97,1.5,5.59,edge,mat);
    }
    inset(32,4.74,29,.4,5,.12,metal);
    inset(70,9.86,34,7.58,4.98,.28,handle,mat,.11,1.7);
    badge(70,10,5.285,27.5);
    for(const x of [15,48,51,89,92]) stud(x,x===92?8:12,5,.62);
    for(let i=0;i<3;i++) stripe(81+i*2.55,2,1.27,3,1,5,metal);
    medallion(72,3,1.67,5,.45,dark,mat);
    medallion(72,3,1.13,5.45,.14,steel,trim);
    inset(60,3.6,11,.92,5,.16,edge,mat);
    inset(56.6,3.6,3,.58,5.16,.11,light,glow);
  }
  function lumen() {
    contact(55,6,20,24,8,8.4);
    shell([[50,12],[74,10],[76,3],[83,-14],[80,-19],[61,-19],[61,-9]],15,dark,mat,1);
    overlay([[56,6],[70,8],[72,3],[80,-13],[78,-15],[64,-15],[63,-9]],7.48,.79,paint,pad,.35);
    for (let i=0;i<4;i++) stripe(61+i*1.52,.8-i*3.5,9.5,1.62,.68,8.27,handle,body);
    slab(72,-17,24,5,18,metal,body,.72,1.34);
    lathe(21,[[0,0],[0,7],[1,10],[8,10],[11,12],[39,12],[45,11],[84,11],[88,9],[90,5],[90,0]],dark,mat);
    lathe(21,[[-.27,0],[-.25,5.7],[0,6.35],[0,0]],light,glow);
    lathe(21,[[-.68,0],[-.61,2.6],[-.27,4.8],[-.27,0]],0x246e85,trim);
    for (let i=0;i<3;i++) {
      const x = 2+i*3.2;
      lathe(21,[[x,10],[x+.3,11.28],[x+1.48,11.28],[x+1.8,10]],i===1?light:metal,i===1?glow:body);
    }
    lathe(21,[[10,10],[12,13],[18,13],[20,12],[20,0]],handle,body);
    lathe(21,[[22,12],[23,12.7],[26,12.7],[27,12]],light,glow);
    lathe(21,[[28,12],[29,12.82],[33,12.82],[34,12]],paint,trim);
    lathe(21,[[35,12],[36,13.6],[40,13.6],[41,11]],metal,body);
    shell(curved([[35,12],[47,32],[55,35],[73,35],[85,27],[85,15],[75,7],[49,7]],3.6),23,handle,body,1.4);
    crown(64,34.97,16,11,.64,dark,mat,2.62);
    for(let i=0;i<4;i++) crown(58.8+i*3.41,35.6,2.46,7.57,.26,i===3?metal:light,i===3?body:glow,.65);
    for(let i=0;i<7;i++) slab(76.5+1.1*i,.22-i*2.28,1.42,1.26,12.6,edge,mat,.23,.32);
    shell([[40,11],[49,19],[84,19],[84,13],[75,8],[50,8]],24.2,paint,body,.62);
    medallion(52,22,11,11.46,1.21,dark,mat,42);
    medallion(52,22,9.68,12.65,.77,metal,body,42);
    medallion(52,22,8.2,13.4,.78,dark,mat,42);
    medallion(52,22,6.65,14.17,.36,light,glow,42);
    medallion(52,22,5.13,14.52,.65,0x22415f,trim,42);
    medallion(52,22,3.37,15.17,.26,light,glow,6);
    for(let i=0;i<3;i++) stripe(66+i*4,23,2.08,7,2.8,11.5,paint,body);
    badge(73,14.7,12.14,17);
    for (let i=0;i<2;i++) stud(49+i*10,9.95,12.09);
    lathe(21,[[85,10],[86,11],[88,11],[89,9],[90,5],[90,0]],paint,body);
    lathe(21,[[89,0],[89,8],[91,6],[91,0]],edge,mat);
    lathe(21,[[91,0],[91,4.5],[91.4,4.1],[91.4,0]],light,glow);
  }

  // The additional collection shares trims and surface treatments but uses
  // independent outlines, silhouettes and distinctive inlays for each piece.
  function grip(x,y,width,height,offset,depth) {
    const drop = long ? 3 : 5;
    contact(x + offset * drop / height, y - drop, width, height - drop, offset * (1 - drop/height), depth/2+.95);
    const f = (a,b) => [x+a*width+b*offset,y-b*height];
    shell(curved([f(-.2,0),f(.97,0),f(.96,.26),f(1.07,.95),f(1,1),f(0,1),f(.01,.5)],width*.13),
      depth,dark,mat,.62);
    overlay(curved([f(.05,.16),f(.81,.16),f(.92,.89),f(.14,.89)],width*.1),depth/2-.03,.76,handle,pad,.25);
    for(let i=0;i<5;i++){
      const t=.33+i*.085;
      overlay([f(.19,t),f(.73,t-.065),f(.73,t-.035),f(.19,t+.03)],depth/2+.72,.15,edge,mat,.04);
    }
    stud(...f(.56,.8),depth/2+.73,width*.047);
    shell([f(-.04,.9),f(1.04,.9),f(1.1,.98),f(1.04,1.03),f(-.04,1.03)],depth+1.5,paint,body,.33);
    inset(x+offset+width*.49,y-height*.964,width*.75,height*.035,depth/2+.74,.16,metal,trim);
  }
  function seal(x,y,z,r,count=8) {
    medallion(x,y,r,z,.47,ink,mat,count*2);
    medallion(x,y,r*.82,z+.46,.23,metal,trim,count*2);
    medallion(x,y,r*.65,z+.68,.32,handle,pad,count*2);
    medallion(x,y,r*.29,z+.99,.19,light,glow,count);
  }
  function blades(x,y,z,n,w,h,skew,col=dark) {
    for(let i=0;i<n;i++) {
      stripe(x+i*w,y,w*.66,h,skew,z,col,mat);
      stripe(x+i*w+w*.42,y+.32,w*.12,h-.64,skew,z+.11,metal);
    }
  }
  function plaque(x,y,z,w) {
    inset(x,y,w,w*.244,z-.025,.3,dark,mat,.09,w*.058);
    badge(x,y,z+.3,w*.87);
  }
  // Recessed enamel tags on surfaces facing the display camera. Staggered
  // bevels catch a thin highlight without additional materials or draw calls.
  function enamel(x,y,width,height,accent) {
    slab(x,y,.8,height,width,ink,mat,.23,.39);
    slab(x+.39,y,.47,height-.86,width-.84,edge,trim,.14,.35);
    slab(x+.62,y,.29,height-1.54,width-1.52,handle,pad,.09,.22);
    const z=width-3;
    for(let j=-1;j<2;j++)
      slab(x+.8,y+j*1.54,.21,.61,j===0?z*.78:z,dark,mat,.064,.11);
    slab(x+.94,y,.15,.47,z*.51,accent,trim,.045,.1);
  }
  function shortSeries() {
    const [x,w,h,lean] = {
      A3:[61,22,37,11], B7:[55,20,39,15], E5:[64,24,40,8],
      H4:[61,19,41,14], K9:[59,23,35,6]
    }[code];
    grip(x,9,w,h,lean,14);
    shell(curved([[x-32,11],[x-25,-1],[x+1,-1],[x+1,2],[x-23,2],[x-28,11]],2),7,edge,mat,.46);
    shell(curved([[12,18],[19,12],[x-19,8],[x-3,4],[x+w,5],[89,14],[82,19]],2),15.2,dark,mat,.6);
    inset(x-3,11.5,16,3.4,7.57,.43,edge,body,.12,.73);
    for(let i=0;i<3;i++) inset(x-8+i*4.87,11.5,3.75,1.13,8,.13,i===0?light:metal,i===0?glow:trim);
    stud(35,12,7.6,.84);
    stud(x+13,10,7.6,.84);
    switch(code) {
      case 'A3':
        shell([[1,15],[1,32],[8,36],[75,36],[93,29],[93,16],[81,13],[35,15]],16,paint,body,.85);
        shell([[22,34],[29,39],[88,39],[94,33],[65,32]],9.86,metal,mat,.79);
        shell([[8,16],[8,11],[39,10],[42,15]],14.9,paint,body,.4);
        overlay([[4,17],[11,31],[31,31],[24,17]],7.98,.42,metal,mat);
        blades(7,18,8.4,4,4.24,12,6,paint);
        plaque(48.5,25,8,30.8);
        overlay([[60,17],[65,20],[87,20],[92,17]],8,.29,metal);
        blades(66,23,8,6,3.09,6,2.1);
        for(let i=0;i<6;i++) crown(32+i*9.8,38.97,7.6,4.83,.41,dark,mat,.62);
        for(let i=0;i<8;i++) inset(38+i*2.98,19.16,1.82,1.26,8,.14,i<3?light:metal,i<3?glow:trim);
        stud(8,31.6,8);
        stud(87.46,24.2,8);
        slab(1,23.5,3.14,11,10,dark,mat,.41,2);
        slab(-.6,23.5,.5,5,7,light,glow);
        enamel(92.84,22.52,11.8,8.89,metal);
        crown(52,38.97,50,6,.18,edge,mat,.69);
        inset(46,32.12,31,.56,7.98,.13,dark,mat);
        inset(53,32.12,15,.37,8.11,.1,metal,trim);
        break;
      case 'B7':
        shell(curved([[2,16],[2,28],[17,33],[48,32],[62,38],[78,38],[93,32],[83,16],[45,13]],4),
          16,paint,body,.88);
        shell(curved([[30,30],[56,36],[73,44],[88,44],[82,36],[53,31]],3),9,0xe1eef9,mat,.58);
        lathe(23,[[-3,0],[-3,6],[-1,7.1],[8,7.1],[8,0]],dark,mat);
        lathe(23,[[-3.5,0],[-3.5,4.6],[-3,5.12],[-3,0]],metal);
        seal(15.4,23,8,6.49,9);
        for(let i=0;i<3;i++) {
          const x=49+i*6, y=17+i*4;
          const tip=82+i*3.1;
          overlay([[x,y],[x+12,y+3],[tip,y+6.1],[tip-2,y+4.9],[tip-9,y+3.7],[x+8,y-1]],
            7.96,.46,i===1?metal:0xe8f2ff,mat);
        }
        plaque(37,24,8,27);
        inset(38,18.28,15,.72,8,.11,metal);
        crown(79,43.98,9,3,.5,light,glow,.73);
        stud(67,32,8,.64);stud(23,28.3,8,.72);
        for(let i=0;i<4;i++) inset(72+i*2.17,32.3,1,1.15,8,.17,edge,mat);
        break;
      case 'E5':
        shell(curved([[1,15],[0,27],[9,31],[50,31],[69,37],[91,34],[96,23],[88,13],[41,14]],4),
          16.4,paint,body,.84);
        shell([[53,29],[81,43],[100,43],[94,33],[85,26]],11,dark,mat,.79);
        shell([[71,36],[90,46],[102,46],[97,42],[79,37]],8.2,metal,trim,.4);
        lathe(23,[[-6,0],[-6,6.5],[4,6.5],[4,0]],edge,mat);
        lathe(23,[[-6.54,0],[-6.54,5.3],[-6,6.5],[-6,0]],metal);
        for(let i=0;i<6;i++) inset(20,17.33+i*2,24-i*1.76,.61,8.2,.24,metal);
        medallion(74,26,12.57,8.17,.51,ink,mat,48);
        medallion(74,26,11.11,8.68,.53,metal,trim,48);
        medallion(76,26,9.48,9.19,.36,handle,body,48);
        medallion(79,26,1.59,9.55,.12,light,glow,16);
        plaque(45,23.4,8.2,29);
        for(let i=0;i<12;i++){
          const a=i*Math.PI/6;
          medallion(76+7.75*Math.cos(a),26+7.75*Math.sin(a),.41,9.55,.12,ink,mat,8);
        }
        for(let i=0;i<4;i++)crown(82+i*4.1,42.96,2,7.6,.33,edge,trim);
        stripe(37,18,16,.65,0,8.2,metal);
        break;
      case 'H4':
        shell(curved([[0,20],[3,27],[20,31],[53,35],[74,34],[97,26],[92,18],[70,12],[22,15]],4),
          16,paint,body,.7);
        for(let i=0;i<3;i++) {
          const x=58+i*8,y=27-i*3;
          shell(curved([[x-14,y],[x-2,y+11],[x+20,y+16],[x+14,y+7],[x+4,y]],3),
            10.4+i*.69,i===1?metal:paint,i===1?trim:body,.61);
          overlay(curved([[x,y-7],[x+9,y+1],[x+26,y+5],[x+18,y-3],[x+3,y-8]],2),
            7.92+i*.28,.4,i===1?metal:0x4ba69e);
        }
        seal(19,23,8,7.28,6);
        plaque(42,23.1,8,28);
        stud(29,29.86,8,.72);stud(53,16.3,8,.72);
        inset(42,19.6,17,.52,8.03,.18,metal);
        for(let i=0;i<4;i++) stripe(23+i*5,27.1+i*.62,4,.58,1,8,metal);
        break;
      case 'K9':
        shell([[0,13],[0,35],[20,35],[20,31],[38,31],[41,35],[80,35],[93,26],[93,12]],17.2,paint,body,.8);
        shell([[5,14],[5,9],[30,6],[36,14]],15.4,metal,body,.68);
        slab(60,36,36,4,14,dark,mat,.44,.92);
        slab(63,39,24,3.18,12,metal,body,.39,.83);
        for(let i=0;i<5;i++) crown(55+i*4,40.56,2.32,8,.36,ink,mat);
        blades(4,15,8.6,3,5,17,.2);
        plaque(46,23,8.6,33);
        for(let i=0;i<4;i++) stripe(61+i*4.6,14,2.83,14,8,8.6,metal,body);
        overlay([[19,14],[25,28],[28,28],[22,14]],8.6,.27,metal);
        inset(43,16,20,.95,8.6,.1,light,glow);
        slab(0,23,3,14,12,dark,mat,.35,1);
        enamel(92.84,19.3,12.46,10.86,metal);
        stud(86,24.8,8.6,.86);stud(21,17,8.88,.74);
        inset(43,29,29,1.84,8.59,.22,ink,mat);
        for(let i=0;i<8;i++)inset(31+i*3.36,29,2.1,.67,8.8,.12,edge,trim);
        crown(10,34.96,14,10,.29,edge,mat,.9);
        for(let i=0;i<4;i++)crown(5+i*3.26,35.21,1.52,7,.24,ink,mat);
        for(let i=0;i<3;i++) slab(-1.6,19+i*4,.55,2.25,7.6,metal,body);
        break;
    }
  }
  function longSeries() {
    const [x,length,angle] = {
      V2:[87,19,6],P6:[81,21,5],T8:[82,20,7],N5:[87,18,8],Z7:[90,20,4]
    }[code];
    grip(x,2,10,length,angle,7.3);
    shell([[22,11],[38,1],[57,1],[67,-2],[92,-1],[102,4],[121,7],[118,12]],8.64,dark,mat,.62);
    shell(curved([[x-13,3],[x-11,-5],[x+2,-5],[x+2,-3],[x-9,-3],[x-10,3]],1),4.68,edge,mat,.25);
    inset(79,1.69,14,1.69,4.32,.39,edge,mat);
    inset(76,1.69,6,.81,4.71,.13,light,glow);
    switch(code) {
      case 'V2':
        shell([[8,8],[16,14],[57,14],[65,18],[91,18],[111,12],[143,14],[146,8],[134,6],
          [107,6],[89,3],[51,5],[14,5]],10,paint,body,.54);
        shell([[104,7],[130,-3],[146,-4],[146,10],[142,10],[140,0],[132,0],[111,10]],8,metal,body,.45);
        shell([[57,6],[60,-5],[54,-16],[66,-18],[72,-6],[71,4]],8,paint,body,.45);
        slab(145,4,5,22,11,dark,mat,.52,1);
        lathe(10,[[0,0],[0,3.2],[8,3.2],[14,2.63],[14,0]],dark,mat);
        for(let i=0;i<4;i++) stripe(17+i*5,6,2.21,7,6,5,metal,body);
        for(let i=0;i<3;i++) stripe(57+i*2.94,-14,1.45,7,3,4,metal,body);
        shell([[60,15],[65,21],[75,25],[92,25],[90,16]],7.67,dark,mat,.43);
        inset(81,21.1,15.8,3.47,3.82,.39,metal,body,.12,.76);
        plaque(77,11,5,32);
        stripe(100,8,17,.71,5,5,metal);
        seal(48,10,5,3.84,6);
        inset(29,12.99,26,.59,5.12,.11,steel,trim);
        for(let i=0;i<4;i++) crown(72+i*5.2,24.99,3.2,5.1,.39,edge,mat);
        inset(128,9.64,20,2.84,5,.31,handle,mat,.12,.65);
        for(let i=0;i<6;i++) stripe(120+i*2.75,8.74,1.47,1.75,1.13,5.31,metal);
        stud(101,9.74,5);
        stud(137,-1.28,4,.65);
        for(let i=0;i<7;i++) slab(147.55,10.5-i*2.1,.83,.78,8.82,edge,mat);
        lathe(10,[[2,3.2],[2,3.47],[5,3.47],[5,3.2]],metal);
        break;
      case 'P6':
        shell([[16,6],[16,15],[44,15],[48,19],[67,19],[70,16],[102,16],[109,10],
          [137,12],[146,18],[151,15],[151,-5],[140,-5],[125,4],[95,3],[60,4]],10,paint,body,.68);
        shell([[36,14],[46,25],[53,21],[63,28],[72,19],[93,18],[104,14]],8,handle,mat,.4);
        shell([[123,11],[132,16],[144,18],[141,9]],11,metal,body,.52);
        shell([[47,5],[48,-16],[62,-16],[62,4]],8.15,handle,pad,.52);
        slab(55,-15,16,4,9.56,metal,body,.46,.79);
        slab(151,6,4,24,11,edge,mat,.35,.92);
        lathe(10,[[-9,0],[-9,3.4],[1,3.4],[3,2.42],[23,2.42],[23,0]],dark,mat);
        for(let i=0;i<4;i++) slab(-7+i*2.33,10,1,7,7,metal,body,.17,.7);
        blades(18,7,5,6,3.61,6.7,2.6);
        overlay([[95,5],[101,14],[113,5],[103,9]],5,.32,metal);
        inset(137,5,13,1,5,.23,metal);
        plaque(75,10.58,5,33);
        stud(118,8,5);
        for (let i=0;i<5;i++) inset(54.98,1-i*3,10,1.47,4.07,.32,edge,mat,.12,.36);
        slab(57,19.04,7,.78,10.6,edge,mat,.23,.24);
        for(let i=0;i<3;i++) stripe(128+i*4,10.78,1.8,2.66,2.1,5.5,steel);
        inset(124,5.74,6,.93,5,.21,light,glow);
        stud(51,10.28,5);
        stud(143,2,5);
        for(let i=0;i<7;i++) slab(153,13.42-i*2.5,.91,1.29,8.57,handle,mat);
        for(let i=0;i<5;i++) crown(75+i*4.51,15.95,2.99,7,.65,handle,mat,.41);
        break;
      case 'T8':
        shell(curved([[9,5],[13,15],[46,21],[78,21],[107,13],[143,14],[148,11],[148,-4],
          [127,-4],[114,3],[78,2],[49,4],[21,3]],5),11.56,paint,body,.85);
        shell(curved([[51,4],[53,-7],[45,-17],[61,-20],[68,-7],[66,4]],2),8.64,handle,pad,.65);
        slab(145,5,6,23,12,metal,mat,.64,1.7);
        lathe(10,[[0,0],[0,4],[11,5],[17,5],[17,0]],edge,mat);
        for(let i=0;i<6;i++) {
          const x=17+i*5.78;
          overlay([[x,15+i*.6],[x+4,15+i*.6],[x+11,5]],5.76,.26,metal,mat);
        }
        for(let i=0;i<6;i++) {
          const x=108+i*5.4;
          overlay([[x,12],[x+4,12],[x+8,4]],5.77,.27,metal,mat);
        }
        for(let i=0;i<6;i++) crown(51+i*4.87,20.95,3.63,8,.5,metal,mat);
        plaque(75,11.5,5.78,32);
        seal(98,9.5,5.77,4.36,6);
        for(let i=0;i<3;i++) stripe(50+i*3.81,-14,2.1,11,4,4.32,0xb77625,mat);
        shell([[45,-16],[60,-20],[60,-17],[47,-14]],9.68,paint,body,.42);
        inset(37,5.5,26,1.05,5.78,.31,metal,mat);
        for(let i=0;i<4;i++) lathe(10,[[2*i+1,3.9],[2*i+1,4.85],[2*i+2,4.85],[2*i+2,4]],metal);
        inset(78,6.5,17,.68,5.78,.21,light,glow);
        stud(61,17,5.78);
        stud(138,1.1,5.78);
        for(let i=0;i<7;i++) slab(148,13-i*2.91,1,1.45,9.28,dark,mat);
        break;
      case 'N5':
        shell(curved([[5,5],[16,14],[35,17],[54,14],[88,19],[109,11],[132,16],[147,14],
          [141,-4],[126,2],[102,6],[84,3],[41,5],[22,3]],4),10,paint,body,.71);
        shell(curved([[54,6],[54,-4],[47,-12],[60,-16],[67,-3],[64,9]],2),8.5,handle,pad,.61);
        shell(curved([[57,14],[76,25],[97,22],[111,10],[93,14],[78,19]],2),7.7,metal,mat,.45);
        shell([[139,-6],[143,-7],[150,15],[145,15]],11,dark,mat,.35);
        for(let i=0;i<7;i++)slab(143.79+i*.86,-4.02+i*2.69,1.32,1.16,8.2,edge,mat,.18,.24);
        lathe(9,[[-4,0],[-4,3.56],[10,3.56],[21,2.88],[21,0]],metal);
        for(let i=0;i<3;i++) {
          const y=6+i*2.5;
          overlay(curved([[15,y],[32,y+3],[50,y],[57,y+1],[51,y-1.69],[33,y+1.26]],3),
            4.98,.23,i===1?light:metal,i===1?glow:trim);
        }
        badge(76,10.58,5.02,30);
        overlay([[95,7],[124,10],[141,12],[122,7]],4.99,.29,metal);
        seal(132,7.1,5.27,3.79);
        shell([[48,-9],[60,-13],[60,-16],[46,-13]],9,paint,body,.43);
        for(let i=0;i<4;i++) stripe(51.17+i*2.94,-10-i*.61,1.4,9,4.45,4.25,metal);
        inset(76,6.43,26,.68,4.99,.19,metal);
        for(let i=0;i<5;i++) stripe(95+i*2.8,9.38,1.4,1.67,.73,5,light,glow);
        for(let i=0;i<4;i++) {
          const u=-2.2+i*2.5;
          lathe(9,[[u,3.5],[u,3.86],[u+1.24,3.86],[u+1.24,3.5]],handle,mat);
        }
        stud(59,9,5);
        stud(112,7,5.28);
        break;
      case 'Z7':
        shell([[18,6],[20,12],[55,12],[59,16],[96,16],[109,10],[153,12],[157,8],[157,-5],
          [136,-5],[122,4],[104,4],[90,3],[43,5]],9.12,paint,body,.48);
        shell([[58,6],[54,-12],[63,-15],[71,6]],7,dark,mat,.42);
        shell([[119,10],[134,16],[155,16],[150,9]],10,handle,pad,.43);
        slab(157,5,4,21,10,edge,mat,.47,1.5);
        lathe(9,[[-15,0],[-15,3],[-2,3],[-1,1.99],[23,1.99],[23,0]],dark,mat);
        for(let i=0;i<3;i++) {
          const x=-12+i*3.4;
          lathe(9,[[x,3],[x,3.35],[x+1.66,3.35],[x+1.66,3]],metal);
        }
        for(let i=0;i<7;i++) slab(22+i*5.78,9.5,4.46,10,9.77,i%2 ? handle : paint,body,.39,.77);
        shell([[63,14],[67,23],[89,23],[95,14]],6,dark,mat,.43);
        lathe(23,[[57,0],[57,4.2],[63,4.2],[66,3],[86,3],[89,4],[98,4],[98,0]],paint,body);
        lathe(23,[[98,0],[98,3.55],[99,3],[99,0]],metal);
        for(let i=0;i<2;i++) {
          const x=68+i*13;
          lathe(23,[[x,3],[x,3.4],[x+1.69,3.4],[x+1.69,3]],metal);
        }
        badge(79,10,4.59,30);
        inset(79,6.76,21,.62,4.56,.21,metal);
        for(let i=0;i<4;i++) stripe(55.6+i*2.1,-11,1,11,4.39,3.5,handle,mat);
        shell([[53,-11],[64,-14],[63,-16],[53,-13]],8.3,metal,trim,.29);
        for(let i=0;i<7;i++) inset(22+i*5.78,9.5,1.06,6,4.86,.3,metal,trim,.12,.32);
        for(let i=0;i<5;i++) stripe(130+i*4,11.1,2,3,1.2,5,metal);
        for(let i=0;i<7;i++) slab(159,12-i*2.27,.84,1.25,8.15,handle,mat);
        stud(98,8,4.56);
        for(const [x,y,r] of [[107,8,2.56],[116,6.68,1.34],[131,7,2.56],[142,4,4.51]]) {
          overlay([[x-r,y],[x-.21*r,y+r*.21],[x,y+r],[x+.21*r,y+r*.21],[x+r,y],
            [x+.21*r,y-r*.21],[x,y-r],[x-.21*r,y-r*.21]],4.55,.21,metal);
        }
        break;
    }
  }
  function luminousSeries() {
    const [x,w,h,lean] = {
      F3:[65,23,38,13],U8:[51,21,36,7],O6:[62,20,44,10],
      Y9:[62,19,41,15],X1:[56,24,38,9]
    }[code];
    grip(x,9,w,h,lean,14);
    function orb(x,y,z,r,col,m=body) {
      const g=new T.SphereGeometry(r,28,16);
      append(g.translate(x,y,z),col,m);
    }
    function ring(x,y,r,tube,col,m=trim,tilt=0) {
      const g=new T.TorusGeometry(r,tube,10,48);
      append(g.rotateY(Math.PI/2).rotateZ(tilt).translate(x,y,0),col,m);
    }
    switch(code) {
      case 'F3':
        lathe(23,[[0,0],[0,5],[8,9.4],[49,17.5],[74,17.5],[86,13],[111,3],[111,0]],paint,body);
        lathe(23,[[31,0],[31,14.51],[41,17],[56,18],[56,0]],metal);
        for (const [x,r] of [[10,10],[15,11],[20,12],[89,12],[94,10],[99,8]]) ring(x,23,r,.88,light,glow);
        slab(67,10.5,42,11,32,handle,mat,.66,3.25);
        for(const z of [-1,1]) {
          shell(curved([[50,21],[63,31],[84,34],[116,39],[89,25],[60,20]],3),5.2,metal,body,.71,z*15.54);
          shell([[65,24],[83,29],[107,34],[86,27]],1.39,light,glow,.27,z*18.06);
        }
        seal(50,23,18.07,7.8);
        plaque(67,10.5,16.03,24);
        break;
      case 'U8':
        orb(56,24,0,22.35,paint);
        orb(79,26,0,12.36,handle,body);
        lathe(24,[[3,0],[3,9],[9,11],[28,11],[37,15],[50,16],[50,0]],handle,body);
        ring(7,24,10.77,2.5,metal,body);
        ring(26,24,11.5,2.12,paint,body);
        for(const s of [-1,1]) {
          orb(52,26,s*19.5,7.64,metal);
          orb(52,26,s*23.5,4.9,handle,trim);
          orb(64,32,s*18.66,3.25,light,glow);
          orb(67,20,s*18.4,2.66,metal);
          orb(37,24,s*14.68,3.68,paint,body);
        }
        slab(61,9.21,27.51,9,40,metal,mat,1.35,3);
        plaque(61,9.2,20.01,22);
        break;
      case 'O6':
        lathe(24,[[2,0],[2,6.55],[13,12],[56,12],[71,18],[95,13],[103,6],[103,0]],paint,body);
        ring(26,24,17.56,2.48,metal,trim,-.24);
        ring(41,24,21.43,1.47,light,glow,.17);
        ring(49,24,18.47,1.13,metal,trim,.17);
        ring(5,24,8.35,1.2,light,glow);
        for(const s of [-1,1]) shell(curved([[60,10],[60,36],[78,36],[92,25],[84,10]],5),
          6.9,handle,mat,.6,s*15.22);
        seal(73,25.6,18.66,10.51,16);
        slab(75,9.4,33,10,35,paint,body,1.2,4);
        plaque(75,8.51,17.52,24.6);
        break;
      case 'Y9':
        lathe(22,[[8,0],[8,9.55],[17,13],[69,14.45],[90,9],[97,5],[97,0]],paint,body);
        for (let i=0;i<7;i++) {
          const a=i*2*Math.PI/7;
          const outline = curved([[1,22],[8,14],[26,10],[52,11],[25,24],[3,26]],3);
          const g = new T.ExtrudeGeometry(new T.Shape(outline.map(([x,y])=>new T.Vector2(x,y))),{
            depth:6.4, bevelSize:1,bevelThickness:1,bevelSegments:3
          });
          append(g.translate(0,0,-3.2).rotateX(a).translate(0,22,0),i%2?paint:metal,body);
        }
        ring(46,22,15.3,2.12,metal,trim);
        ring(53,22,14.85,1.69,light,glow);
        shell(curved([[54,16],[58,32],[69,40],[102,45],[91,33],[103,23],[87,7],[64,4]],4),
          26,paint,body,.94);
        for(let i=0;i<3;i++) stripe(70+i*5,25,3,10,7,13.1,metal,body);
        plaque(76,14.5,13.03,24.66);
        break;
      case 'X1':
        lathe(23,[[0,0],[0,11],[12,14],[30,14],[49,17],[85,15],[96,9],[96,0]],paint,body,8);
        for (const x of [3,10,16,22]) {
          lathe(23,[[x,9],[x,15],[x+1,16],[x+3,16],[x+4,13]],x===16?light:metal,x===16?glow:trim,8);
        }
        shell([[28,12],[36,36],[47,43],[80,43],[92,32],[83,6],[51,5]],28.68,handle,mat,.65);
        for(const z of [-1,1]) {
          const g=new T.OctahedronGeometry(13,0);
          append(g.scale(1,.87,.57).translate(49,24,z*14.1),metal,trim);
          const cut=new T.OctahedronGeometry(8.67,0);
          append(cut.scale(.65,.84,.58).translate(49,24,z*17.7),light,glow);
        }
        for(let i=0;i<3;i++) stripe(59+i*7,27,4,12,7,14.33,metal);
        slab(71,14,28,9,30,paint,body,.56,1.67);
        plaque(71,14,15.03,24);
        for(let i=0;i<6;i++) stripe(31+i*1.82,11,.91,4,1.65,14.34,metal);
        for(let i=0;i<3;i++) stripe(57+i*7,24,4,.85,.8,14.34,light,glow);
        slab(84,28,3.66,13.69,30,metal,trim,.3,.56);
        for(let i=0;i<4;i++) inset(84,23.6+i*2.94,2.2,1.55,15,.24,ink,mat);
        seal(49,38.55,14.33,2.45,5);
        stud(54,9,14.34,.85);
        stud(78,8.52,14.34,.85);
        crown(63,42.95,28,16,.4,metal,trim,4);
        crown(63,43.35,18,6,.3,light,glow,2.9);
        break;
    }
  }

  if (code === 'R1') ridge();
  else if (long) longSeries();
  else if (['A3','B7','E5','H4','K9'].includes(code)) shortSeries();
  else if (luminous && code!=='L0') luminousSeries();
  else if (code === 'L0') lumen();
  else compact();

  for (const [material, data] of batches) {
    const geometry = new T.BufferGeometry();
    for (const [key, values] of Object.entries(data))
      geometry.setAttribute(key, new T.Float32BufferAttribute(values, key === 'uv' ? 2 : 3));
    const mesh = new T.Mesh(geometry, material);
    mesh.name = material.name;
    root.add(mesh);
  }
  const bounds = new T.Box3().setFromObject(root);
  const center = bounds.getCenter(new T.Vector3());
  const scale = 1 / (bounds.max.x - bounds.min.x);
  // Secondary contact belongs only to the longer silhouettes.
  const support = {
    R1:[31,3,5.6], V2:[30,4,5.15], P6:[32,4.5,5.4],
    T8:[31,3.5,5.95], N5:[33,4,5.3], Z7:[34,4.6,5.05]
  }[code];
  const at = (x,y) => [(x-center.x)*scale,(y-center.y)*scale,-center.z*scale];
  root.userData.carry = {
    origin:at(fit.x,fit.top), width:fit.width*scale, depth:fit.halfDepth*scale,
    lean:fit.lean*scale, height:fit.height*scale,
    support:support && {origin:at(support[0],support[1]), depth:support[2]*scale}
  };
  for (const mesh of root.children) {
    mesh.geometry.translate(-center.x,-center.y,-center.z).scale(scale,scale,scale);
    mesh.geometry.computeBoundingSphere();
  }
  plateFinish(root,[body,trim,mat],code.charCodeAt(0)*17+code.charCodeAt(1));
  return root;
}
