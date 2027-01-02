import {createHash} from 'node:crypto';
export const originalCitySHA="2238264fb4dcf09b27de2778c92b4022edaa3f172628b0ace668364ac77ba35b";
export const candidateCitySHA="2a0f0420f4eb3efd32aa0ca218a3863e29609783433bd416a6121431701637da";
export const labelEdits=[
  [
    "let formalVisualCount=0,formalAppendVisualCount=0;\n  for(const q of registeredScene){",
    "let formalVisualCount=0,formalAppendVisualCount=0;\n  const formalLabels=[];\n  for(const q of registeredScene){"
  ],
  [
    "formalVisualCount++;if(q.admissionRange==='append')formalAppendVisualCount++;\n   actors.push({x:q.x,y:q.y,draw:()=>{",
    "formalVisualCount++;if(q.admissionRange==='append')formalAppendVisualCount++;\n   const caption=q.waiting?'日程推演·等候':'日程推演·步行';\n   ctx.save();ctx.font='bold 10px sans-serif';const captionWidth=ctx.measureText(caption).width;ctx.restore();\n   const label={q,caption,visible:false,left:sx-(captionWidth/2+4)*scale,right:sx+(captionWidth/2+4)*scale,top:sy-61*scale,bottom:sy-43*scale};\n   formalLabels.push(label);\n   actors.push({x:q.x,y:q.y,draw:()=>{"
  ],
  [
    "ctx.save();ctx.translate(q.x,q.y);stand(ctx);ctx.fillStyle='#345346';ctx.font='bold 10px sans-serif';ctx.textAlign='center';\n    ctx.fillText((q.waiting?'日程推演 · 等候 ':'日程推演 · 步行 ')+q.ordinal,0,-47);ctx.restore()",
    "if(label.visible){ctx.save();ctx.translate(q.x,q.y);stand(ctx);ctx.fillStyle='#345346';ctx.font='bold 10px sans-serif';ctx.textAlign='center';ctx.textBaseline='alphabetic';ctx.lineWidth=3;ctx.strokeStyle='#fff8e5';ctx.strokeText(label.caption,0,-47);ctx.fillText(label.caption,0,-47);ctx.restore()}"
  ],
  [
    "  let perspectiveStreetModels=[],perspectiveStreetModelsHistorical=false;",
    "  // Only these model-only captions compete for label space; all actor figures and ordinary NPC labels retain their original rendering.\n  const acceptedFormalLabels=[];\n  for(const label of formalLabels.slice().sort((a,b)=>Number(a.q.ordinal)-Number(b.q.ordinal)||a.left-b.left||a.top-b.top)){\n   if(label.left<0||label.right>w||label.top<0||label.bottom>h||acceptedFormalLabels.some(other=>label.left<other.right&&label.right>other.left&&label.top<other.bottom&&label.bottom>other.top))continue;\n   label.visible=true;acceptedFormalLabels.push(label);\n  }\n  let perspectiveStreetModels=[],perspectiveStreetModelsHistorical=false;"
  ]
];
export const originalSpans=[[285763,285848,"ea86987e5f750a08deb447f302970e60d94a66938291293024122f23d2726ec9","e04e23f8436bf176fe11b3a1d15c2bb10c82ddb72a2aef597bf8bd2b53c1b235"],[286423,286539,"1142a325b57e0dff912475f81bfbe3dad1ae92a5cdb6f7f67c363a43e59fabb7","7f92e8d3280d40c8fa4476822fba8523b0e37cf77f35fd06e504c9d3ba28134a"],[286612,286822,"cac337fc373cc91796e1af3c554c86c2252e9c79b631974a8c46496df83fbd71","435c2aa56795895c8bef6edb6c069e1c12fce07691d0bb107f770792d36353b9"],[286835,286908,"6b697d416dca0acfe2c3cc8c601fd1ade319e3a6aa28e251f61e44238c72f6ec","21f79bcc072abdab7a5edd83f74af847718eddd3636474a409709bcce7144261"]];
const sha=s=>createHash('sha256').update(s).digest('hex');
export function composeFormalModelCaptions(original){
 if(sha(original)!==originalCitySHA)throw new Error('R1264 city2d original required');
 let candidate=original;
 for(let i=0;i<labelEdits.length;i++){
  const [a,b]=labelEdits[i], [start,end,oldSHA,newSHA]=originalSpans[i];
  if(original.slice(start,end)!==a||sha(a)!==oldSHA||sha(b)!==newSHA||candidate.indexOf(a)<0||candidate.indexOf(a)!==candidate.lastIndexOf(a))throw new Error('caption anchor');
  candidate=candidate.replace(a,b);
 }
 let inverse=candidate;
 for(const [a,b] of labelEdits.slice().reverse())inverse=inverse.replace(b,a);
 if(inverse!==original||sha(candidate)!==candidateCitySHA)throw new Error('caption inverse');
 return candidate;
}
