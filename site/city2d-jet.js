// 凌云 07 · original flight sprite. Local X is forward, Z is up.
// Build the shells once, then project and shade their panels at any heading.
const sprites=new Map();
const steel='#587487',ice='#c7e1e4',ink='#1c394d',orange='#ff9951';
const faces=[];
function panel(color,points){
 faces.push({color,points})
}
function shell(sections,colors,target=faces){
 const rings=sections.map(([x,y,z,w,h])=>Array.from({length:12},(_,i)=>{
  const a=i*Math.PI/6;return [x,y+Math.sin(a)*w,z+Math.cos(a)*h]
 }));
 for(let k=1;k<rings.length;k++)for(let i=0;i<12;i++){
  const j=(i+1)%12,a=rings[k-1],b=rings[k];
  target.push({color:colors[Math.min(i,11-i)],points:[a[i],a[j],b[j],b[i]]})
 }
}
const alloy=['#e6f4eb','#b9d3d9','#86a6b7','#55778c','#385769','#254157'];
const blue=['#8daebe','#678ba2','#44637c','#324b62','#273d50','#1b3244'];
const glass=['#c6f8f5','#6ed6e2','#2e97bd','#1d5f88','#163b5a','#173447'];
const dark=['#72828b','#546475','#374358','#252f42','#1f2c40','#18232d'];
for(const s of [-1,1]){
 const side=(color,pts)=>panel(color,pts.map(([x,y,z])=>[x,y*s,z]));
 const wing=[[56,8,3],[22,26,3],[-47,90,1],[-69,89,1],[-61,49,2],[-78,13,4]];
 const tail=[[-66,12,4],[-100,47,2],[-116,46,2],[-103,16,4]];
 for(const shape of [wing,tail]){
  const bottom=shape.map(([x,y,z])=>[x,y,z-4]);
  side(ink,bottom);
  shape.forEach((p,i)=>{
   const j=(i+1)%shape.length;
   side(steel,[p,shape[j],bottom[j],bottom[i]])
  });
  side(s===1?'#7194aa':'#95b3c0',shape,true)
 }
 side('#aec9d0',[[34,18,4],[-49,88,2],[-58,88,2],[-7,32,4]]);
 side('#47687e',[[-8,29,4],[-60,70,2],[-58,46,3],[-72,22,4]]);
 side(ice,[[-38,80,2],[-68,80,2],[-69,87,2],[-45,87,2]]);
 side(orange,[[-45,86,3],[-68,86,3],[-69,90,3],[-47,90,3]]);
 side(steel,[[-89,38,3],[-115,44,3],[-112,37,3],[-77,23,5]]);
 side(orange,[[-100,43,4],[-115,43,4],[-116,46,4],[-100,47,4]]);
 for(let k=0;k<3;k++)side(ink,[[-10-k*5,24,5],[-17-k*5,31,5],[-20-k*5,31,5],[-13-k*5,24,5]]);
 const disc=(r,z)=>Array.from({length:24},(_,i)=>[-33+r*Math.cos(i*Math.PI/12),56+r*Math.sin(i*Math.PI/12),z]);
 side(ink,disc(8,4));side(ice,disc(6,4.2));side(orange,disc(4,4.4));
 shell([[-95,s*13,0,10,9],[-71,s*13,0,12,12],[-30,s*13,0,13,13],[11,s*13,0,11,10],[30,s*12,0,7,6]],blue);
 shell([[-109,s*13,0,8,7],[-104,s*13,0,10,9],[-96,s*13,0,10,9],[-94,s*13,0,10,9]],dark);
 for(const [radius,color,x] of [[8,ink,-109],[6,'#a36148',-109.2],[4,'#f7bb6b',-109.4]]){
  side(color,Array.from({length:16},(_,i)=>[x,13+radius*Math.cos(i*Math.PI/8),radius*Math.sin(i*Math.PI/8)]))
 }
 side('#28455b',[[-53,14,9],[-94,22,46],[-108,22,46],[-94,14,8]]);
 side('#688ea4',[[-56,14,10],[-93,21,42],[-105,21,42],[-88,15,12]]);
 side(orange,[[-88,21,40],[-105,21,40],[-108,22,46],[-94,22,46]]);
 side(ice,[[-78,19,31],[-103,20,35],[-101,19,30],[-82,18,26]]);
}
shell([[-98,0,0,2,3],[-69,0,1,17,12],[-34,0,2,21,14],[3,0,3,19,14],[44,0,4,13,12],[79,0,3,11,10],[92,0,2,9,8]],alloy);
shell([[92,0,2,9,8],[111,0,1,6,5],[135,0,-1,.2,.2]],blue);
shell([[84,0,2,11,10],[88,0,2,10,9]],Array(6).fill(orange));
shell([[2,0,15,2,1],[19,0,16,9,6],[41,0,16,10,10],[58,0,15,9,9],[78,0,12,2,1]],dark);
shell([[16,0,18,6,2],[34,0,19,9,7],[45,0,19,9,8],[57,0,18,8,7],[72,0,15,3,2]],glass);
shell([[46,0,19,9.6,8.4],[49,0,19,9.6,8.4]],dark);
panel('#f3ffff',[[24,-2,26],[43,-3,27.4],[40,-5,26],[28,-5,25]]);
// Fixed paint, including the aircraft number, is projected with the skin.
for(const [x,y,w,h] of [[-34,-7,4,14],[-24,-7,4,14],[-34,-7,14,3],[-34,4,14,3],[-15,-7,13,3],[-6,-7,4,14]]){
 panel(ink,[[x,y,17],[x+w,y,17],[x+w,y+h,17],[x,y+h,17]])
}
export function jet(c,heading,bank=0,compact=false){
 render(c,heading,bank,compact,faces,3)
}
function projection(heading,bank,compact){
 const co=Math.cos(heading),si=Math.sin(heading),cb=Math.cos(bank),sb=Math.sin(bank);
 const pitch=compact?.37:.6,vertical=Math.sqrt(1-pitch*pitch);
 return ([x,y,z])=>{
  const v=y*cb-z*sb,h=z*cb+y*sb,depth=x*si+v*co;
  return [x*co-v*si,pitch*depth-vertical*h,vertical*depth+pitch*h]
 };
}
function render(c,heading,bank,compact,mesh,model){
 const project=projection(heading,bank,compact);
 // Per-pixel depth avoids a far wing painting over the canopy during a
 // turn. Cache settled bearings and quantise only the short bank animation.
 const key=[model,heading.toFixed(4),Math.round(bank*32),compact].join('/');
 let sprite=sprites.get(key);
 if(!sprite){
  sprite=document.createElement('canvas');
  const width=sprite.width=560,height=sprite.height=420;
  const ctx=sprite.getContext('2d'),pixels=ctx.createImageData(width,height);
  const depth=new Float32Array(width*height).fill(-Infinity);
  function triangle([x,y,z],[u,v,w],[a,b,h],paint){
   const det=(v-b)*(x-a)+(a-u)*(y-b);
   if(Math.abs(det)<.001)return;
   const left=Math.max(0,Math.floor(Math.min(x,u,a))),right=Math.min(width-1,Math.ceil(Math.max(x,u,a)));
   const top=Math.max(0,Math.floor(Math.min(y,v,b))),bottom=Math.min(height-1,Math.ceil(Math.max(y,v,b)));
   for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
    const m=((v-b)*(i-a)+(a-u)*(j-b))/det,n=((b-y)*(i-a)+(x-a)*(j-b))/det;
    if(m<-.001||n<-.001||m+n>1.001)continue;
    const d=h+m*(z-h)+n*(w-h),k=j*width+i;
    if(d<=depth[k])continue;
    depth[k]=d;
    pixels.data[k*4]=paint>>16;pixels.data[k*4+1]=paint>>8&255;
    pixels.data[k*4+2]=paint&255;pixels.data[k*4+3]=255
   }
  }
  for(const face of mesh){
   const pts=face.points.map(p=>{
    const [x,y,z]=project(p);
    return [width/2+2*x,height/2+2*y,z]
   });
   const paint=parseInt(face.color.slice(1),16);
   for(let i=1;i<pts.length-1;i++)triangle(pts[0],pts[i],pts[i+1],paint)
  }
  ctx.putImageData(pixels,0,0);
  if(sprites.size>=24)sprites.delete(sprites.keys().next().value);
  sprites.set(key,sprite)
 }
 c.drawImage(sprite,82,-36,280,210)
}

