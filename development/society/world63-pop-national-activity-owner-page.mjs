// Owner-only transport UI. No clock action, new approval, or autonomous timer.
// An explicit click starts one wave or a serial run; any uncertain/no-progress
// response stops it. Closing the page ends the client loop, not an in-flight wave.
function installActivityControl(){
 const by=id=>document.getElementById(id),status=by('status'),output=by('output'),one=by('one'),more=by('more'),stop=by('stop'),refresh=by('refresh');
 let busy=false,stopping=false,valid=false,blocked=false;
 const endpoint=location.pathname+location.search;
 const buttons=()=>{one.disabled=more.disabled=busy||!valid||blocked;refresh.disabled=busy;stop.disabled=!busy};
 const message=s=>{status.textContent=s};
 const show=v=>{output.textContent=JSON.stringify(v,null,2)};
 const request=async op=>{
  const r=await fetch(endpoint,{method:op?'POST':'GET',credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json',...(op?{'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'}:{})},...(op?{body:JSON.stringify({op:'next-wave'})}:{})});
  const v=await r.json();show(v);
  if(!r.ok||v?.ok!==true||v.noResubmit===true)throw Error(v?.code||('HTTP '+r.status));
  return v;
 };
 async function readStatus(){
  if(busy)return;
  busy=true;valid=false;buttons();message('正在读取正式状态…');
  try{const v=await request(false);valid=true;blocked=false;message('状态已核实。待处理分区 '+v.readyPartitions+'。')}
  catch(e){blocked=true;message('状态读取失败：'+e.message+'。未发送写入。')}
  finally{busy=false;buttons()}
 }
 async function run(continuous){
  if(busy||!valid||blocked)return;
  busy=true;stopping=false;buttons();
  try{
   do{
    message('正在执行一批（最多12个分区）…');
    const v=await request(true);
    if(!Number.isInteger(v.confirmedNewTicks)||v.confirmedNewTicks<=0){valid=false;message('已停止：没有确认的新增回执。请重新核查状态。');break}
    message('已确认 '+v.confirmedNewTicks+' 个新增回执；累计完成两小时 '+v.actorsWithMinimumCommittedDuration+' 人。');
    if(stopping||!continuous||!Number.isInteger(v.readyPartitions)||v.readyPartitions<=0)break;
    // Yield to the actual browser event loop to allow Stop before the next POST.
    await new Promise(resolve=>setTimeout(resolve,100));
   }while(!stopping);
   if(stopping){message('已停止；在途请求返回后不再发送下一批。');valid=false}
  }catch(e){valid=false;blocked=true;message('已停止：'+e.message+'。结果可能未知；不会自动重发，先核查状态。')}
  finally{busy=false;buttons()}
 }
 refresh.onclick=readStatus;one.onclick=()=>run(false);more.onclick=()=>run(true);stop.onclick=()=>{stopping=true;message('已请求停止，等待在途批次结束…');stop.disabled=true};
 buttons();readStatus();
}
export function formalNationalActivityOwnerPage(){
 const nonce=crypto.randomUUID(),script='('+installActivityControl.toString()+')();';
 const html='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>正式NPC活动批次</title><h1>正式NPC活动批次</h1><p>仅计算已授权且初始化的合成人口首周期。不是现实到场、就业或消费证明。暂停后不会撤销已提交批次。</p><p id="status" role="status">正在读取状态…</p><button id="refresh" type="button">核查状态</button> <button id="one" type="button" disabled>执行一批</button> <button id="more" type="button" disabled>连续执行已确认批次</button> <button id="stop" type="button" disabled>停止后续批次</button><pre id="output" style="white-space:pre-wrap;overflow-wrap:anywhere"></pre><script nonce="'+nonce+'">'+script+'</script></html>';
 return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','Vary':'Accept, Cookie','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; connect-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"}});
}
