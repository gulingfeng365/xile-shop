// Apply only the two camera-drag input fragments to the public perspective
// asset of the current exact Worker. Never replace the whole historical asset.
const edits=[
 [" canvas.onpointerdown=e=>{\n  if(drag!=null)return;\n  drag=e.pointerId;lastX=e.clientX;canvas.setPointerCapture(drag);\n };\n canvas.onpointermove=e=>{\n  if(e.pointerId!==drag)return;\n  turn((e.clientX-lastX)*.007);\n  lastX=e.clientX;\n };\n canvas.onlostpointercapture=()=>{drag=null};"," // First-person camera owns only its drag pointer; left-thumb walking\n // and any other contacts keep their independent input lifetimes.\n const finishDrag=(id,release)=>{\n  if(drag===null||id!==drag)return;\n  drag=null;\n  if(release)try{\n   if(canvas.hasPointerCapture?.(id))canvas.releasePointerCapture(id);\n  }catch{/* The browser may have implicitly released this pointer. */}\n };\n canvas.onpointerdown=e=>{\n  if(drag!==null||e.button!==0)return;\n  try{canvas.setPointerCapture(e.pointerId)}catch{return}\n  drag=e.pointerId;lastX=e.clientX;\n };\n canvas.onpointermove=e=>{\n  if(e.pointerId!==drag)return;\n  turn((e.clientX-lastX)*.007);\n  lastX=e.clientX;\n };\n canvas.onpointerup=canvas.onpointercancel=e=>finishDrag(e.pointerId,true);\n canvas.onlostpointercapture=e=>finishDrag(e.pointerId,false);"],
 ["  canvas.onpointerdown=canvas.onpointermove=canvas.onlostpointercapture=null;","  if(drag!==null)finishDrag(drag,true);\n  canvas.onpointerdown=canvas.onpointermove=canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=null;"]
];
export function patchPerspectiveTouchSource(source,{reverse=false}={}){
 if(typeof source!=='string')throw TypeError('perspective source required');
 const original=source;
 for(const pair of edits){
  const [from,to]=reverse?[pair[1],pair[0]]:pair;
  if(source.split(from).length!==2)throw Error('perspective drag fragment missing or ambiguous');
  source=source.replace(from,to)
 }
 if(source===original)throw Error('empty perspective drag change');
 return source
}
