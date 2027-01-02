// R1263 actual modern ordinary civilian vehicle leaf; source-only. No runtime activation.
import{createHash}from'node:crypto';
import{gunzipSync}from'node:zlib';
const H=x=>createHash('sha256').update(x).digest('hex'),ck=(a,m)=>{if(!a)throw Error(m)};
export const vehicleLampGeometryProof=Object.freeze({
  "original": "4b4ea26b8a2093bd2cddd7c424488cdd6379b962e867dda0fbc943f1f5daa1ce",
  "candidate": "bd4209229bb9e7c5dc82ad4cf215d4aaebb42f281304fffce7c0ab015cbba027",
  "originalLen": 32000,
  "candidateLen": 32835,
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
      "after": "992b5ef385abaaac2a419ac23542bda2975773b4208f7342ea561f54ad51efdd"
    },
    {
      "start": 8163,
      "end": 8185,
      "before": "30a5635fa5615ecf7d975f462484075275f802e0325c5f8be9be63e407394434",
      "after": "4c8ea0b002596adac6970d0ec61877209d0f45fc13779374d47ae3d60fe294e0"
    },
    {
      "start": 8063,
      "end": 8110,
      "before": "afcc145a8bf0186e31fd861182bb88a2d05022a2d300e628cc83eaa8785637d5",
      "after": "cdbe4764f2fedee0f4fb850403b74f004b1366d2597c68fffc70fec408068077"
    },
    {
      "start": 7850,
      "end": 7884,
      "before": "fd68b7014da53d68546676b92f544600216d3b5deda96e7923ff7d7676af35af",
      "after": "85f8e642e9eb12d269962424856c966f47310d8229af01f2d3dce66efdad871d"
    },
    {
      "start": 7639,
      "end": 7693,
      "before": "e69d1fe49b960b23685842f5683467d4782280df074c997f4c1b2df06ced1620",
      "after": "4a93dccf1ce3158ab825d7070f4a516c8d64d62c62ac30442d3cad42b2345f0d"
    },
    {
      "start": 7485,
      "end": 7516,
      "before": "41148df78ae7a7abe86df1d828619935d7a4bc1133f217fd50c087f97990aad8",
      "after": "737d5498525597741fe805307da050c23f2346093ce303417d444dbf84f85c1d"
    },
    {
      "start": 7151,
      "end": 7230,
      "before": "283daf4b4a613330f64b5216c2fc3569854ec745c47ae5b0951e0a999cc44af5",
      "after": "4a0b1e47daec4a74fabb1e250b09b5dd6615b1e5ed7d81a9cfbf873dce7dec89"
    },
    {
      "start": 6747,
      "end": 6933,
      "before": "508339c18805d831072c0b9f0206b979f50fbd31369b6fa40eec3cbd328542d3",
      "after": "dc879aa9839474cc293f3c1d9ce1a45379e4b713d88f646ace93d4b240aa1f5d"
    },
    {
      "start": 6510,
      "end": 6536,
      "before": "34190bdc209092ebd1c61d5b3da35565d9265237a528c8f5ebaa7ed34cd24440",
      "after": "6e2af116ffd452c04dc0b0e2ad730574dffe3287ac34d2e6b8c79daba0d1460d"
    }
  ]
});
const pairs=[
  [
    "function carLampLens(w,h){",
    "// Original sill/lower/belt real end-face coordinates. Lamps follow each\n// sloping cap, not a rectangular plane at the maximum body length.\nfunction carLampCap(l,w,h,z){\n const low=h-4,upper=z>low;\n const t=upper?(z-low)/(h-low):(z-5)/(low-5);\n return {u:upper?l-t:l-2+2*t,v:upper?w-4-2*t:w-5+t};\n}\nfunction carLampLens(w,h){"
  ],
  [
    "const seatWidth=Math.max(0,w-11),inset=Math.min(1,seatWidth/4),from=8+inset;\n const to=Math.max(from,Math.min(w-3-inset,Math.max(w-6,from+Math.min(2.5,seatWidth/2)))),bottom=h-6,top=h-3;",
    "const seatWidth=Math.max(0,w-13),inset=Math.min(1,seatWidth/4),from=8+inset;\n const to=Math.max(from,Math.min(w-5-inset,Math.max(w-6,from+Math.min(2.5,seatWidth/2)))),bottom=h-6,top=h-3;"
  ],
  [
    " const rect=(l,r,b,t,k,e=ink)=>face([[x,l,b],[x,r,b],[x,r,t],[x,l,t]],k,e,.65);",
    " const rect=(l,r,b,t,k,e=ink)=>face([[x,l,b],[x,r,b],[x,r,t],[x,l,t]],k,e,.65);\n const lampPoint=(v,z)=>{const cap=carLampCap(Math.abs(x),w,h,z);return [Math.sign(x)*cap.u,Math.max(-cap.v,Math.min(cap.v,v)),z]};\n const lamp=(l,r,b,t,k,e=ink)=>{\n  const zs=b<h-4&&t>h-4?[b,h-4,t]:[b,t];\n  for(let i=1;i<zs.length;i++)face([lampPoint(l,zs[i-1]),lampPoint(r,zs[i-1]),lampPoint(r,zs[i]),lampPoint(l,zs[i])],k,null);\n  if(e)stroke([...zs.map(z=>lampPoint(l,z)),...zs.slice().reverse().map(z=>lampPoint(r,z)),lampPoint(l,b)],e,.65)\n };"
  ],
  [
    "rect(d*8,d*(w-3),h-8,h-2,front?",
    "lamp(d*8,d*(w-5),h-8,h-2,front?"
  ],
  [
    "rect(d*lens.from,d*lens.to,lens.bottom,lens.top,front?",
    "lamp(d*lens.from,d*lens.to,lens.bottom,lens.top,front?"
  ],
  [
    "p.P(x,d*(4+Math.min(7,w-3))/2,h-5)",
    "p.P(...lampPoint(d*(4+Math.min(7,w-3))/2,h-5))"
  ],
  [
    "rect(d*4,d*Math.min(7,w-3),h-7,h-3,'#fff',null)",
    "lamp(d*4,d*Math.min(7,w-3),h-7,h-3,'#fff',null)"
  ],
  [
    "p.P(x,d*lens.v,lens.z)",
    "p.P(...lampPoint(d*lens.v,lens.z))"
  ],
  [
    " const mouth=Math.min(1.5,Math.max(0,(lens.to-lens.from)/2));",
    " const mouth=Math.min(1.5,Math.max(0,(lens.to-lens.from)/2));\n const lensU=coach?length:carLampCap(length,width,h,lens.z).u;"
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
