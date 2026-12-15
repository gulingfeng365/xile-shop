import {fields,defaultFace,validateFace,faceGeometry} from './avatar-face-core.mjs';
const byId=id=>document.getElementById(id);
const model=byId('av-model'), form=byId('av-face-form');
if(model&&form) start();
function start(){
  const text=(id,msg)=>{byId(id).textContent=msg;};
  const save=byId('av-face-save'),reload=byId('av-face-reload');
  const clone=model.cloneNode(true), ids=new Map();
  for(const node of clone.querySelectorAll('[id]')){const id=node.id;node.id='face-zoom-'+id;ids.set(id,node);}
  clone.id='face-zoom';clone.setAttribute('viewBox','141 43 118 119');
  clone.setAttribute('aria-labelledby','face-zoom-av-model-title');ids.get('av-model-title').textContent='角色脸部特写';
  clone.dataset.view='front';
  for(const node of clone.querySelectorAll('*'))for(const a of [...node.attributes]){
    if(a.value.startsWith('url(#')){const id=a.value.slice(5,-1);if(ids.has(id))node.setAttribute(a.name,'url(#'+ids.get(id).id+')');}
  }
  byId('av-face-preview').append(clone);
  new MutationObserver(()=>{clone.dataset.top=model.dataset.top;clone.dataset.skin=model.dataset.skin;clone.dataset.accessory=model.dataset.accessory;})
    .observe(model,{attributes:true,attributeFilter:['data-top','data-skin','data-accessory']});
  let face={...defaultFace},stored=null,revision=null,busy=false,changed=false,blocked=false;
  const inputs={};
  const dirty=()=>stored&&Object.keys(fields).some(k=>stored[k]!==face[k]);
  function draw(){
    const g=faceGeometry(face);
    for(const [id,d] of Object.entries({outline:g.outline,brows:g.brows,nose:g.nose,mouth:g.mouth})){
      byId('av-face-'+id).setAttribute('d',d);ids.get('av-face-'+id).setAttribute('d',d);
    }
    for(const [i,k] of ['left','right'].entries()) for(const node of [byId('av-face-'+k),ids.get('av-face-'+k)]){
      node.setAttribute('cx',g.eyes[i]);node.setAttribute('rx',g.eyeRadius);node.setAttribute('ry',g.eyeHeight);
    }
    for(const [k,{input,output}] of Object.entries(inputs)){
      input.value=face[k];output.value=face[k]>0?'+'+face[k]:String(face[k]);
    }
    save.disabled=busy||blocked||revision===null||!dirty();
    reload.hidden=!blocked;reload.disabled=busy;
    form.setAttribute('aria-busy',String(busy));
  }
  for(const [key,label] of Object.entries(fields)){
    const row=document.createElement('label'),name=document.createElement('span'),input=document.createElement('input'),out=document.createElement('output');
    row.className='av-face-slider';name.textContent=label;
    input.type='range';input.min='-4';input.max='4';input.step='1';input.id='face-slider-'+key;out.htmlFor=input.id;
    row.append(name,input,out);inputs[key]={input,output:out};byId('av-face-controls').append(row);
    input.addEventListener('input',()=>{face[key]=Number(input.value);changed=true;draw();});
  }
  const call=options=>fetch('/api/avatar-face',{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(12000),...options});
  const status=msg=>text('av-face-status',msg);
  async function load(keep=changed){
    if(busy)return;busy=true;draw();
    try{
      const r=await call();
      if(r.status===401){revision=null;blocked=false;status('可以先试捏脸，登录后才能保存。');return;}
      if(!r.ok)throw new Error();
      const d=await r.json();const validated=validateFace(d.face);
      if(!validated||!Number.isSafeInteger(d.revision)||d.revision<0)throw new Error();
      stored=validated;revision=d.revision;blocked=false;if(!keep&&!changed)face={...stored};
      status(dirty()?'已读取存档，当前调整尚未保存。':'当前为账号保存的脸部设定。');
    }catch{blocked=true;status('暂时读不到存档，预览仍可用。');}
    finally{busy=false;draw();}
  }
  form.addEventListener('submit',async e=>{
    e.preventDefault();if(save.disabled)return;busy=true;draw();
    const pending={...face};
    try{
      const r=await call({method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({face:pending,revision})});
      if(r.status===409){blocked=true;status('脸部设定已在别处更新。请先重新读取，当前预览保留。');return;}
      if(r.status===401){revision=null;status('登录已失效，当前预览保留。');return;}
      if(!r.ok)throw new Error();
      const d=await r.json();const validated=validateFace(d.face);
      if(!validated||!Number.isSafeInteger(d.revision)||d.revision!==revision+1)throw new Error();
      stored=validated;revision=d.revision;changed=!!dirty();
      status(changed?'刚才的设定已保存，新的调整仍未保存。':'脸部已保存到账号。');
    }catch{blocked=true;status('暂时无法确认保存结果，请重新读取。');}
    finally{busy=false;draw();}
  });
  byId('av-face-reset').addEventListener('click',()=>{face={...defaultFace};changed=true;draw();});
  reload.addEventListener('click',()=>load(true));draw();void load();
}
