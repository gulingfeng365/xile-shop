export const fields = Object.freeze({
  jaw:'下颌宽度', eyes:'眼睛大小', spacing:'眼距', brows:'眉形', nose:'鼻梁', mouth:'嘴宽'
});
export const defaultFace = Object.freeze(Object.fromEntries(Object.keys(fields).map(k=>[k,0])));
export function validateFace(face) {
  return face && typeof face==='object' && !Array.isArray(face) &&
    Object.keys(face).length===Object.keys(fields).length &&
    Object.keys(fields).every(k=>Object.hasOwn(face,k)&&Number.isSafeInteger(face[k])&&Math.abs(face[k])<=4)
    ? Object.fromEntries(Object.keys(fields).map(k=>[k,face[k]])) : null;
}
export function faceGeometry(face) {
  const f=validateFace(face)||defaultFace;
  const j=f.jaw*1.6, d=f.spacing*1.35, eye=f.eyes*.33, b=f.brows*.7, n=f.nose*.7, m=7+f.mouth*1.25;
  const left=185-d,right=215+d;
  return {
    outline:`M166 91Q168 67 200 67T235 92L${231+j} 120Q${225+j} 139 200 145Q${175-j} 139 ${170-j} 120Z`,
    brows:`M${left-7} ${100+b}Q${left-1} ${96-b} ${left+6} 99M${right-6} 99Q${right+1} ${96-b} ${right+7} ${100+b}`,
    eyes:[left,right], eyeRadius:1.8+eye, eyeHeight:2.45+eye,
    nose:`M201 106Q${198-n} ${116+n} 197 118Q200 ${120+n} 204 118`,
    mouth:`M${200-m} 128Q200 133 ${200+m} 128`
  };
}
