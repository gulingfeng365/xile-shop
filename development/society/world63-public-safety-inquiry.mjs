// Only the original police station's visitor desk. Dispatch, assignment,
// submission, expiry and receipt visibility remain with the phone service.
export function policeInquiry({address,read,add,title,body}){
  function desk(){
    const s=read(),q=s?.lot,c=q?.city;
    if(!s?.owner || !s.national || !s.indoor || s.floor!==1 || s.near!=='service' ||
       !Number.isSafeInteger(c)||c<0||c>=63 || q.sector!==1 || q.use!=='civic' ||
       q.site||q.closed||q.rebuilt||q.tower||q.terminal||q.officeCode||q.branch!=null)return null;
    const a=address(c,1);
    return a?.id===s.id && q.plotId===s.id && a.name===q.name ? s : null;
  }
  const first=desk();
  if(!first)return false;
  const {id,scope,lot}=first;
  title.textContent=lot.name+' · 问询处';
  body.textContent='可在这里查看游戏接警记录。需要现场协助时，请在事发街道用随身手机报警。打开接警台不会提交请求。';
  if(!scope || typeof first.open!=='function'){
    body.textContent='接警台暂未连接。请在正式世界连接恢复后，重新到问询处查看。';
    return true;
  }
  add('打开游戏接警台',()=>{
    const now=desk();
    if(!now || now.scope!==scope || now.lot!==lot || now.id!==id ||
       typeof now.open!=='function' || !now.open()){
      body.textContent='位置或连接已变化，请回到问询处重新查看。';
    }
  });
  return true;
}
