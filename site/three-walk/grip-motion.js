// The second forearm extends past the 330-unit camera gate. Grow only
// the left edge, then compensate in SVG units to preserve aim and scale.
export function gripFrame(id){
 const left=id==='noodles'?30:0;
 return {left,width:330+left,pixels:(330+left)*2.4};
}

// Move hand and object together. Translate and rotate are independent
// of the walking transform applied by the existing stylesheet.
export function gripMotion(svg){
 let lift,lower,release;
 const enabled=()=>typeof svg.animate==='function'&&globalThis.CSS?.supports('translate','0 1%')&&
  matchMedia('(prefers-reduced-motion: no-preference)').matches;

 function select(id,supported){
  lift?.cancel();
  release?.abort();
  if(id&&lower){
   lower.effect?.target?.remove();
   lower.cancel();
   lower=null;
  }
  if(!supported||!enabled())return;
  const bowl=id==='noodles';
  lift=svg.animate([
   {translate:bowl?'0 66%':'6% 83%',rotate:bowl?'0deg':'5deg',easing:'cubic-bezier(.24,.18,.34,1)'},
   {translate:bowl?'0 -0.6%':'0 -1.5%',rotate:bowl?'0deg':'-0.7deg',offset:.80,easing:'ease-out'},
   {translate:'0 0',rotate:'0deg'}
  ],{duration:bowl?315:255});
  // Only an explicit click may lower a previously decoded portrait.
  // Inventory resets, swaps, and fullscreen teardown always hide it immediately.
  release=new AbortController();
  document.getElementById('exp-put-away')?.addEventListener('click',()=>{
   const portrait=svg.querySelector('image[data-grip="'+id+'"]');
   if(!portrait||!enabled()||!document.fullscreenElement?.contains(svg))return;
   const box=portrait.getBoundingClientRect(),parent=svg.parentElement;
   if(!box.width||!box.height)return;
   const rect=parent.getBoundingClientRect(),matrix=portrait.getScreenCTM();
   if(!matrix)return;
   // The bounds of a tilted hand are wider than its actual image. Restore
   // the local dimensions and angle to avoid stretching on a mid-stride click.
   const width=portrait.width.baseVal.value*Math.hypot(matrix.a,matrix.b);
   const height=portrait.height.baseVal.value*Math.hypot(matrix.c,matrix.d);
   const angle=Math.atan2(matrix.b,matrix.a)*180/Math.PI;
   // The real carrier must become hidden as soon as the inventory updates.
   // This short-lived copy has no controls, IDs, or dependency on inventory.
   const snapshot=new Image();
   snapshot.alt='';
   snapshot.setAttribute('aria-hidden','true');
   snapshot.src=portrait.getAttribute('href');
   Object.assign(snapshot.style,{
    position:'absolute',pointerEvents:'none',zIndex:'1',maxWidth:'none',
    left:(box.left-rect.left+(box.width-width)/2)+'px',
    top:(box.top-rect.top+(box.height-height)/2)+'px',
    width:width+'px',height:height+'px',
    filter:getComputedStyle(svg).filter,transformOrigin:'center'
   });
   parent.append(snapshot);
   lower=snapshot.animate([
    {translate:'0 0',rotate:angle+'deg'},
    {translate:bowl?'0 79%':'6% 96%',rotate:bowl?'0deg':'5deg'}
   ],{duration:bowl?195:158,easing:'cubic-bezier(.55,.06,.9,.58)'});
   lower.onfinish=lower.oncancel=()=>{
    snapshot.remove();
    if(lower?.effect?.target===snapshot)lower=null;
   };
  },{capture:true,once:true,signal:release.signal});
 }
 function dispose(){
  release?.abort();release=null;
  lift?.cancel();lift=null;
  lower?.effect?.target?.remove();
  lower?.cancel();lower=null;
 }
 return {select,dispose};
}
