(() => {
 'use strict';
 if(window.parent===window||new URLSearchParams(location.search).get('embed')!=='phone')return;
 const body=document.body;
 body.classList.add('telecom-embedded');
 const focusAnchor=()=>{
  const hash=location.hash.slice(1);
  const names={'telecom-calls-title':'calls','telecom-messaging-title':'messages',carrier:'carrier',handset:'all'};
  body.dataset.phoneArea=names[hash]||'all';
  const element=document.getElementById(hash);
  if(element&&body.dataset.phoneArea!=='carrier')element.scrollIntoView({block:'start'});
 };
 focusAnchor();
 window.addEventListener('hashchange',focusAnchor);
 window.addEventListener('message',event=>{
  if(event.origin!==location.origin||event.source!==window.parent||event.data?.type!=='xile-phone-telecom-area')return;
  const area=event.data.area;
  const targets={calls:'telecom-calls-title',messages:'telecom-messaging-title',carrier:'carrier',all:'handset'};
  if(!Object.prototype.hasOwnProperty.call(targets,area))return;
  if(location.hash!=='#'+targets[area])history.replaceState(null,'','#'+targets[area]);
  focusAnchor();
 });
})();
