// Manual verification on a new, dedicated ordinary character. No credentials,
// fabricated requests, appointment, attendance or exam answers. A failed write
// requires reconciliation on the live page before any further action.
const site='https://xn--fjqs1p.shop';
const check=(ok,reason)=>{if(!ok)throw Error('学业与招聘核对 · '+reason)};
export function officialEducationDesk(page,{dedicated=false}={}){
 const street=()=>check(dedicated===true&&page.url()===site+'/open-world','仅限官网专用角色');
 street();
 const panel=page.locator('#society'),button=name=>panel.getByRole('button',{name,exact:true});
 const isSociety=r=>r.url().split('?')[0]===site+'/api/world/world63/society';
 let posts=0,owner=null,uncertain=false;
 const onRequest=r=>{if(isSociety(r)&&r.method()==='POST')posts++};
 page.on('request',onRequest);
 function confirm(d){
  check(d?.preview===false&&!d.paused&&d.me?.cid&&Number.isSafeInteger(d.me.generation)&&
   d.me.generation>0&&/^[a-f0-9]{64}$/.test(d.visualReturnScope),'正式角色');
  const key=JSON.stringify([d.visualReturnScope,d.me.cid,d.me.generation]);
  owner??=key;check(owner===key,'角色变化');
  return d;
 }
 async function stale(handle){
  street();
  const baseline=posts;
  check(await handle.evaluate(b=>!b.isConnected),'旧按钮仍有效');
  await handle.evaluate(b=>b.click());
  await page.waitForTimeout(450);
  check(posts===baseline,'过期按钮发起了请求');
 }
 async function submit(target,type,op,previous){
  street();confirm(previous);
  check(!uncertain&&await target.isEnabled(),'操作不可用或待核对');
  const baseline=posts;
  uncertain=true;
  let sent=false;
  const [write,read]=await Promise.all([
   page.waitForResponse(r=>{
    if(!isSociety(r)||r.request().method()!=='POST')return false;
    const c=r.request().postDataJSON();
    if(c.type!==type||c.op!==op)return false;
    sent=true;return true;
   },{timeout:16000}),
   page.waitForResponse(r=>sent&&isSociety(r)&&new URL(r.url()).searchParams.has('crew')&&r.request().method()==='GET',{timeout:24000}),
   target.click({timeout:8000})
  ]);
  check(write.status()===200&&read.status()===200&&posts===baseline+1,'单次提交与回读');
  const cmd=write.request().postDataJSON(),result=await write.json(),after=confirm(await read.json());
  check(cmd.request&&result.preview===false&&result.me?.cid===after.me.cid&&
    result.me.generation===after.me.generation,'原提交角色');
  if(op==='enroll'){
   check(cmd.person==='self'&&previous.me.students?.self==null&&after.me.students?.self?.school===cmd.target&&
    result.me.students?.self?.school===cmd.target&&after.me.students?.child==null,'仅本人入学');
  }else if(op==='begin'){
   const e=after.me.exam;
   check(!previous.me.exam&&e?.firm===cmd.firm&&e.role===cmd.role&&Number.isSafeInteger(e.question?.ticket)&&
    e.question.ticket>0&&result.me.exam?.question?.ticket===e.question.ticket,'开卷');
  }else{
   const e=previous.me.exam;
   check(e&&cmd.scope===previous.visualReturnScope&&cmd.firm===e.firm&&cmd.role===e.role&&
    cmd.ticket===e.question.ticket&&!result.me.exam&&!after.me.exam,'只取消原试卷');
  }
  uncertain=false;
  return after;
 }
 return {stale,button,confirm,
  enroll:d=>submit(button('登记入学').first(),'school','enroll',d),
  begin:(d,index=0)=>submit(button('公务员招考').nth(index),'exam','begin',d),
  cancel:d=>submit(button('放弃考核'),'exam','cancel',d),
  stop:()=>page.off('request',onRequest)};
}
