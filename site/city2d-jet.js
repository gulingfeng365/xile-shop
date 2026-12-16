// 凌云 07 · original flight sprite. Local X is forward, Z is up.
// Build the shells once, then project and shade their panels at any heading.
const sprites=new Map();
const steel='#587487',ice='#c7e1e4',ink='#1c394d',orange='#ff9951';
const faces=[];
function panel(color,points){
 faces.push({color,points})
}
function shell(sections,colors){
 const rings=sections.map(([x,y,z,w,h])=>Array.from({length:12},(_,i)=>{
  const a=i*Math.PI/6;return [x,y+Math.sin(a)*w,z+Math.cos(a)*h]
 }));
 for(let k=1;k<rings.length;k++)for(let i=0;i<12;i++){
  const j=(i+1)%12,a=rings[k-1],b=rings[k];
  panel(colors[Math.min(i,11-i)], [a[i],a[j],b[j],b[i]])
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
 const co=Math.cos(heading),si=Math.sin(heading),cb=Math.cos(bank),sb=Math.sin(bank);
 const pitch=compact?.37:.6,vertical=Math.sqrt(1-pitch*pitch);
 const project=([x,y,z])=>{
  const v=y*cb-z*sb,h=z*cb+y*sb,depth=x*si+v*co;
  return [x*co-v*si,pitch*depth-vertical*h,vertical*depth+pitch*h]
 };
 // Per-pixel depth avoids a far wing painting over the canopy during a
 // turn. Cache settled bearings and quantise only the short bank animation.
 const key=[heading.toFixed(4),Math.round(bank*32),compact].join('/');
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
  for(const face of faces){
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