// Continuous shell sections for the three rotorcraft. The high-visibility
// cabin, rescue stretcher fairings and long transport bay share a renderer.
function rotorcraft(model){
 const mesh=[],coat=[
  ['#fff0ac','#ffcb56','#e79125','#bd531e','#894332','#452f37'],
  ['#fff3dc','#ffb798','#e54831','#b42129','#792335','#432134'],
  ['#cad99b','#99ae7b','#6a8d65','#496447','#32493e','#1d3734']
 ][model];
 const body=(rows,paint)=>shell(rows,paint,mesh);
 const face=(color,...points)=>mesh.push({color,points});
 const long=model===2?16:0;
 body([[-128,0,17,0,0],[-123,0,16,4,4],[-92,0,12,6,5],[-48,0,6,9,9],[-25,0,4,14,13]],coat);
 body([[-59-long,0,5,0,0],[-44-long,0,5,14,14],[-32-long,0,2,23,20],
  [-18-long,0,0,26,25],[23,0,0,26,25],[48,0,-2,23,21],[65,0,-6,17,15],[74,0,-8,10,9],[78,0,-9,0,0]],coat);
 body([[19,0,7,20,12],[29,0,8,25,16],[45,0,6,23,16],[56,0,4,21,14],[68,0,0,15,10],[75,0,-4,7,4],[76,0,-5,0,0]],glass);
 body([[-44-long,0,17,0,0],[-35-long,0,19,15,9],[0,0,20,16,10],[19,0,17,7,7],[26,0,14,0,0]],model===1?alloy:coat);
 for(const s of [-1,1]){
  const panel=(color,...points)=>face(color,...points.map(([x,y,z])=>[x,s*y,z]));
  panel(ink,[-126,1,13],[-132,1,42],[-123,1,43],[-103,1,14]);
  panel(coat[1],[-129,1.2,37],[-130,1.2,41],[-123,1.2,41],[-120,1.2,37]);
  panel(coat[2],[-115,1,14],[-121,26,14],[-113,26,14],[-97,2,14]);
  panel('#f8efcb',[-121,23,14.5],[-121,26,14.5],[-113,26,14.5],[-111,23,14.5]);
  panel(ink,[25,26,-4],[26,26,8],[29,13,23],[25,12,24],[22,25,9],[22,26,-4]);
  panel(ink,[33,1,25],[57,1,20],[75,1,0],[65,1,11]);
  panel('#efffff',[39,13,20],[42,14,20],[58,13,14],[53,13,17]);
  panel('#ffedc3',[-29-long,25,-7],[24,26,-7],[24,25,-11],[-28-long,24,-11]);
  for(let x=4;x>=-18-long;x-=17){
   panel(ink,[x,27,-3],[x,27,11],[x+3,25,15],[x+14,25,15],[x+14,27,-3]);
   panel('#3283a4',[x+1,27.5,-1],[x+1,27.5,10],[x+4,25.5,13],[x+13,25.5,13],[x+13,27.5,-1]);
   panel('#97dcdd',[x+2,28,4],[x+2,28,10],[x+4,26,13],[x+12,26,13]);
   panel(ink,[x+9,27,-5],[x+14,27,-5],[x+14,27,-7],[x+9,27,-7])
  }
  for(let i=0;i<5;i++){
   const x=-32-long+4*i;
   panel(ink,[x,15,23],[x+2,15,23],[x+4,11,28],[x+2,11,28])
  }
  for(const x of [-24-long,33]){
   panel(ink,[x,16,-16],[x+4,16,-16],[x+9,27,-34],[x+4,27,-34]);
   panel('#8aa7aa',[x,17,-16],[x+1,17,-16],[x+6,28,-34],[x+4,28,-34])
  }
  body([[-47-long,s*27,-34,0,0],[-44-long,s*27,-34,2,2],[48,s*27,-34,2,2],[59,s*27,-29,1,2],[62,s*27,-26,0,0]],dark);
  if(model===1){
   body([[-40,s*26,-16,0,0],[-31,s*26,-16,6,6],[18,s*26,-16,6,6],[25,s*26,-16,0,0]],alloy);
   panel('#d83230',[-16,32.5,-14],[-5,32.5,-14],[-5,32.5,-18],[-16,32.5,-18]);
   panel('#d83230',[-12,32.5,-11],[-9,32.5,-11],[-9,32.5,-21],[-12,32.5,-21])
  }
  panel(ink,[-6,3,25],[1,3,25],[1,3,40],[-6,3,40])
 }
 body([[-13,0,39,0,0],[-7,0,39,8,3],[3,0,39,8,3],[8,0,39,0,0]],blue);
 return mesh
}
const helicopters=[0,1,2].map(rotorcraft);
export function helicopter(c,t,model,heading,bank,compact){
 const project=projection(heading,bank,compact);
 c.save();c.translate(0,Math.sin(t*.003)*1.6);
 const tail=()=>{
  c.save();
  const [x,y]=project([-120,-5,24]);
  c.translate(x+222,y+69);c.scale(Math.max(.17,Math.abs(Math.cos(heading))),1);
  c.rotate(-t*.029);c.fillStyle=ink;
  for(let i=0;i<3;i++){c.rotate(Math.PI*2/3);c.fillRect(-1.8,0,3.6,17);c.fillStyle=orange;c.fillRect(-1.8,14,3.6,3);c.fillStyle=ink}
  c.restore()
 };
 const far=Math.cos(heading)>0;
 if(far)tail();
 render(c,heading,bank,compact,helicopters[model],model);
 if(!far)tail();
 const [x,y]=project([-3,0,41]),[a,b]=project([97,0,41]),[u,v]=project([-3,100,41]);
 c.save();c.transform((a-x)/100,(b-y)/100,(u-x)/100,(v-y)/100,222+x,69+y);
 c.fillStyle='#a3dada28';c.beginPath();c.arc(0,0,118,0,Math.PI*2);c.fill();
 c.rotate(t*.015);
 for(let i=0;i<4;i++){
  c.rotate(Math.PI/2);
  for(const [alpha,theta] of [[.15,-.18],[.3,-.09],[.94,0]]){
   c.save();c.rotate(theta);c.globalAlpha=alpha;
   c.fillStyle=ink;c.fillRect(0,-3,116,6);c.fillStyle='#ffcd59';c.fillRect(105,-3,8,6);c.restore()
  }
 }
 c.fillStyle='#ffd37a';c.beginPath();c.arc(0,0,5,0,Math.PI*2);c.fill();
 c.restore();c.restore()
}
