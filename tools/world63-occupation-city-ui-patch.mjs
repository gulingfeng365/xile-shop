// Add the second city-summary read to the existing released occupation shell.
export function patchOccupationCitySociety(source){
 const once=(a,b,c)=>{if(a.split(b).length!==2)throw Error('city POP patch anchor mismatch: '+b);return a.replace(b,()=>c)};
 const oldRoutes=source.match(/^const endpoint=.*$/gm)??[];
 const oldHeaders=source.split('\n').filter(x=>x.includes('X-Xile-Map-Mode'));
 const anchor="     firmName:currentFirm?.city===selectedCity?currentFirm.name:null,";
 const callback=`
     readCitySummary:(world63OwnerPlay||world63ReadOnly)?async()=>{
      if(sessionRejected||!dialog.open||!group.isConnected||!group.open||selectedCity!==city)return null;
      const response=await fetch(endpoint+'?feed=occupation-city&city='+encodeURIComponent(selectedCity),
       {credentials:'same-origin',cache:'no-store',headers:occupationHeaders});
      if(!response.ok||sessionRejected||!dialog.open||!group.isConnected||!group.open||selectedCity!==city)return null;
      const result=await response.json();
      return !sessionRejected&&dialog.open&&group.isConnected&&group.open&&selectedCity===city?result?.occupationCitySummary:null;
     }:null,`;
 let out=once(source,"import('./city2d-occupation-panel.js?v=world63-pop-ui-v1')","import('./city2d-occupation-panel.js?v=world63-pop-ui-v2')");
 out=once(out,anchor,anchor+callback);
 if(JSON.stringify(out.match(/^const endpoint=.*$/gm)??[])!==JSON.stringify(oldRoutes)||
    JSON.stringify(out.split('\n').filter(x=>x.includes('X-Xile-Map-Mode')))!==JSON.stringify(oldHeaders))throw Error('owner endpoint or headers changed');
 return out;
}
