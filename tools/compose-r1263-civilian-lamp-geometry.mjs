// R1263 actual modern ordinary civilian vehicle leaf; source-only. No runtime activation.
import{createHash}from'node:crypto';
import{gunzipSync}from'node:zlib';
const H=x=>createHash('sha256').update(x).digest('hex'),ck=(a,m)=>{if(!a)throw Error(m)};
export const vehicleLampGeometryProof=Object.freeze({
  "original": "4b4ea26b8a2093bd2cddd7c424488cdd6379b962e867dda0fbc943f1f5daa1ce",
  "candidate": "9b5952470a5ede566bd0207e3e8e0cd8bc0ec6359a5a4eae3c5f7b39c09016d1",
  "originalLen": 32000,
  "candidateLen": 35042,
  "edits": [
    {
      "start": 26015,
      "end": 26093,
      "before": "5b81646316d9e1837706b79a052e841c35a17d9f57cd46edf70a1af00bb6a4dd",
      "after": "0ca1763c154c3880c1869872244cf1de5bf17707c82d1e84765f80ed2d35f629"
    },
    {
      "start": 25632,
      "end": 25693,
      "before": "3dbdb0cd0f92294b94b5541a1b66df521d9f3357f09160492fcd584268a109b2",
      "after": "4190693e7d994b979dd2250173861c63696335fd909e5ca70f51140957480265"
    },
    {
      "start": 25571,
      "end": 25631,
      "before": "f2a5ef89ab45d5f2be81043bf9d6f2a81e9cff73e1772fc81d28c796604f2c78",
      "after": "04c02edd6d67bf3ca274e647fc13531424fec353f4b087683f735f1e73b8fe18"
    },
    {
      "start": 10991,
      "end": 11054,
      "before": "5d20c952ddfa7b8e11a092c516b9d39932501c7cad0b8c04ebc4d8dc9b9c0bd3",
      "after": "d00bed94a195010db1f3aeb423670d2a62bba9b5d30217fd920935966914021c"
    },
    {
      "start": 6510,
      "end": 8426,
      "before": "583cc773ea2689be89d8523c59875602707f2775d78a993ed1c7214c08dca6b8",
      "after": "c34fe484773f6fee4b142981ebe2b85d04ff77e021b7ef539518539dee5f0449"
    }
  ]
});
const pairs=[
  [
    "function carLampLens(w,h){\n // The bright lens fits in the existing outer lamp seat [8,w-3]. A\n // narrow microcar (half-width 15) previously had from===to===9, so\n // the visible light vanished while its cone still had a 3-unit mouth.\n const seatWidth=Math.max(0,w-11),inset=Math.min(1,seatWidth/4),from=8+inset;\n const to=Math.max(from,Math.min(w-3-inset,Math.max(w-6,from+Math.min(2.5,seatWidth/2)))),bottom=h-6,top=h-3;\n return {from,to,bottom,top,v:(from+to)/2,z:(bottom+top)/2}\n}\nfunction endLampStrip(glass){return {from:glass-6,to:glass-1,v:glass-3.5,z:15}}\nfunction lights(ctx,p,x,w,h,front,brake,movement){\n const {face,stroke}=p;\n const rect=(l,r,b,t,k,e=ink)=>face([[x,l,b],[x,r,b],[x,r,t],[x,l,t]],k,e,.65);\n rect(-w+3,w-3,5,8,'#5c6864');\n rect(-7,7,8,h-2,front?'#243739':'#866653');\n for(let y=9;y<h-1;y+=2)stroke([[x,-6,y],[x,6,y]],'#98a49a',.7);\n rect(-4,4,6,9,ivory);\n for(const d of [-1,1]){\n  const powered=movement.beam==='low'||movement.beam==='high';\n  rect(d*8,d*(w-3),h-8,h-2,front?(movement.beam==='off'?'#ccc7ac':'#ffefab'):brake?'#ff432b':powered?'#ff4e39':'#b94033');\n  const lens=carLampLens(w,h);\n  rect(d*lens.from,d*lens.to,lens.bottom,lens.top,front?(powered||movement.beam===undefined?'#ffffeb':'#e5e0ca'):brake?'#ffbb5b':powered?'#ff987c':'#fd8451',null);\n  if(!front&&movement.reversing){\n   const [u,v]=p.P(x,d*(4+Math.min(7,w-3))/2,h-5);\n   const glow=ctx.createRadialGradient(u,v,0,u,v,8);\n   glow.addColorStop(0,'#ffffffe0');glow.addColorStop(1,'#eff8ff00');\n   ctx.fillStyle=glow;ctx.fillRect(u-8,v-8,16,16);\n   rect(d*4,d*Math.min(7,w-3),h-7,h-3,'#fff',null);\n  }\n  if((brake||powered)&&!front){\n   const [u,v]=p.P(x,d*lens.v,lens.z);\n   const reach=brake?10:7,glow=ctx.createRadialGradient(u,v,0,u,v,reach);\n   glow.addColorStop(0,brake?'#ff661cb0':'#ff573c90');glow.addColorStop(1,'#fe503000');\n   ctx.fillStyle=glow;ctx.fillRect(u-reach,v-reach,reach*2,reach*2)\n  }\n }\n}\n",
    "function carLampLens(w,h){\n // The bright lens fits in the existing outer lamp seat [8,w-3]. A\n // narrow microcar (half-width 15) previously had from===to===9, so\n // the visible light vanished while its cone still had a 3-unit mouth.\n const seatWidth=Math.max(0,w-11),inset=Math.min(1,seatWidth/4),from=8+inset;\n const to=Math.max(from,Math.min(w-3-inset,Math.max(w-6,from+Math.min(2.5,seatWidth/2)))),bottom=h-6,top=h-3;\n return {from,to,bottom,top,v:(from+to)/2,z:(bottom+top)/2}\n}\nfunction endLampStrip(glass){return {from:glass-6,to:glass-1,v:glass-3.5,z:15}}\nfunction lights(ctx,p,x,w,h,front,brake,movement){\n const {face,stroke}=p;\n const rect=(l,r,b,t,k,e=ink)=>face([[x,l,b],[x,r,b],[x,r,t],[x,l,t]],k,e,.65);\n rect(-w+3,w-3,5,8,'#5c6864');\n rect(-7,7,8,h-2,front?'#243739':'#866653');\n for(let y=9;y<h-1;y+=2)stroke([[x,-6,y],[x,6,y]],'#98a49a',.7);\n rect(-4,4,6,9,ivory);\n for(const d of [-1,1]){\n  const powered=movement.beam==='low'||movement.beam==='high';\n  rect(d*8,d*(w-3),h-8,h-2,front?(movement.beam==='off'?'#ccc7ac':'#ffefab'):brake?'#ff432b':powered?'#ff4e39':'#b94033');\n  const lens=carLampLens(w,h);\n  rect(d*lens.from,d*lens.to,lens.bottom,lens.top,front?(powered||movement.beam===undefined?'#ffffeb':'#e5e0ca'):brake?'#ffbb5b':powered?'#ff987c':'#fd8451',null);\n  if(!front&&movement.reversing){\n   const [u,v]=p.P(x,d*(4+Math.min(7,w-3))/2,h-5);\n   const glow=ctx.createRadialGradient(u,v,0,u,v,8);\n   glow.addColorStop(0,'#ffffffe0');glow.addColorStop(1,'#eff8ff00');\n   ctx.fillStyle=glow;ctx.fillRect(u-8,v-8,16,16);\n   rect(d*4,d*Math.min(7,w-3),h-7,h-3,'#fff',null);\n  }\n  if((brake||powered)&&!front){\n   const [u,v]=p.P(x,d*lens.v,lens.z);\n   const reach=brake?10:7,glow=ctx.createRadialGradient(u,v,0,u,v,reach);\n   glow.addColorStop(0,brake?'#ff661cb0':'#ff573c90');glow.addColorStop(1,'#fe503000');\n   ctx.fillStyle=glow;ctx.fillRect(u-reach,v-reach,reach*2,reach*2)\n  }\n }\n}\nfunction civilianLampStyle(style){\n const group=catalog[style]?.group;\n return (['compact','sedan','suv','wagon','van','truck'].includes(style)||Number.isInteger(group)&&group>=1&&group<=12)&&!vehicleIllustration(style);\n}\n// Original sill/lower/belt real end-face coordinates. Lamps follow each\n// sloping cap, not a rectangular plane at the maximum body length.\nfunction carLampCap(l,w,h,z){\n const low=h-4,upper=z>low;\n const t=upper?(z-low)/(h-low):(z-5)/(low-5);\n return {u:upper?l-t:l-2+2*t,v:upper?w-4-2*t:w-5+t};\n}\nfunction civilianCarLampLens(w,h){\n // The bright lens fits in the existing outer lamp seat [8,w-3]. A\n // narrow microcar (half-width 15) previously had from===to===9, so\n // the visible light vanished while its cone still had a 3-unit mouth.\n const seatWidth=Math.max(0,w-13),inset=Math.min(1,seatWidth/4),from=8+inset;\n const to=Math.max(from,Math.min(w-5-inset,Math.max(w-6,from+Math.min(2.5,seatWidth/2)))),bottom=h-6,top=h-3;\n return {from,to,bottom,top,v:(from+to)/2,z:(bottom+top)/2}\n}\nfunction civilianLights(ctx,p,x,w,h,front,brake,movement){\n const {face,stroke}=p;\n const rect=(l,r,b,t,k,e=ink)=>face([[x,l,b],[x,r,b],[x,r,t],[x,l,t]],k,e,.65);\n const lampPoint=(v,z)=>{const cap=carLampCap(Math.abs(x),w,h,z);return [Math.sign(x)*cap.u,Math.max(-cap.v,Math.min(cap.v,v)),z]};\n const lamp=(l,r,b,t,k,e=ink)=>{\n  const zs=b<h-4&&t>h-4?[b,h-4,t]:[b,t];\n  for(let i=1;i<zs.length;i++)face([lampPoint(l,zs[i-1]),lampPoint(r,zs[i-1]),lampPoint(r,zs[i]),lampPoint(l,zs[i])],k,null);\n  if(e)stroke([...zs.map(z=>lampPoint(l,z)),...zs.slice().reverse().map(z=>lampPoint(r,z)),lampPoint(l,b)],e,.65)\n };\n rect(-w+3,w-3,5,8,'#5c6864');\n rect(-7,7,8,h-2,front?'#243739':'#866653');\n for(let y=9;y<h-1;y+=2)stroke([[x,-6,y],[x,6,y]],'#98a49a',.7);\n rect(-4,4,6,9,ivory);\n for(const d of [-1,1]){\n  const powered=movement.beam==='low'||movement.beam==='high';\n  lamp(d*8,d*(w-5),h-8,h-2,front?(movement.beam==='off'?'#ccc7ac':'#ffefab'):brake?'#ff432b':powered?'#ff4e39':'#b94033');\n  const lens=civilianCarLampLens(w,h);\n  lamp(d*lens.from,d*lens.to,lens.bottom,lens.top,front?(powered||movement.beam===undefined?'#ffffeb':'#e5e0ca'):brake?'#ffbb5b':powered?'#ff987c':'#fd8451',null);\n  if(!front&&movement.reversing){\n   const [u,v]=p.P(...lampPoint(d*(4+Math.min(7,w-3))/2,h-5));\n   const glow=ctx.createRadialGradient(u,v,0,u,v,8);\n   glow.addColorStop(0,'#ffffffe0');glow.addColorStop(1,'#eff8ff00');\n   ctx.fillStyle=glow;ctx.fillRect(u-8,v-8,16,16);\n   lamp(d*4,d*Math.min(7,w-3),h-7,h-3,'#fff',null);\n  }\n  if((brake||powered)&&!front){\n   const [u,v]=p.P(...lampPoint(d*lens.v,lens.z));\n   const reach=brake?10:7,glow=ctx.createRadialGradient(u,v,0,u,v,reach);\n   glow.addColorStop(0,brake?'#ff661cb0':'#ff573c90');glow.addColorStop(1,'#fe503000');\n   ctx.fillStyle=glow;ctx.fillRect(u-reach,v-reach,reach*2,reach*2)\n  }\n }\n}\n"
  ],
  [
    "if(visibleEnd>.04)lights(ctx,p,end*l,w,h,end>0,brake,movement);",
    "if(visibleEnd>.04)(civilianLampStyle(style)?civilianLights:lights)(ctx,p,end*l,w,h,end>0,brake,movement);"
  ],
  [
    "const lens=coach?endLampStrip(width-6):carLampLens(width,h);",
    "const civil=!coach&&civilianLampStyle(style);\n const lens=coach?endLampStrip(width-6):civil?civilianCarLampLens(width,h):carLampLens(width,h);"
  ],
  [
    " const mouth=Math.min(1.5,Math.max(0,(lens.to-lens.from)/2));",
    " const mouth=Math.min(1.5,Math.max(0,(lens.to-lens.from)/2));\n const lensU=civil?carLampCap(length,width,h,lens.z).u:length;"
  ],
  [
    "const px=length*ca-v*sa,py=((length*sa+v*ca)*bodyPitch-lens.z*rise)/roadPitch;",
    "const px=lensU*ca-v*sa,py=((lensU*sa+v*ca)*bodyPitch-lens.z*rise)/roadPitch;"
  ]
];
export function stageR1263CivilianLampGeometry(raw){
 const p=vehicleLampGeometryProof;ck(typeof raw==='string'&&raw.length===p.originalLen&&H(raw)===p.original,'exact original modern vehicle leaf');
 const edits=[];for(const [old,replacement]of pairs){const start=raw.indexOf(old);ck(start>=0&&raw.lastIndexOf(old)===start,'unique original geometry source span');edits.push({start,end:start+old.length,old,replacement})}
 edits.sort((a,b)=>b.start-a.start);ck(edits.length===p.edits.length,'all spans');
 let source=raw;for(let i=0;i<edits.length;i++){const e=edits[i],x=p.edits[i];ck(e.start===x.start&&e.end===x.end&&H(e.old)===x.before&&H(e.replacement)===x.after,'exact span pin');source=source.slice(0,e.start)+e.replacement+source.slice(e.end)}
 let inverse=source;for(const e of edits.slice().reverse()){ck(inverse.slice(e.start,e.start+e.replacement.length)===e.replacement,'inverse span');inverse=inverse.slice(0,e.start)+e.old+inverse.slice(e.start+e.replacement.length)}ck(inverse===raw&&source.length===p.candidateLen&&H(source)===p.candidate,'exact inverse and expected candidate');
 return {source,edits,proof:p};
}
export function originalR1263VehicleSlot(entry,name){const k=JSON.stringify('/'+name)+':"',i=entry.indexOf(k);ck(i>=0&&entry.lastIndexOf(k)===i,'exact asset');const start=i+k.length,end=entry.indexOf('"',start);return {start,end,encoded:entry.slice(start,end),raw:gunzipSync(Buffer.from(entry.slice(start,end),'base64')).toString()}}
