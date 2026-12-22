// Match the workshop's first allocation. Geography has its own budget:
// choosing a specific ward must not invalidate the 36-point stat record.
export const traits=Object.freeze({fitness:'体魄',agility:'敏捷',learning:'学习',craft:'实务',social:'社交',presence:'仪表'});
const names=Object.keys(traits);
export function initialAllocation(input){
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length!==6||
   !names.every(k=>Object.hasOwn(input,k)&&Number.isInteger(input[k])&&input[k]>=2&&input[k]<=10)||
   names.reduce((n,k)=>n+input[k],0)!==36)throw Error('六项属性各需 2 到 10 点，合计 36 点');
 return Object.fromEntries(names.map(k=>[k,input[k]]))
}
export function mountAllocation(root,onChange,defaults){
 const inputs={},output=document.createElement('output');
 const update=()=>{
  const values=Object.fromEntries(names.map(k=>[k,inputs[k].valueAsNumber]));
  const sum=Object.values(values).reduce((a,b)=>a+b,0);
  let attributes=null;
  try{attributes=initialAllocation(values)}catch{}
  output.textContent='属性 '+(Number.isFinite(sum)?sum:'—')+' / 36 点'+(attributes?'':' · 每项 2–10 点，总计须为 36 点');
  onChange(attributes)
 };
 for(const key of names){
  const label=document.createElement('label'),field=inputs[key]=document.createElement('input');
  field.type='number';field.min=2;field.max=10;field.step=1;field.value=defaults?.[key]??6;
  field.name=key;field.inputMode='numeric';field.required=true;
  field.oninput=update;label.append(traits[key],field);root.append(label)
 }
 root.append(output);update()
}
