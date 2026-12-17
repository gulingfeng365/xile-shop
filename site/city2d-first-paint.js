// Only prepare static artwork. The caller is still responsible for proving
// admission, retaining movement controls and revealing a complete real frame.
export function firstPaintPreparation(timer=()=>performance.now()){
 let scope,key,work;
 return {
  reset(){scope=key=work=undefined},
  ready(nextScope,nextKey,prepare,{budgetMs=3,maxPieces=4}={}){
   if(scope!==nextScope||key!==nextKey){scope=nextScope;key=nextKey;work=prepare()}
   if(!work)return true;
   const deadline=timer()+budgetMs;
   for(let n=0;n<maxPieces&&(n===0||timer()<deadline);n++){
    if(work.next().done){work=null;return true}
   }
   return false
  }
 }
}
