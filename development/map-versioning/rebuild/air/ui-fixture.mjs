// Deliberately small, offline DOM surface used to trace intent ordering.
// Native focus, fullscreen and CSS layout are covered by the host browser.
export function elements(){
  const byId=new Map();
  class Element{
    constructor(tag){
      this.tagName=tag.toUpperCase();
      this.ownerDocument=doc;this.dataset={};this.children=[];this.listeners=new Map();
      this.attrs={};this.value='';this.hidden=false;this.disabled=false;
      this.classList={add(){},remove(){}};
      this.clientWidth=640;this.clientHeight=440;this.offsetHeight=45;
      this.offsetTop=tag==='output'?6:374;
    }
    append(...rows){
      for(const c of rows){
        c.parent=this;this.children.push(c);
        if(c.id)byId.set(c.id,c);
        if(this.tagName==='SELECT'&&!this.value)this.value=c.value;
      }
    }
    replaceChildren(...rows){for(const c of this.children)c.parent=null;this.children=[];this.append(...rows)}
    remove(){if(this.id)byId.delete(this.id);if(this.parent)this.parent.children=this.parent.children.filter(q=>q!==this)}
    get childElementCount(){return this.children.length}
    querySelectorAll(selector){
      const names=selector.toUpperCase().split(',');
      return this.children.flatMap(c=>[...names.includes(c.tagName)?[c]:[],...c.querySelectorAll(selector)]);
    }
    addEventListener(k,f){this.listeners.set(k,f)}
    removeEventListener(k,f){if(this.listeners.get(k)===f)this.listeners.delete(k)}
    setAttribute(key,v){this.attrs[key]=String(v)}
    getAttribute(key){return this.attrs[key]??null}
    removeAttribute(key){delete this.attrs[key]}
    getContext(){return null}
    showModal(){this.open=true}
    close(){this.open=false;this.listeners.get('close')?.()}
  }
  const doc={createElement:tag=>new Element(tag),getElementById:id=>byId.get(id)};
  doc.head=new Element('head');
  const viewport=new Element('div'),canvas=new Element('canvas'),controls=new Element('div'),readout=new Element('output');
  viewport.append(canvas,controls,readout);
  const button=id=>viewport.querySelectorAll('button').find(q=>q.dataset.mapAction==='air-'+id);
  return {doc,viewport,canvas,controls,readout,button};
}
export function tracedCanvas(){
  const state={depth:0,draws:0,words:[]};
  const trace=args=>{
    for(const x of args)if(typeof x==='number'&&!Number.isFinite(x))throw Error('non-finite canvas coordinate');
  };
  const ctx=new Proxy({orbit:.4,flatOrbit:false,save(){state.depth++},restore(){
    if(--state.depth<0)throw Error('unmatched restore');
  },fillText(...args){trace(args);state.words.push(args[0])},
  createLinearGradient(...args){trace(args);return {addColorStop(){}}}},
  {get(target,key){
    if(key in target)return target[key];
    return (...args)=>{state.draws++;trace(args)};
  }});
  return {state,ctx};
}
