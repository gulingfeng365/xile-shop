// F source rectangle/segment intersection, no path generation or placement.
// Shared between existing physical exclusion sampling and paint-only review.
export function segmentHits(a,b,rect){
 let lo=0,hi=1;
 for(let i=0;i<2;i++){
  const d=b[i]-a[i],min=rect[i],max=rect[i]+rect[i+2];
  if(!d){if(a[i]<min||a[i]>max)return false;continue;}
  const t1=(min-a[i])/d,t2=(max-a[i])/d;
  lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));
  if(lo>hi)return false;
 }
 return true;
}
